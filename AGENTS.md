# AGENTS.md — fishfacts-ai-backend operational notes

Concise runbook for working on this repo. Read alongside `README.md`.

## Project shape

- Bun + Hono backend; Drizzle on Postgres + PostGIS.
- Writes events to Flowcore via `@flowcore/pathways` SDK (single in-process virtual pathway).
- Scheduled scrape of Fiskeridir J-meldinger; ingest via `POST /api/transformer`; persists `generic_events`, `jmelding_chunk_queue`, `jmelding_geo` tables.
- Production deploy: namespace `public-sites`, deployment `fishfacts-ai-backend` (ECR image, tag = release version). `SERVICE_URL=https://fishfacts-ai.usable.dev`.

## Flowcore wiring (production)

- Tenant: `fishfacts` (id `93b95bc0-2d6c-461b-ba87-b1b4f4382dd9`)
- Data core: `fishfacts-ai-backend` (id `4a8126e3-1211-4e40-8a59-7141d3f82bca`)
- Pathway (virtual): `fishfacts-ai-backend` (id `0dd5b8e3-4728-4390-a302-5b6cdaa7ae8d`)
- Flow types: `fishfacts-generic.0`, `fishfacts-announcement.0`
- Tenant API key: `fc_<keyId>_<secret>` in K8s secret `fishfacts-ai-backend-credentials` (env `FLOWCORE_API_KEY`), policy `fishfacts-ai-backend-datacore-access` (read/write/ingest/fetch on the data core)
- `autoProvision.pathway: true` — SDK upserts the pathway by name (`PUT /api/v1/pathways/by-name/fishfacts-ai-backend`) on every boot. Labels and `virtualConfig.flowTypes` are overwritten from `src/pathways.ts:pathwayLabels` + builder config. **CP UI header renders the `name` and `description` label keys** — keep both set in `pathwayLabels`.
- Production = virtual + cluster: only the leader pod runs the pump (Postgres-coordinated leader election via `pathway_leases` / `pathway_instances`). Pump cursor lives in `pathway_pump_state`. Awaited writes resolve against `pathway_state` (Postgres, shared by both replicas — `src/pathway-state.ts`; an in-process state would leave a write on the non-handling pod waiting out its timeout). These are SDK-managed runtime tables, not in our drizzle schema.

## Auth header for the Flowcore CP

The SDK uses this format for ApiKey auth against `data-pathways.api.flowcore.io`:

```
Authorization: ApiKey ${apiKey.split("_")[1]}:${apiKey}
```

For `fc_<keyId>_<secret>` → `ApiKey <keyId>:fc_<keyId>_<secret>`. Plain `Authorization: <key>` or `ApiKey <key>` returns 401.

## Verifying pulses + restart commands without SDK logs

The `PathwaysBuilder` is constructed without a logger, so the default `NoopLogger` swallows all SDK output. To verify the pump is alive, query the CP directly:

```sh
# Pulses (per-flowType last-seen)
curl -s "https://data-pathways.api.flowcore.io/api/v1/pathways/<pathwayId>/pump-status" \
  -H "Authorization: ApiKey ${KEYID}:${FULL_KEY}" | jq

# Pending restart commands (poller hits this every ~5s)
curl -s "https://data-pathways.api.flowcore.io/api/v1/pathways/<pathwayId>/commands/pending" \
  -H "Authorization: ApiKey ${KEYID}:${FULL_KEY}" | jq
```

`pump-status.pulses[].healthy: false` means lastPulseAgeMs > ~60s — pump stopped or never started. `lastPulseAgeMs` should stay ≈ pulse interval (default 30s).

## Triggering the J-meldinger backfill

The hourly cron only scrapes new items. To re-emit events for every J-melding (e.g. when switching tenants), call `/api/jobs/run` with `refreshExisting: true`. Two-step:

```sh
# 1. Get a FishFacts session token. NOTE: form-encoded body, not JSON.
TOKEN=$(curl -s -X POST https://api-test.fishfacts.fo/api/v3/login \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -H "X-Application: FISHFACTS" \
  --data-urlencode "username=<user>" --data-urlencode "password=<pass>" \
  | jq -r .data.token)

# 2. Trigger the job. Body MUST be { jobId, args } — sending { name } silently falls
# through to runAll() (mode: "all"), which runs without your args.
curl -s -X POST https://fishfacts-ai.usable.dev/api/jobs/run \
  -H "Content-Type: application/json" \
  -H "x-auth-token: $TOKEN" \
  -d '{"jobId":"fiskeridir-jmeldinger","args":{"refreshExisting":true}}'
```

Returns `202` + `{ mode: "single", runId, ... }`. The scheduler (cron `0 * * * *`) is enabled in prod — if the cron's run is already in flight you'll get `500 internal_server_error` with `Job ... is already running`. Poll `GET /api/jobs/state` (same auth) until `runningJobIds` no longer contains the id, then retry.

OpenAPI for the FishFacts login: <https://api-test.fishfacts.fo/v3/api-docs/api-v3> (the field name and content-type matter — `application/x-www-form-urlencoded`, body `username=...&password=...`).

## Triggering the Sildelaget catch backfill

The hourly cron uses `selectedTime=168`. For manual backfill, send the duration in hours as `args.selectedTime` (for example `8760` = one year). Set `backfill=true` when existing entries must be re-emitted, e.g. to import route metadata. Body MUST be `{ jobId, args }`.

```sh
curl -s -X POST https://fishfacts-ai.usable.dev/api/jobs/run \
  -H "Content-Type: application/json" \
  -H "x-auth-token: $TOKEN" \
  -d '{"jobId":"sildelaget-catchjournal","args":{"selectedTime":8760,"backfill":true}}'
```

Writes still go through Flowcore only; do not add a direct DB fallback.

## Derived catch positions (`sildelaget-ais-anchors`)

Runs at `20 * * * *` and fills `sildelaget_catch_ais_anchors` — per innmelding,
every AIS fishing run in the 48 h before the report (band 0.3–5.5 kn, split by a
30-minute coverage gap — speed is the whole rule, see below). `/api/catch`
serves them as
`data.aisPositions` and `/api/catch/full` as `row.aisPosition`, so the map
places bubbles where the vessel actually worked instead of at the reported
route-area centre.

```sh
# Re-derive the whole bubble window (e.g. after changing the band)
curl -s -X POST https://fishfacts-ai.usable.dev/api/jobs/run \
  -H "Content-Type: application/json" -H "x-auth-token: $TOKEN" \
  -d '{"jobId":"sildelaget-ais-anchors","args":{"windowDays":50,"recompute":true}}'
```

- **Vessel resolution reads the replica, not the API.** Name / registration
  mark → vessel id comes from `vessel` on the FishFacts MySQL replica, through
  the same `getAisPool` that `financials/repository.ts` uses (`backfill` role —
  never take connections from the live AIS tail). No extra credential, and
  `vessel.id` is the keyspace AIS fixes are keyed by (500/500 sampled
  `location.vessel_id` matched). The index is `vessel_status_id = 1` (12 167
  rows), held for `VESSEL_DIRECTORY_CACHE_TTL_MS` — one read an hour, never a
  query per report.
- **Marks are compared with punctuation stripped.** The journal writes
  `H -0190-S`, the registry stores `F 0032BD` / `VL0024AV`. Same identifier,
  different spacing — comparing them verbatim resolves none. Names use the
  FE's normalisation (trim + lower-case) unchanged.
- **A replica outage is never written down.** An unreadable registry is not
  evidence that a vessel does not exist: those reports are skipped, not stored
  as `no-vessel`.
- **Coverage, measured on the last 50 days of real reports** (150 distinct
  vessels): 86 resolve by name, 6 by name + mark, 4 by mark alone, 3 stay
  ambiguous, 51 are absent from the registry entirely.
- **Non-ok statuses are provisional.** `no-vessel` / `no-track` / `no-run` are
  re-derived every `AIS_ANCHOR_RETRY_AFTER_HOURS` while the report is younger
  than `AIS_ANCHOR_RETRY_WITHIN_DAYS`, because the registry gains vessels and
  AIS ingest lags the catch-journal collector. Only `ok` settles.
- **What counts as fishing is CODE, not config.** The band (0.3–5.5 kn, both
  ends inclusive) and the 30-minute gap rule are constants in
  `src/ais/fishing-runs.ts`, read by this derivation and by `/api/ais/effort`.
  There is deliberately no env override: the two endpoints cannot be
  configured into disagreeing, and changing the definition is a one-line edit
  plus a deploy. Do not restate 0.3 / 5.5 anywhere else — fishfacts-fe mirrors
  the same predicate and a drift is invisible until bubbles land in the wrong
  place. Each row stores a fingerprint of the rules it was derived under, so a
  deploy that moves them re-derives the affected rows by itself.
- **Speed is the whole qualification.** Any contiguous in-band stretch is a
  run, however short — Gilli asked for a bubble at every stretch of track at
  fishing speed. The old `>= 3 fixes` / `>= 15 minutes` rules were ours, never
  put to him, and are gone. The gap rule is not a qualification rule and stays:
  a centroid computed across an AIS blackout claims a position nothing was
  observed at, which is why the FE fades a track leg over a hole too.
- `SILDELAGET_AIS_ANCHOR_*` stays env, and the retry knobs
  (`AIS_ANCHOR_RETRY_AFTER_HOURS` / `AIS_ANCHOR_RETRY_WITHIN_DAYS`, in
  `sildelaget/ais-anchor.ts`) are constants a single run can override through
  its job args. Those are operational — how far back, how far is too far, how
  much per run — not part of what counts as fishing.

## Fishing Activity history (`/api/ais/activity`, `/api/ais/activity/vessels`)

Past-season heatmap in FishFacts' own `fishing_roll*d` GeoJSON shape, plus the
hover's vessel list. Code: `src/ais/activity*.ts`, `src/ais/vessel-registry.ts`.

- **One data source.** Every AIS read for these two routes is in
  `src/ais/activity-source.ts` behind `ActivityDataSource` (today: OUR
  ClickHouse). Routes, cache and shaping use only the interface, so moving to
  FishFacts' ClickHouse is a new implementation of it.
- **Registry copy.** The per-type speed band needs the vessel type before
  ClickHouse aggregates, so `ais_vessel_registry` (CH) holds
  `vessel_id → type, flag, name` from the MySQL `vessel` table. Filled at boot
  when empty and daily by the `ais-vessel-registry` job (04:10 UTC). Registry
  `SW` is served as `SE`. Until a snapshot exists both routes answer 503.
- **Cache.** Gzipped bodies; windows that ended over a day ago go to Postgres
  `ais_activity_cache` (shared by both replicas, byte-bounded by
  `ACTIVITY_CACHE_STORE_BYTES`) behind a per-pod LRU bounded by
  `ACTIVITY_CACHE_MEMORY_BYTES`. Bump `ACTIVITY_RULES_VERSION` (activity.ts)
  when the band, gap rule or lattice changes, or old answers keep being served.
- **The bbox never changes minutes.** Credit is computed over each vessel's
  whole in-window track; the bbox only picks candidate vessels and cuts the
  returned cells. A regional cell = the global cell = the hover over it.
- **Limits.** > 92 days → 422 `window_too_long`; > 31 days without a bbox of
  ≤ 2 500 deg² → 422 `global_window_too_long`; ClickHouse budget 30 s → 504.
  Hover `windows` must not overlap → 400. Auth is the `X-Auth-Token` header
  only.
- **Tracks (`/api/ais/activity/tracks`).** The same runs as the heatmap, in
  FishFacts' track-file shape, for the windows their files don't cover, plus
  one rule: a step over 30 kn ends a run, judged on the original fixes before
  any thinning, so every zoom draws the same runs. `bbox` and `zoom` are
  required: runs touching the bbox come back whole (never clipped, so a
  card's hours are true), thinned to about half a pixel at the zoom
  (consecutive fixes in one grid cell fold in SQL, then Douglas–Peucker; ends
  always kept). The heatmap's window gates, but over 31 days the bbox must be
  ≤ 800 deg² (about a country at zoom 6; the North Atlantic took 27–31 s for
  92 days), plus `422 too_many_points` over 1.5 M vertices (ClickHouse
  refuses over 750 k runs / 90 MB before Bun holds them) and a 3 GB
  ClickHouse memory cap (→ 504). The answer is read as one JSONCompact
  document: one cut short, ending in an error or losing its connection
  mid-body is a 504, never cached. Douglas–Peucker runs in 256-vertex
  chunks, yielding to the event loop, within a 10 s shaping budget (→ 504).
  Tracks time is elapsed milliseconds and duplicates are the latest ingested
  (the heatmap still counts second boundaries and takes `any`).
  Bump `ACTIVITY_TRACKS_VERSION` (activity-tracks.ts) when only the tracks'
  shaping changes.
- **Executed SQL tests.** `test/ais/activity-source.clickhouse.test.ts` runs
  both queries on a real ClickHouse when `TEST_CLICKHOUSE_URL` is set (CI has
  a ClickHouse service); without it the file is skipped.

## Drizzle (`drizzle.config.ts`)

```ts
extensionsFilters: ["postgis"],
tablesFilter: ["generic_events", "jmelding_*", "!pathway_*"],
```

- `extensionsFilters: ["postgis"]` keeps drizzle-kit's hands off `spatial_ref_sys`, `geometry_columns`, `geography_columns` (postgis owns them; Postgres rejects the drop anyway).
- The explicit `!pathway_*` negation is required even with positive `tablesFilter` patterns. Reason: drizzle-kit's filter (`bin.cjs:81902`) treats negate matchers as inclusive — every non-excluded table passes via the negate matchers, so positive patterns alone don't keep `pathway_*` out.
- CI runs `drizzle-kit push --force` against `postgis/postgis:16-3.4-alpine` (not `postgres:16-alpine` — the geometry column needs PostGIS installed).

## Release flow

- Conventional commits → release-please cuts a release PR (`chore(main): release X.Y.Z`).
- "Build and Deploy to Production" GHA tags the image, pushes to ECR, rolls the deployment automatically. No manual deploy step.
- Local test workflow uses `bunx drizzle-kit push --force` for fresh DB; geo black-box tests rely on the PostGIS-enabled service image (see above).

## Common operational checks

```sh
# Pod + version
kubectl -n public-sites get pods -l app=fishfacts-ai-backend \
  -o jsonpath='{.items[*].spec.containers[0].image}'

# Cluster state (leader election + pump cursor)
kubectl -n public-sites exec deploy/fishfacts-ai-backend -- sh -c \
  'bun -e "const sql=(await import(\"postgres\")).default(process.env.DATABASE_URL); \
   console.log(await sql\`select * from pathway_instances\`); \
   console.log(await sql\`select * from pathway_leases\`); \
   await sql.end()"'

# Recent non-health logs
kubectl -n public-sites logs deploy/fishfacts-ai-backend --since=5m | grep -v "/health"
```

## Gotchas

- **No SDK logs**: the `PathwaysBuilder` config in `src/pathways.ts` doesn't pass a `logger`. Plan provisioning/pulse/cluster behavior using CP API queries, not pod logs.
- **autoProvision.pathway must be `true`**: otherwise the SDK doesn't PUT /by-name, so it never learns `pathwayId`, so pulses + restart-command poller are silently disabled. The pathway being pre-created in the UI is *not* sufficient.
- **/api/jobs/run wrong key silently does the wrong thing**: `{ name: "..." }` is ignored; `runAll` fires (`mode: "all"` in the response is the tell). Must be `jobId` + `args`.
- **FishFacts login is form-encoded**, despite returning JSON. JSON body returns 401 "Bad credentials".
- **Usable returns intermittent HTTP 502**: every `JobStateStore.save` (state-fragment write) and `JobStateStore.load` can fail transiently. As of v1.5.1 the runner releases its in-memory `runningJobs` lock if the initial pre-IIFE save throws; the cron retries cleanly next hour. Symptom of regression: `/api/jobs/state` shows `runningJobIds` populated with no matching `[JobRunner] starting job` log + `Scheduled run failed: Usable API HTTP 5xx` — pod restart is the only mitigation.
