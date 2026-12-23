export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Fishfacts AI Backend API",
    version: "0.1.0",
  },
  tags: [
    { name: "System", description: "Service metadata and health" },
    { name: "Events", description: "Generic Flowcore event ingestion" },
    { name: "Jobs", description: "Background jobs and state" },
    {
      name: "Catch",
      description:
        "Read-only Sildelaget catch journal projections and FishFacts-compatible catch aggregates.",
    },
    { name: "Flowcore", description: "Virtual pathway callbacks" },
    {
      name: "J-meldinger",
      description:
        "Read-only geo queries over Fiskeridir J-melding announcements (jmNumber, fragment key, GeoJSON, bbox)",
    },
    {
      name: "Tiles",
      description:
        "Tile endpoints. Vector layers are Mapbox Vector Tiles produced server-side from PostGIS; raster layers are pre-cut WebP served from per-sheet PMTiles archives. Both are listed via /api/tiles/catalog.",
    },
    {
      name: "Areas",
      description:
        "Operator-curated areas (polygons / polylines). Reads are open to authenticated users; writes require the ADMIN authority.",
    },
    {
      name: "POI",
      description:
        "Point-of-Interest gazetteer (named lighthouses/landmarks used as narrative boundary vertices). Reads are public reference data; writes require the ADMIN authority and are event-sourced into editable Usable fragments.",
    },
    {
      name: "Reports",
      description:
        "In-chat issue reports: consented session captures from the FishFacts chat (chat log, parent tool calls, FE network requests) relayed into Usable Report fragments. Submission is open to any authenticated user; list/detail are ADMIN-only proxies over the Usable API.",
    },
    {
      name: "Regulations",
      description:
        "Admin Regulations Inbox (approval queue) read API: the case list, unread counts, and full case detail (revisions, per-area geometries, sources, links). ADMIN authority required; strictly read-only — every case mutation is an event with a projector.",
    },
    {
      name: "AIS",
      description:
        "Read-only AIS vessel position tracks from the ClickHouse read model. Supports multiple vessels and time-window filters (preset window or explicit from/to), server-side downsampled per vessel.",
    },
    {
      name: "AIS control",
      description:
        "Admin control of the AIS ingestion pipeline: enable forward-fill (live tail + pump from the cutover hour), start/pause/resume the historical backfill (which self-projects into ClickHouse), and inspect state.",
    },
    {
      name: "Docs",
      description: "OpenAPI document and rendered API reference",
    },
  ],
  paths: {
    "/": {
      get: {
        tags: ["System"],
        summary: "API docs redirect",
        responses: {
          "302": { description: "Redirects to API docs" },
        },
      },
    },
    "/health": {
      get: {
        tags: ["System"],
        summary: "Health check",
        responses: {
          "200": {
            description: "Service health",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/HealthResponse" },
              },
            },
          },
        },
      },
    },
    "/openapi.json": {
      get: {
        tags: ["Docs"],
        summary: "OpenAPI 3.0 document",
        responses: {
          "200": {
            description: "OpenAPI document for this service",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/docs": {
      get: {
        tags: ["Docs"],
        summary: "OpenAPI 3.0 document (alias of /openapi.json)",
        responses: {
          "200": {
            description: "OpenAPI document for this service",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/docs": {
      get: {
        tags: ["Docs"],
        summary: "Rendered API reference (Scalar)",
        responses: {
          "200": {
            description: "HTML page rendering the OpenAPI document",
            content: { "text/html": {} },
          },
        },
      },
    },
    "/swagger": {
      get: {
        tags: ["Docs"],
        summary: "Rendered API reference (alias of /docs)",
        responses: {
          "200": {
            description: "HTML page rendering the OpenAPI document",
            content: { "text/html": {} },
          },
        },
      },
    },
    "/api/events": {
      post: {
        tags: ["Events"],
        summary: "Emit a generic Flowcore event (ADMIN authority required)",
        description: "Requires a valid FishFacts token with ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/GenericEventInput" },
            },
          },
        },
        responses: {
          "202": {
            description: "Event accepted by Flowcore",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/EventAcceptedResponse" },
              },
            },
          },
          "400": {
            description: "Invalid payload",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": {
            description: "Flowcore write failed or auth upstream unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/events/{id}": {
      get: {
        tags: ["Events"],
        summary: "Read a projected generic event",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "Projected event",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/GenericEventRecord" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "404": { description: "Not found" },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/transformer": {
      post: {
        tags: ["Flowcore"],
        summary: "Flowcore transformer webhook",
        responses: {
          "200": { description: "Event processed" },
          "401": { description: "Invalid transformer secret" },
        },
      },
    },
    "/api/jobs/cron": {
      post: {
        tags: ["Jobs"],
        summary: "Run scheduled jobs (ADMIN authority required)",
        description:
          "Starts due scheduled jobs and returns immediately. Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "202": {
            description: "Jobs started",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/JobRunAllResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/jobs/run": {
      post: {
        tags: ["Jobs"],
        summary: "Run one or all jobs (ADMIN authority required)",
        description:
          "Starts a background job run and returns current state without waiting for completion. Requires ADMIN authority. Manual Sildelaget backfills can set args.selectedTime to any positive hour count.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/JobRunRequest" },
              examples: {
                all: {
                  summary: "Run all jobs",
                  value: {},
                },
                jmeldinger: {
                  summary: "Run J-meldinger",
                  value: {
                    jobId: "fiskeridir-jmeldinger",
                    args: {
                      maxItems: 25,
                      maxPages: 3,
                      refreshExisting: false,
                    },
                  },
                },
                sildelaget: {
                  summary: "Run Sildelaget catch journal",
                  value: {
                    jobId: "sildelaget-catchjournal",
                    args: {
                      selectedTime: 168,
                      selectedSpecies: "",
                      selectedCatchType: "",
                      isNor: true,
                    },
                  },
                },
                sildelagetBackfill: {
                  summary: "Manual Sildelaget backfill and route import",
                  value: {
                    jobId: "sildelaget-catchjournal",
                    args: {
                      selectedTime: 8760,
                      selectedSpecies: "",
                      selectedCatchType: "",
                      isNor: true,
                      backfill: true,
                    },
                  },
                },
              },
            },
          },
        },
        responses: {
          "202": {
            description: "Job run started",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/JobRunSingleResponse" },
                    { $ref: "#/components/schemas/JobRunAllResponse" },
                  ],
                },
              },
            },
          },
          "400": { description: "Invalid payload" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/jobs/state": {
      get: {
        tags: ["Jobs"],
        summary: "Read job state (ADMIN authority required)",
        description: "Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": {
            description: "Job state",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/JobStateResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/jobs/stop": {
      post: {
        tags: ["Jobs"],
        summary: "Stop a running job (ADMIN authority required)",
        description: "Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/JobStopRequest" },
              examples: {
                jmeldinger: {
                  summary: "Stop J-meldinger",
                  value: { jobId: "fiskeridir-jmeldinger" },
                },
                sildelaget: {
                  summary: "Stop Sildelaget catch journal",
                  value: { jobId: "sildelaget-catchjournal" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Stop request handled",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/JobStopResponse" },
              },
            },
          },
          "400": { description: "Invalid payload" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/reset": {
      post: {
        tags: ["Flowcore"],
        summary: "Virtual pathway reset callback",
        responses: {
          "200": { description: "Pump reset processed" },
          "401": { description: "Invalid reset secret" },
        },
      },
    },
    "/api/catch": {
      get: {
        tags: ["Catch"],
        summary: "List FishFacts-compatible catch aggregates",
        description:
          "Aggregates projected Sildelaget catch journal lines by report date and species. Response shape matches the FishFacts vessel catch wrapper.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date" },
            description:
              "Inclusive report date lower bound. Default today - 365 days.",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date" },
            description: "Inclusive report date upper bound. Default today.",
          },
          {
            name: "species",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "vesselName",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "registrationMark",
            in: "query",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "FishFacts-compatible catch wrapper",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/FishfactsCatchWrapper" },
                examples: {
                  sample: {
                    value: {
                      code: 0,
                      errors: [],
                      message: "",
                      data: {
                        catches: [
                          {
                            date: "2026-05-28",
                            totalFullWeightKg: 12500,
                            totalGuttedWeightKg: 0,
                            totalWeightKg: 12500,
                            catches: [
                              {
                                specie: "NVG-sild",
                                fullWeightKg: 12500,
                                guttedWeightKg: 0,
                                weightKg: 12500,
                              },
                            ],
                          },
                        ],
                        locations: [
                          {
                            id: 2852,
                            latitude: 60.7476,
                            longitude: 2.5143,
                            speed: 0,
                            heading: 0,
                            lastUpdate: "2026-05-28T10:30:00.000Z",
                          },
                        ],
                        aisPositions: [
                          {
                            innmeldingId: "123456",
                            status: "ok",
                            vesselId: 932,
                            reportedAt: "2026-05-28T08:30:00.000Z",
                            reportedLatitude: 60.7476,
                            reportedLongitude: 2.5143,
                            windowFrom: "2026-05-26T08:30:00.000Z",
                            windowTo: "2026-05-28T08:30:00.000Z",
                            fixCount: 1842,
                            runs: [
                              {
                                latitude: 61.0123,
                                longitude: 2.1187,
                                fixCount: 26,
                                runStart: "2026-05-27T22:05:00.000Z",
                                runEnd: "2026-05-27T23:10:00.000Z",
                                avgKnots: 2.4,
                                distanceFromReportedKm: 39.4,
                                beyondSanityLimit: false,
                              },
                            ],
                            computedAt: "2026-05-28T11:20:00.000Z",
                          },
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query parameters" },
          "401": { description: "Missing or invalid x-auth-token" },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/catch/full": {
      get: {
        tags: ["Catch"],
        summary: "List full Sildelaget catch entries",
        description:
          "Returns parent innmeldingsjournal entries with complete projected Sildelaget child lines.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date" },
            description:
              "Inclusive report date lower bound. Default today - 365 days.",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date" },
            description: "Inclusive report date upper bound. Default today.",
          },
          {
            name: "species",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "vesselName",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "registrationMark",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "innmeldingId",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "q",
            in: "query",
            description:
              "Case-insensitive search across innmelding id, vessel, registration mark, species, buyer, and receiver.",
            schema: { type: "string" },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 500, default: 50 },
          },
          {
            name: "cursor",
            in: "query",
            description:
              "Opaque pagination cursor returned by the previous page.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Page of Sildelaget catch entries",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/CatchFullPage" },
                examples: {
                  sample: {
                    value: {
                      rows: [
                        {
                          innmeldingId: "123456",
                          reportedDate: "2026-05-28",
                          reportedTime: "10:30:00",
                          vesselName: "Fiskebas",
                          registrationMark: "FO-123",
                          entryHash:
                            "8b1a9953c4611296a827abf8c47804d7f0f9d6f4b4ccf9a1b92d2bda8f6a3a9d",
                          sourceUrl:
                            "https://www.sildelaget.no/umbraco/api/catchjournal/ExportCatchJournal?selectedTime=168&selectedSpecies=&selectedCatchType=&isNor=true",
                          checkedAt: "2026-05-28T10:35:00.000Z",
                          rawEntry: {},
                          sourceEventId: "evt_123",
                          createdAt: "2026-05-28T10:36:00.000Z",
                          updatedAt: "2026-05-28T10:36:00.000Z",
                          lines: [
                            {
                              lineKey:
                                "4bf5122f344554c53bde2ebb8cd2b7e3d1600ad631c385a5d7c7b3e69b2c5c4b",
                              innmeldingId: "123456",
                              lineIndex: 0,
                              fishingStartDate: "2026-05-27",
                              fishingStartTime: "22:00:00",
                              species: "NVG-sild",
                              tonnes: 12.5,
                              weightKg: 12500,
                              average: 325,
                              catchType: "Direkte",
                              salesType: "Auksjon",
                              gear: "Not",
                              route: "5",
                              routeKey: "#0005",
                              routeFaoArea: "27.4.A",
                              routeCenterLatitude: 60.5,
                              routeCenterLongitude: 2.5,
                              routeCoordinates: [
                                { latitude: 60, longitude: 2 },
                                { latitude: 61, longitude: 2 },
                              ],
                              use: "Konsum",
                              buyer: "Buyer AS",
                              receiver: "Receiver AS",
                            },
                          ],
                        },
                      ],
                      nextCursor: null,
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query parameters" },
          "401": { description: "Missing or invalid x-auth-token" },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/ais/activity": {
      get: {
        tags: ["AIS"],
        summary: "Fishing Activity heatmap for one past window",
        description:
          "FishFacts' fishing-activity GeoJSON shape for any window from 2021 on: points on the 0.1° × 0.03° lattice (centres at floor()+½), `weights[flag][typeId]` = time-weighted fishing minutes (per-type speed band, gaps over 30 min credit nothing; never fix counts), plus `vessels` = distinct vessels in the cell. Flag and type come from the FishFacts vessel registry (registry `SW` served as `SE`). One request = one window; minutes add exactly across windows. Gzipped when accepted. Windows that ended over a day ago are immutable (`Cache-Control: immutable`) and cached in Postgres for every replica. Auth is the `X-Auth-Token` header only. Errors are `{ error, code }`, except 401, which is the auth middleware's `{ error }`.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "from",
            in: "query",
            required: true,
            schema: { type: "string" },
            description:
              "Inclusive ISO-8601 UTC instant, >= 2021-01-01T00:00:00Z",
            example: "2025-09-10T00:00:00Z",
          },
          {
            name: "to",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Exclusive ISO-8601 UTC instant, <= now",
            example: "2025-10-29T00:00:00Z",
          },
          {
            name: "bbox",
            in: "query",
            schema: { type: "string" },
            description:
              "minLon,minLat,maxLon,maxLat. Absent = global. Required (at most 2 500 deg²) for windows over 31 days. Only selects which cells are returned (every cell a fix inside it can fall in); never changes a cell's minutes, which come from each vessel's whole track in the window, so a cell here equals the same cell in the global answer.",
            example: "-30,55,35,80",
          },
          {
            name: "flags",
            in: "query",
            schema: { type: "string" },
            description:
              "CSV of ISO-2 codes; default the FE 11: FO,NO,IS,GL,DK,SE,GB,IE,CA,RU,NZ",
          },
          {
            name: "types",
            in: "query",
            schema: { type: "string" },
            description:
              "CSV of FishFacts vessel-type ids; default the FE 9: 2,28,4,3,5,10,29,8,6",
          },
          {
            name: "minRunMinutes",
            in: "query",
            schema: {
              type: "integer",
              minimum: 0,
              maximum: 132480,
              default: 0,
            },
            description:
              "Minimum credited minutes per fishing run, inclusive. Omitted or 0 is off: the answer is the same as without the parameter. Above 0, a run is consecutive in-band fixes with no step over the gap rule, and an out-of-band or missing speed also ends it. Evaluated within each window before spatial aggregation.",
          },
        ],
        responses: {
          "200": {
            description:
              "GeoJSON FeatureCollection (application/geo+json) with the applied minimum in `meta.minRunMinutes`",
          },
          "400": {
            description:
              "`bad_request`: missing/invalid parameter, unknown flag/type, from >= to, from < 2021, to > now",
          },
          "401": {
            description:
              '`X-Auth-Token` header missing or invalid (header only, no `?token=`): `{ error: "missing_auth_token" | "invalid_auth_token" }`, no `code`',
          },
          "422": {
            description:
              "`window_too_long` (> 92 days) or `global_window_too_long` (> 31 days without a bbox of at most 2 500 deg²)",
          },
          "503": {
            description:
              "`upstream_unavailable`: ClickHouse/MySQL unreachable, or the vessel registry not loaded yet",
          },
          "504": {
            description: "`upstream_timeout`: ClickHouse over its 60 s budget",
          },
        },
      },
    },
    "/api/ais/activity/tracks": {
      get: {
        tags: ["AIS"],
        summary: "Fishing Activity tracks for any window",
        description:
          "Fishing runs in FishFacts' own track-file shape (`fishing_roll*d_tracks_*.geojson`): a FeatureCollection of LineStrings, one per run, with `vessel_id`, `vessel_name`, `flag_iso`, `vessel_type_id` and `coord_times` (ISO seconds, one per vertex). A run is the heatmap's: consecutive in-band fixes with no step over 30 min (and at least `minRunMinutes` credited, when given), computed over the vessel's whole in-window track. Without `minRunMinutes`, off-band fixes are dropped before runs are formed, as in /api/ais/activity, so an off-band fix between two in-band ones does not end a run; with it, an off-band fix ends the run. One rule more than the heatmap: a step faster than 30 kn between consecutive fixes is a bad position and ends the run too, judged on the original fixes, so every zoom sees the same runs; each piece must then qualify for `minRunMinutes` and touch `bbox` on its own. Steps, the gap rule and the minimum use elapsed time at the stored millisecond precision; two fixes at one instant resolve to the latest ingested. Runs with at least one fix in `bbox` are returned whole (not clipped). Thinned to `zoom`: consecutive fixes in one tolerance cell fold to the first of them (a later return to the cell keeps its own vertex), then Douglas–Peucker, tolerance max(0.0003418°, 180 / (256 · 2^zoom)); a run's first and last vertex are always kept. Coordinates are given in [-180, 180]: a run that crosses the date line is returned whole, and the client unwraps it. Same window and filter limits as /api/ais/activity, but over 31 days the bbox must be at most 800 deg²; past windows immutable and cached. Gzipped when accepted.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "from",
            in: "query",
            required: true,
            schema: { type: "string", format: "date-time" },
            description: "As /api/ais/activity",
          },
          {
            name: "to",
            in: "query",
            required: true,
            schema: { type: "string", format: "date-time" },
            description: "As /api/ais/activity",
          },
          {
            name: "bbox",
            in: "query",
            required: true,
            schema: { type: "string" },
            description:
              "minLon,minLat,maxLon,maxLat. Required. Over 31 days, at most 800 deg² (about a country at zoom 6).",
            example: "-14,60,-2,64",
          },
          {
            name: "zoom",
            in: "query",
            required: true,
            schema: { type: "integer", minimum: 0, maximum: 22 },
            description:
              "The map zoom the answer is drawn at; sets the thinning",
            example: 7,
          },
          {
            name: "flags",
            in: "query",
            schema: { type: "string" },
            description: "As /api/ais/activity",
          },
          {
            name: "types",
            in: "query",
            schema: { type: "string" },
            description: "As /api/ais/activity",
          },
          {
            name: "minRunMinutes",
            in: "query",
            schema: { type: "integer", minimum: 0, default: 0 },
            description: "As /api/ais/activity; a shorter run is not returned",
          },
        ],
        responses: {
          "200": {
            description:
              "GeoJSON FeatureCollection of LineStrings, plus `meta { from, to, bbox, zoom, tolerance, minRunMinutes, points, generatedAt, cached }`",
          },
          "400": {
            description:
              "`bad_request`: missing bbox or zoom, or as /api/ais/activity",
          },
          "401": {
            description: "As /api/ais/activity",
          },
          "422": {
            description:
              "`window_too_long` (> 92 days), `global_window_too_long` (> 31 days and a bbox over 800 deg²: zoom in), or `too_many_points` (over 1 500 000 vertices after thinning, or over ClickHouse's result limit of 750 000 runs / 90 MB before it: zoom in)",
          },
          "503": {
            description: "`upstream_unavailable`, as /api/ais/activity",
          },
          "504": {
            description:
              "`upstream_timeout`: over the 60 s budget or the query's 3 GB memory cap, an answer that arrived cut short, or shaping it took over 10 s (never cached)",
          },
        },
      },
    },
    "/api/ais/activity/vessels": {
      get: {
        tags: ["AIS"],
        summary: "Fishing Activity hover: vessels and minutes in a circle",
        description:
          "Vessels with fishing minutes in the cells whose CENTRE lies within `radiusKm` (haversine) of `lat`/`lon`, distinct across all `windows` (a vessel in two seasons counts once, minutes added). Same rules as /api/ais/activity, so the minutes equal the heatmap weights summed over the same cells (the circle may cross ±180°). Fishing types only. Sorted by minutes, at most 50 rows; `vesselCount` and `totalMinutes` cover every vessel.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "windows",
            in: "query",
            required: true,
            schema: { type: "string" },
            description:
              "CSV of from/to ISO pairs, 1 to 6, each at most 92 days, pairwise non-overlapping (half-open, so touching is fine)",
            example:
              "2025-09-10T00:00:00Z/2025-10-29T00:00:00Z,2024-09-10T00:00:00Z/2024-10-29T00:00:00Z",
          },
          {
            name: "lat",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Degrees (rounded to 3 dp)",
            example: "62.235",
          },
          {
            name: "lon",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Degrees (rounded to 3 dp)",
            example: "-4.25",
          },
          {
            name: "radiusKm",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "0 < r <= 100 (rounded to 1 dp)",
            example: "15",
          },
          {
            name: "flags",
            in: "query",
            schema: { type: "string" },
            description: "As /api/ais/activity",
          },
          {
            name: "types",
            in: "query",
            schema: { type: "string" },
            description: "As /api/ais/activity",
          },
          {
            name: "minRunMinutes",
            in: "query",
            schema: {
              type: "integer",
              minimum: 0,
              maximum: 132480,
              default: 0,
            },
            description:
              "Minimum credited minutes per fishing run, inclusive. Omitted or 0 is off: the answer is the same as without the parameter. Above 0, a run is consecutive in-band fixes with no step over the gap rule, and an out-of-band or missing speed also ends it. Evaluated within each window before spatial aggregation.",
          },
        ],
        responses: {
          "200": {
            description:
              "{ vesselCount, totalMinutes, vessels: [{ vesselId, name, flag, typeId, minutes }] }",
          },
          "400": {
            description:
              "`bad_request`: invalid or overlapping windows, lat/lon/radiusKm, flags, types or minRunMinutes",
          },
          "401": {
            description:
              '`X-Auth-Token` header missing or invalid (header only, no `?token=`): `{ error: "missing_auth_token" | "invalid_auth_token" }`, no `code`',
          },
          "422": {
            description:
              "`window_too_long` (> 92 days) or `global_window_too_long` (> 31 days without a bbox of at most 2 500 deg²)",
          },
          "503": {
            description:
              "`upstream_unavailable`: ClickHouse/MySQL unreachable, or the vessel registry not loaded yet",
          },
          "504": {
            description: "`upstream_timeout`: ClickHouse over its 60 s budget",
          },
        },
      },
    },
    "/api/ais/tracks": {
      get: {
        tags: ["AIS"],
        summary: "Vessel position tracks (multi-vessel)",
        description:
          "Returns AIS position tracks for one or more vessels over a time window, from the ClickHouse read model. Provide a preset `window` (6h…90d) or explicit `from`/`to`. Each vessel's points are downsampled server-side to ~`maxPointsPerVessel` (latest fix per time bucket) and returned ascending by time; `last` is the most recent fix (heading/speed for the map label).",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "vesselIds",
            in: "query",
            required: true,
            schema: { type: "string" },
            description:
              "Comma-separated vessel ids (location.vessel_id). Max 50 per request.",
            example: "932,6264,1529",
          },
          {
            name: "window",
            in: "query",
            schema: {
              type: "string",
              enum: ["6h", "24h", "3d", "7d", "14d", "30d", "90d"],
            },
            description:
              "Preset time window ending now. Mutually exclusive with from/to. Defaults to 24h when neither window nor from/to is given.",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Inclusive lower bound (ISO-8601). Requires `to`.",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Exclusive upper bound (ISO-8601). Requires `from`.",
          },
          {
            name: "maxPointsPerVessel",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 50000,
              default: 2000,
            },
            description:
              "Cap on downsampled points returned per vessel (even time-bucket sampling).",
          },
          {
            name: "status",
            in: "query",
            schema: { type: "string" },
            description:
              "Optional comma-separated AIS status filter (e.g. 'Engaged in Fishing'). Use for the map's fishing-activity filter.",
          },
        ],
        responses: {
          "200": {
            description: "Per-vessel downsampled tracks",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AisTracksResponse" },
                examples: {
                  sample: {
                    value: {
                      from: "2026-06-13T10:00:00.000Z",
                      to: "2026-06-16T10:00:00.000Z",
                      vessels: [
                        {
                          vesselId: 932,
                          pointCount: 2,
                          last: {
                            t: "2026-06-16T09:58:18.000Z",
                            lat: 62.16043,
                            lon: -6.78112,
                            speed: 2.6,
                            heading: 126,
                            course: null,
                            status: "Engaged in Fishing",
                          },
                          points: [
                            {
                              t: "2026-06-16T08:00:00.000Z",
                              lat: 62.1,
                              lon: -6.8,
                              speed: 0,
                              heading: 90,
                              course: null,
                              status: "At anchor",
                            },
                            {
                              t: "2026-06-16T09:58:18.000Z",
                              lat: 62.16043,
                              lon: -6.78112,
                              speed: 2.6,
                              heading: 126,
                              course: null,
                              status: "Engaged in Fishing",
                            },
                          ],
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query parameters" },
          "401": { description: "Missing or invalid x-auth-token" },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/ais/tracks/windows": {
      post: {
        tags: ["AIS"],
        summary: "Vessel position tracks for many (vessel, time-window) pairs",
        description:
          "Batch form of the track read, for the map's tow overlay: a viewport holds hundreds of short windows scattered across years, and asking one at a time is one request per tow. Answers **one entry per requested window, in request order** — the same contract as FishFacts' `/vessels/batchTracks`. The same vessel may appear in many windows and gets a separate answer for each; a window with no fixes still gets its entry with `pointCount: 0`, and an unknown vessel id yields that empty entry rather than failing the whole request. Windows are inclusive at both ends (note GET /api/ais/tracks is `>= from AND < to`), and every returned fix falls inside its own window. Points come back ascending by time, thinned to `maxPointsPerWindow` per window.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/AisTrackWindowsRequest",
              },
              examples: {
                sample: {
                  value: {
                    windows: [
                      {
                        vesselId: 932,
                        from: "2026-06-16T08:00:00.000Z",
                        to: "2026-06-16T10:00:00.000Z",
                      },
                      {
                        vesselId: 932,
                        from: "2026-06-17T04:30:00.000Z",
                        to: "2026-06-17T06:00:00.000Z",
                      },
                    ],
                    maxPointsPerWindow: 4000,
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "One downsampled track per requested window",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AisTrackWindowsResponse",
                },
                examples: {
                  sample: {
                    value: {
                      windows: [
                        {
                          vesselId: 932,
                          from: "2026-06-16T08:00:00.000Z",
                          to: "2026-06-16T10:00:00.000Z",
                          pointCount: 2,
                          points: [
                            {
                              t: "2026-06-16T08:00:00.000Z",
                              lat: 62.1,
                              lon: -6.8,
                              speed: 0,
                              heading: 90,
                              course: null,
                              status: "At anchor",
                            },
                            {
                              t: "2026-06-16T09:58:18.000Z",
                              lat: 62.16043,
                              lon: -6.78112,
                              speed: 2.6,
                              heading: 126,
                              course: null,
                              status: "Engaged in Fishing",
                            },
                          ],
                        },
                        {
                          vesselId: 932,
                          from: "2026-06-17T04:30:00.000Z",
                          to: "2026-06-17T06:00:00.000Z",
                          pointCount: 0,
                          points: [],
                        },
                      ],
                    },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "Invalid body: `{ error: 'invalid_query', message }`. Per-window messages name the offending index, e.g. `windows[2]: from and to must both be ISO-8601 timestamps`, so a client can fix the one bad entry.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
                examples: {
                  sample: {
                    value: {
                      error: "invalid_query",
                      message:
                        "windows[2]: from and to must both be ISO-8601 timestamps",
                    },
                  },
                },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "502": { description: "Auth upstream unavailable" },
        },
      },
    },
    "/api/ais/enable": {
      post: {
        tags: ["AIS control"],
        summary: "Enable forward-fill + set the backfill cutover (ADMIN)",
        description:
          "Captures the cutover boundary T0 (current hour, floored), records the oldest source event time as the backfill start, and pins the live pump cursor to T0 so it projects live immediately. The live tail (cron) then forward-fills [T0, ∞). Call POST /api/ais/resume to start the historical backfill of [oldest, T0). Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": {
            description: "Forward-fill enabled; cutover + pump pin set",
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": { description: "Caller lacks the ADMIN authority" },
        },
      },
    },
    "/api/ais/resume": {
      post: {
        tags: ["AIS control"],
        summary: "Start/resume the historical backfill (ADMIN)",
        description:
          "Sets the durable backfill_enabled flag; the in-process supervisor (re)starts the backfill within ~60s, resuming from saved per-bucket state and self-projecting each hour-bucket into ClickHouse newest-first. Requires POST /api/ais/enable first. Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": { description: "Backfill enabled" },
          "400": { description: "enable not called yet" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": { description: "Caller lacks the ADMIN authority" },
        },
      },
    },
    "/api/ais/pause": {
      post: {
        tags: ["AIS control"],
        summary: "Pause the historical backfill (ADMIN)",
        description:
          "Clears backfill_enabled (durable) and requests stop of any running backfill. Forward-fill (live tail + pump) is unaffected. Resume with POST /api/ais/resume. Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": { description: "Backfill paused" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": { description: "Caller lacks the ADMIN authority" },
        },
      },
    },
    "/api/ais/state": {
      get: {
        tags: ["AIS control"],
        summary: "AIS pipeline control + progress (ADMIN)",
        description:
          "Returns the control config (cutover, backfill start, enabled flag), backfill bucket counts by status, total ClickHouse rows (pre-merge), and whether a backfill run is in flight. Requires ADMIN authority.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": { description: "Current AIS pipeline state" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": { description: "Caller lacks the ADMIN authority" },
        },
      },
    },
    "/api/jmeldinger": {
      get: {
        tags: ["J-meldinger"],
        summary: "List J-melding geo records (or query by bbox / near)",
        description:
          "When `bbox` is provided, returns records whose extracted points intersect the bounding box. When `near` is provided, returns records within `radiusKm` of the point. Otherwise lists records with optional `status`, `hasGeo`, and `q` (jmNumber prefix) filters. `bbox` and `near` are mutually exclusive.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "status",
            in: "query",
            description:
              "`current` means in force right now: the stored status plus the published validity window (`validFrom` <= now <= `validTo`). A record with no window is included. `archived` is the complement — stored as archived, or past its `validTo` whatever the source called it. `upcoming` returns adopted regulations whose window has not opened yet. Applies on every path, spatial queries included.",
            schema: {
              type: "string",
              enum: ["current", "archived", "upcoming", "unknown"],
            },
          },
          {
            name: "hasGeo",
            in: "query",
            schema: { type: "boolean" },
          },
          {
            name: "q",
            in: "query",
            description: "Case-insensitive prefix match against `jmNumber`.",
            schema: { type: "string" },
          },
          {
            name: "bbox",
            in: "query",
            description: "Bounding box `minLon,minLat,maxLon,maxLat` in WGS84.",
            schema: { type: "string", example: "24,70,32,72" },
          },
          {
            name: "near",
            in: "query",
            description: "Center point `lon,lat` in WGS84.",
            schema: { type: "string", example: "24.93,71.18" },
          },
          {
            name: "radiusKm",
            in: "query",
            description:
              "Radius in kilometers (used with `near`). Default 50, max 5000.",
            schema: { type: "number", minimum: 0, maximum: 5000, default: 50 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 200, default: 50 },
          },
          {
            name: "cursor",
            in: "query",
            description:
              "Opaque pagination cursor returned by the previous page.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Page of J-melding geo summaries",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/JMeldingGeoPage" },
              },
            },
          },
          "400": { description: "Invalid query parameters" },
          "401": { description: "Missing or invalid x-auth-token" },
        },
      },
    },
    "/api/jmeldinger/{jmNumber}": {
      get: {
        tags: ["J-meldinger"],
        summary: "Fetch a single J-melding geo record",
        description:
          "Accepts either the `jmNumber` (e.g. `j-67-2026`) or the Usable `fragmentKey` (e.g. `fishfacts-jmelding-j-67-2026`).",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "jmNumber",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "Full J-melding geo record",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/JMeldingGeoRecord" },
              },
            },
          },
          "404": { description: "Not found" },
          "401": { description: "Missing or invalid x-auth-token" },
        },
      },
    },
    "/api/tiles/catalog": {
      get: {
        tags: ["Tiles"],
        summary: "List available MVT layers",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": {
            description: "Tile catalog",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TileCatalogResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
        },
      },
    },
    "/api/tiles/historic-charts/{sheet}/{z}/{x}/{y}.webp": {
      get: {
        tags: ["Tiles"],
        summary: "Fetch a historic chart raster tile",
        description:
          "Returns a pre-cut WebP tile from a Kartverket Fiskerikartserien sheet. Tiles are read out of one PMTiles archive per sheet with HTTP range requests, and are immutable: a re-cut publishes a new archive. Returns `204 No Content` where the sheet does not cover the tile, which is most of any covering tile range.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "sheet",
            in: "path",
            required: true,
            description: "Sheet number from /api/tiles/catalog.",
            schema: { type: "string", example: "559" },
          },
          {
            name: "z",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 0, maximum: 22 },
          },
          {
            name: "x",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 0 },
          },
          {
            name: "y",
            in: "path",
            required: true,
            description:
              "Tile Y coordinate. The `.webp` extension is part of the URL.",
            schema: { type: "integer", minimum: 0 },
          },
          {
            name: "token",
            in: "query",
            required: false,
            description:
              "FishFacts auth token. Accepted on tile paths only, because a map raster source fetches tiles itself and cannot send the x-auth-token header.",
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": {
            description: "WebP raster tile",
            content: {
              "image/webp": { schema: { type: "string", format: "binary" } },
            },
          },
          "204": { description: "Tile outside the sheet's coverage" },
          "400": {
            description: "Invalid tile coordinates",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "404": {
            description: "Unknown sheet",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UnknownSheetError" },
              },
            },
          },
          "500": {
            description: "Tile read failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/tiles/{layer}/{z}/{x}/{y}.pbf": {
      get: {
        tags: ["Tiles"],
        summary: "Fetch a Mapbox Vector Tile for a layer",
        description:
          "Returns a Mapbox Vector Tile (MVT) protobuf for the given layer and XYZ tile coordinates. Returns `204 No Content` when the tile is empty.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "layer",
            in: "path",
            required: true,
            description: "Layer id from /api/tiles/catalog.",
            schema: { type: "string", example: "jmelding-closures" },
          },
          {
            name: "z",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 0, maximum: 22 },
          },
          {
            name: "x",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 0 },
          },
          {
            name: "y",
            in: "path",
            required: true,
            description:
              "Tile Y coordinate. The `.pbf` extension is part of the URL.",
            schema: { type: "integer", minimum: 0 },
          },
        ],
        responses: {
          "200": {
            description: "MVT protobuf",
            content: {
              "application/vnd.mapbox-vector-tile": {
                schema: { type: "string", format: "binary" },
              },
            },
          },
          "204": { description: "Empty tile" },
          "400": {
            description: "Invalid tile coordinates",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "404": {
            description: "Unknown tile layer",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/UnknownLayerError" },
              },
            },
          },
          "500": {
            description: "Tile generation failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/areas": {
      get: {
        tags: ["Areas"],
        summary: "List active areas",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": {
            description: "Active areas (soft-deleted entries excluded)",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AreaListResponse",
                },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
        },
      },
      post: {
        tags: ["Areas"],
        summary: "Create an area (ADMIN authority required)",
        description:
          "Emits a `fishfacts-areas.0/area.created.0` Flowcore event. The projection becomes visible via GET once the pump applies it.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AreaCreateInput" },
            },
          },
        },
        responses: {
          "202": {
            description: "Area creation event accepted by Flowcore",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AreaWriteResponse",
                },
              },
            },
          },
          "400": {
            description: "Invalid payload",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": {
            description: "Flowcore write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/poi": {
      get: {
        tags: ["POI"],
        summary: "List the Point-of-Interest gazetteer",
        description:
          "Public reference data. Served from the editable Usable POI fragments through a short in-process cache; the FE resolves landmark names against these entries by exact key / exact alias only.",
        responses: {
          "200": {
            description: "Gazetteer entries",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PoiListResponse" },
              },
            },
          },
          "503": {
            description: "Gazetteer source unavailable and no cached snapshot",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      post: {
        tags: ["POI"],
        summary: "Teach the gazetteer a POI (ADMIN authority required)",
        description:
          "Emits a `fishfacts-poi.0/poi.created.0` Flowcore event; a projector upserts the POI fragment in Usable (by key) with `verifiedBy`/`verifiedAt` stamped server-side from the authenticated admin. Deleting the fragment reverts resolution of the name to the fail-safe ask.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PoiCreateInput" },
            },
          },
        },
        responses: {
          "202": {
            description: "POI creation event accepted by Flowcore",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PoiWriteResponse" },
              },
            },
          },
          "400": {
            description: "Invalid payload",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": {
            description: "Flowcore write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/reports": {
      post: {
        tags: ["Reports"],
        summary: "Submit an in-chat issue report",
        description:
          "Receives the consented session capture from the FishFacts chat UI (chat log, parent tool calls, FE network requests), stamps the reporter server-side from the auth token, truncates oversized captures instead of rejecting them, and creates a Usable Report fragment (`status: reported`).",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ReportSubmission" },
            },
          },
        },
        responses: {
          "201": {
            description: "Report fragment created in Usable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ReportSubmitResponse" },
              },
            },
          },
          "400": {
            description: "Invalid payload",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "413": {
            description: "Body exceeds the 5 MB capture limit",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Usable write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "503": {
            description: "Reports feature not configured",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      get: {
        tags: ["Reports"],
        summary: "List issue reports (ADMIN authority required)",
        description:
          "Proxies the Usable Report fragment list — the FE never talks to the Usable API directly. Newest first; optional `status` filter on the report lifecycle (reported | triaged | reproducing | fixed | wontfix | closed).",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "status",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Filter by lifecycle status, e.g. `reported`.",
          },
        ],
        responses: {
          "200": {
            description: "Report list",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ReportListResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "503": {
            description: "Usable unavailable or reports not configured",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/reports/{id}": {
      get: {
        tags: ["Reports"],
        summary: "Fetch one issue report (ADMIN authority required)",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Usable fragment id returned by list/submit.",
          },
        ],
        responses: {
          "200": {
            description: "Full report incl. the raw capture content",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ReportDetail" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown report id" },
          "503": {
            description: "Usable unavailable or reports not configured",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/published": {
      get: {
        tags: ["Regulations"],
        summary: "List published regulations (any authenticated user)",
        description:
          "The user-facing read model (stage ③) — the ONE non-admin surface under /api/regulations. Serves only cases a human approved, and only the revision the approval PINNED: a redraft in progress never changes what this returns. Every entry carries its areas inline (parsed vertex sets, never derived polygons), shaped for main-chat parent tools and map layers. `metadataOnly: true` means the publish carries no geometry by design — an empty area list there is not a parse failure.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "jurisdiction",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Comma-separated jurisdictions, e.g. `FO,NO,IS`.",
          },
          {
            name: "status",
            in: "query",
            required: false,
            schema: {
              type: "string",
              enum: ["current", "all"],
              default: "current",
            },
            description:
              "`current` returns regulations in force right now (validity window from the published revision); `all` includes upcoming and expired ones, distinguished by each entry's `inForce`.",
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 100 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0, default: 0 },
          },
        ],
        responses: {
          "200": {
            description: "One page of published regulations with geometry",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/PublishedRegulationListResponse",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameter",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "503": {
            description: "Published read model unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/published/{id}": {
      get: {
        tags: ["Regulations"],
        summary: "One published regulation (any authenticated user)",
        description:
          "The pinned published view of a single case. A case that exists in the admin queue but is not published answers a plain 404 — this surface never reveals the queue.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id.",
          },
        ],
        responses: {
          "200": {
            description: "The published regulation with geometry",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/PublishedRegulation" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "404": { description: "Not published (or no such case)" },
          "503": {
            description: "Published read model unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/queue": {
      get: {
        tags: ["Regulations"],
        summary: "List approval-queue cases (ADMIN authority required)",
        description:
          "The §12 inbox list: urgency outranks recency (urgent cases stay on top after being read), newest queued first within an urgency band. Snoozed cases are hidden until their snooze passes unless `includeSnoozed=true`.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "status",
            in: "query",
            required: false,
            schema: { type: "string" },
            description:
              "Comma-separated admin-case statuses (unread | under_review | awaiting_information | awaiting_regulatory_validation | awaiting_geometry_validation | approved | published | rejected | duplicate | expired). An unknown status is a 400, not an empty list.",
          },
          {
            name: "jurisdiction",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Comma-separated jurisdictions, e.g. `FO,NO,IS`.",
          },
          {
            name: "urgency",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Comma-separated urgency values.",
          },
          {
            name: "assignee",
            in: "query",
            required: false,
            schema: { type: "string" },
            description: "Exact assignee username.",
          },
          {
            name: "unread",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["true", "false"] },
            description:
              "true → unread cases only; false → read cases only; omitted → both.",
          },
          {
            name: "includeSnoozed",
            in: "query",
            required: false,
            schema: { type: "string", enum: ["true", "false"] },
            description: "Include cases whose snooze has not yet passed.",
          },
          {
            name: "limit",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 1, maximum: 200, default: 50 },
          },
          {
            name: "offset",
            in: "query",
            required: false,
            schema: { type: "integer", minimum: 0, default: 0 },
          },
        ],
        responses: {
          "200": {
            description: "One page of queue cases plus the filtered total",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationQueueListResponse",
                },
              },
            },
          },
          "400": {
            description: "Invalid query parameter",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "503": {
            description: "Queue database unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/queue/counts": {
      get: {
        tags: ["Regulations"],
        summary: "Inbox badge counts (ADMIN authority required)",
        description:
          "Unread count for the inbox entry point (snoozed cases excluded — hidden means not nagging), the snoozed count, and a per-admin-status breakdown.",
        security: [{ FishfactsAuthToken: [] }],
        responses: {
          "200": {
            description: "Queue counts",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegulationQueueCounts" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "503": {
            description: "Queue database unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}": {
      get: {
        tags: ["Regulations"],
        summary: "Fetch one case in full (ADMIN authority required)",
        description:
          "The case record with its complete revision history (each revision carrying its verdict, snapshot references and per-area geometries), attached sources, replacement links and the private admin notes (newest first). The revision list is the audit trail the detail screen renders.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Deterministic case id from the queue list.",
          },
        ],
        responses: {
          "200": {
            description: "Full case detail",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RegulationCaseDetail" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "503": {
            description: "Queue database unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/actions": {
      post: {
        tags: ["Regulations"],
        summary: "Record an inbox action on a case (ADMIN authority required)",
        description:
          "Emits a `regulation.case.admin-action.recorded.0` event — the route mutates nothing directly; the projector applies the effect and appends the audit row, so the trail cannot disagree with the state. `actor` and `recordedAt` are stamped server-side from the auth token and clock. Answers 202: the event is durable, the projection catches up via the pump. The two declines (`reject`, `mark_duplicate`) are also the explicit un-publish: they clear the published pointer, removing the case from the non-admin published read model — the only path that does.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegulationAdminAction" },
            },
          },
        },
        responses: {
          "202": {
            description: "Action event accepted",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationActionAccepted",
                },
              },
            },
          },
          "400": {
            description:
              "Invalid action payload, `duplicate_of_self`, `duplicate_target_not_found`, or `snooze_until_in_past`",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "503": {
            description: "Queue database unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/notes": {
      post: {
        tags: ["Regulations"],
        summary:
          "Add a private admin note to a case (ADMIN authority required)",
        description:
          "Emits `regulation.case.note.recorded.0`; the projector is the only writer of `regulation_case_notes`. A note is a private working aide — it never enters a revision's fields, so it cannot reach the published read model, the Usable corpus fragment or the 1st mate. `actor` (`admin:<username>`) and `recordedAt` are stamped server-side. The route waits (at most 15 s, inside the admin UI's 25 s budget) for the note handler on whichever replica runs it, then answers 201 with the stored row; the 202 `status: \"processing\"` is the rare case where the projection outran that wait — the note is recorded and appears on the case once projected. Notes are append-only: there is deliberately no update or delete verb, and a correction is a second note.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["text"],
                properties: {
                  text: {
                    type: "string",
                    minLength: 1,
                    maxLength: 4000,
                    description:
                      "The note, trimmed. Whitespace-only is rejected.",
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "The stored note",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["note"],
                  properties: {
                    note: {
                      $ref: "#/components/schemas/RegulationCaseNote",
                    },
                  },
                },
              },
            },
          },
          "202": {
            description:
              "The note event is durable, but its projection had not landed when the wait gave up",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["noteId", "eventId", "recordedAt", "status"],
                  properties: {
                    noteId: { type: "string", format: "uuid" },
                    eventId: { type: "string" },
                    recordedAt: { type: "string", format: "date-time" },
                    status: { type: "string", enum: ["processing"] },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "`note_text_required` — empty, whitespace-only or over 4000 characters",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "503": {
            description: "Queue database unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/revisions": {
      post: {
        tags: ["Regulations"],
        summary: "Propose a redraft of a case (ADMIN authority required)",
        description:
          "Emits `regulation.case.revision.proposed.0`. The client sends the complete resulting field draft (plus a full replacement area set when geometry changed); the route derives the change list by diffing against the live case and requires a justification per changed field (§12). A base revision that is no longer current is refused with the diff. Untouched geometry is copied from the base so the event is self-contained.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/RegulationRevisionProposal",
              },
            },
          },
        },
        responses: {
          "202": {
            description:
              "Draft event accepted; body carries the new revision id",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationActionAccepted",
                },
              },
            },
          },
          "400": {
            description:
              "Invalid draft: `no_changes`, `missing_justification`, `justification_for_unchanged_field`, `group_not_found`, `group_not_of_jurisdiction`, `group_retired`, or schema violation",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "409": {
            description:
              "The named revision is superseded — body carries the revisions that landed since",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationStaleRevisionError",
                },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/revision-pointer": {
      post: {
        tags: ["Regulations"],
        summary: "Move the current-revision pointer (undo/redo; ADMIN)",
        description:
          "Emits `regulation.case.revision.pointer-moved.0`. Undo is a deterministic pointer move to an existing revision — a system affordance, never agent behaviour. The projection restores the target revision's fields, geometry set, verdict and validation flags.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["toRevisionId"],
                properties: {
                  toRevisionId: { type: "string", format: "uuid" },
                },
              },
            },
          },
        },
        responses: {
          "202": {
            description: "Pointer-move event accepted",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationActionAccepted",
                },
              },
            },
          },
          "400": {
            description: "`revision_not_of_case` or schema violation",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/validations": {
      post: {
        tags: ["Regulations"],
        summary: "Record a validation decision against a revision (ADMIN)",
        description:
          "Emits `regulation.case.validation.recorded.0`. Legal and geometry validation are SEPARATE decisions (§12); geometry validation is per-area (`geometryId` required exactly when scope is `geometry`). Only the current revision may be validated — a superseded one is a 409 with the diff.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/RegulationValidationRequest",
              },
            },
          },
        },
        responses: {
          "202": {
            description: "Validation event accepted",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationActionAccepted",
                },
              },
            },
          },
          "400": {
            description: "`geometry_not_of_revision` or schema violation",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "409": {
            description:
              "The named revision is superseded — body carries the revisions that landed since",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationStaleRevisionError",
                },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/approval": {
      post: {
        tags: ["Regulations"],
        summary:
          "Approve a named revision (ADMIN — human act, never a chat tool)",
        description:
          "Emits `regulation.case.approval.recorded.0`. The approval names a SPECIFIC revision id — that closes the edit-after-review race: a superseded revision is refused with the diff (409), and the projector re-checks under stream order, recording refused approvals rather than applying them. Requires the legal validation, and every per-area geometry validation unless `metadataOnly` (§12's publish-metadata-only path). An APPLIED approval IS the publish (one act): the case lands in `published` and the approved revision becomes what the non-admin published read model serves, pinned there until the next approval moves it or a decline (reject / mark_duplicate) withdraws it. This endpoint must never be registered as an admin-embed parent tool: the agent proposes, the human decides.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
            description: "Case id from the queue list.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/RegulationApprovalRequest",
              },
            },
          },
        },
        responses: {
          "202": {
            description: "Approval event accepted",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationActionAccepted",
                },
              },
            },
          },
          "400": {
            description: "Schema violation",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "409": {
            description:
              "The named revision is superseded — body carries the revisions that landed since",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegulationStaleRevisionError",
                },
              },
            },
          },
          "422": {
            description:
              "Validations missing — body lists which (`legal`, `geometry`)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/landmarks": {
      get: {
        tags: ["Regulations"],
        summary: "Resolve a landmark name against the POI gazetteer (ADMIN)",
        description:
          "The admin agent's `resolve_landmark`: accent- and case-insensitive match of a name against POI keys, titles and aliases (Faroese/Norwegian sources carry diacritics inconsistently; both sides are normalised). Backed by the same gazetteer as /api/poi; extend it with `save_poi` (POST /api/poi).",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "q",
            in: "query",
            required: true,
            schema: { type: "string", minLength: 2 },
            description: "Landmark name or fragment, min 2 characters.",
          },
        ],
        responses: {
          "200": {
            description: "Matching POIs (empty list = no match, not an error)",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["matches", "returned"],
                  properties: {
                    matches: {
                      type: "array",
                      items: { $ref: "#/components/schemas/PoiEntry" },
                    },
                    returned: { type: "integer" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Query shorter than 2 characters",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "503": {
            description: "POI gazetteer unavailable",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/reverdict": {
      post: {
        tags: ["Regulations"],
        summary: "Recompute the verdict for one case (ADMIN)",
        description:
          "Starts the bounded `regulation-verdict` job scoped to this case's key — the existing re-judge path, through the same embed → event → projection pipeline. The verdict lands asynchronously on the case's current revision.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "202": { description: "Verdict job started for this case" },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "409": {
            description: "The verdict job is already running",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Job start failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/extract-applicability": {
      post: {
        tags: ["Regulations"],
        summary:
          "Propose who this regulation applies to, from its text (ADMIN)",
        description:
          "Starts the bounded `regulation-applicability` job scoped to this case's key — also the RE-extraction path, since naming a case replaces the job's \"no applicability yet\" filter. The job reads the case's STORED source text through the ingestion embed and proposes the result as a normal revision event that changes only `fields.applicability`, with a verbatim source quote behind every stated dimension. An admin confirms or corrects it (via the ordinary revision flow) and approves; nothing here approves or publishes anything, and approval is never an agent tool. A stated value whose quote is not verbatim in the source fails that case by name in the run result rather than proposing part of it — poll `GET /api/jobs/state` for the run\u0027s outcome.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "202": {
            description:
              "Applicability extraction started for this case (`runId`, `jobId`, `caseKey`)",
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "409": {
            description: "The applicability job is already running",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Job start failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/cases/{id}/reparse": {
      post: {
        tags: ["Regulations"],
        summary: "Re-parse geometry from the stored source snapshot (ADMIN)",
        description:
          "Runs the deterministic coordinate parser over the current revision's STORED snapshot (never a refetch — decision 6's rollout path after a parser or POI fix) and, when the areas differ, proposes the result as a normal revision event: reviewable, justified, undoable via pointer move. Described boundaries from the statute reader are not deterministically reproducible and would be dropped — visible in the proposal.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description:
              "Parse result identical to the current areas — no revision proposed (`outcome: no_change`)",
          },
          "202": {
            description:
              "Revision proposed from the parse (`outcome: proposed`, with the new revision id and area counts)",
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown case id" },
          "422": {
            description: "The current revision has no stored snapshot text",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/groups": {
      get: {
        tags: ["Regulations"],
        summary:
          "List one country's regulation groups (ADMIN authority required)",
        description:
          "The admin-defined navigation groups of a single country, ordered as the group manager lists them. Retired groups are INCLUDED, with `retiredAt` set, so an admin can see what became of a name they remember; the published read never shows them.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "jurisdiction",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Case jurisdiction, e.g. `FO`.",
          },
        ],
        responses: {
          "200": {
            description: "The country's groups, ascending by sort order",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["groups"],
                  properties: {
                    groups: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/RegulationGroup",
                      },
                    },
                  },
                },
              },
            },
          },
          "400": {
            description: "Missing or invalid `jurisdiction`",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
        },
      },
      post: {
        tags: ["Regulations"],
        summary: "Create a regulation group (ADMIN authority required)",
        description:
          "Emits `regulation.group.created.0` and returns the PROJECTED group. The new group is appended last among the country's active groups. Creating a group changes nothing for users until a regulation is placed in it and that placement is approved.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["jurisdiction", "name"],
                properties: {
                  jurisdiction: { type: "string" },
                  name: { type: "string", minLength: 1, maxLength: 80 },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "The created group",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["group"],
                  properties: {
                    group: { $ref: "#/components/schemas/RegulationGroup" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Blank or over-long name, or missing jurisdiction",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "409": {
            description:
              "`group_name_taken` — an active group of that country already carries the name (case-insensitive); the body names its `groupId`",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/groups/reorder": {
      post: {
        tags: ["Regulations"],
        summary:
          "Reorder a country's regulation groups (ADMIN authority required)",
        description:
          "Emits `regulation.group.reordered.0` carrying the FULL resulting order, so `groupIds` must name that country's ACTIVE groups exactly once each. Order is navigation, so it reaches users at once — no case leaves the approved state.",
        security: [{ FishfactsAuthToken: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["jurisdiction", "groupIds"],
                properties: {
                  jurisdiction: { type: "string" },
                  groupIds: {
                    type: "array",
                    items: { type: "string", format: "uuid" },
                    minItems: 1,
                  },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "The country's groups in their new order",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["groups"],
                  properties: {
                    groups: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/RegulationGroup",
                      },
                    },
                  },
                },
              },
            },
          },
          "400": {
            description:
              "`group_order_mismatch` — `groupIds` is not exactly the country's active groups",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/groups/{id}/rename": {
      post: {
        tags: ["Regulations"],
        summary: "Rename a regulation group (ADMIN authority required)",
        description:
          "Emits `regulation.group.renamed.0`. A group name is a navigation label, so it reaches users immediately and no member case is touched or needs re-approving.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: {
                  name: { type: "string", minLength: 1, maxLength: 80 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "The renamed group",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["group"],
                  properties: {
                    group: { $ref: "#/components/schemas/RegulationGroup" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Blank or over-long name",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown group id" },
          "409": {
            description:
              "`group_name_taken` — another active group of that country already carries the name",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/regulations/groups/{id}/retire": {
      post: {
        tags: ["Regulations"],
        summary: "Retire a regulation group (ADMIN authority required)",
        description:
          "Emits `regulation.group.retired.0`. Retirement, never deletion: members keep their `groupId` and simply read back under their country's default group, so no approved case is disturbed. Retiring an already-retired group is a no-op that returns it unchanged.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "The retired group, with `retiredAt` set",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["group"],
                  properties: {
                    group: { $ref: "#/components/schemas/RegulationGroup" },
                  },
                },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Unknown group id" },
          "502": {
            description: "Flowcore event write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/areas/{id}": {
      get: {
        tags: ["Areas"],
        summary: "Fetch a single area",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "Area record",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AreaRecord" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "404": { description: "Not found" },
        },
      },
      put: {
        tags: ["Areas"],
        summary: "Update an area (ADMIN authority required)",
        description:
          "Emits a `fishfacts-areas.0/area.updated.0` Flowcore event. The patch must include at least one field.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AreaUpdateInput" },
            },
          },
        },
        responses: {
          "202": {
            description: "Area update event accepted by Flowcore",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AreaWriteResponse",
                },
              },
            },
          },
          "400": {
            description: "Invalid payload",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ValidationError" },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Not found" },
          "502": {
            description: "Flowcore write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      delete: {
        tags: ["Areas"],
        summary: "Soft-delete an area (ADMIN authority required)",
        description:
          "Emits a `fishfacts-areas.0/area.deleted.0` Flowcore event. The projection marks the row deleted but does not physically remove it.",
        security: [{ FishfactsAuthToken: [] }],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "202": {
            description: "Area deletion event accepted by Flowcore",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AreaWriteResponse",
                },
              },
            },
          },
          "401": { description: "Missing or invalid x-auth-token" },
          "403": {
            description: "Caller lacks the ADMIN authority",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ForbiddenError" },
              },
            },
          },
          "404": { description: "Not found" },
          "502": {
            description: "Flowcore write failed",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      FishfactsAuthToken: {
        type: "apiKey",
        in: "header",
        name: "x-auth-token",
        description:
          "Fishfacts session token issued by POST /api/v3/login on api.fishfacts.fo. The backend revalidates it against /api/v3/user/active on each cache miss.",
      },
    },
    schemas: {
      GenericEventInput: {
        type: "object",
        required: ["id", "kind"],
        properties: {
          id: { type: "string", format: "uuid" },
          kind: { type: "string", minLength: 1, maxLength: 100 },
          payload: {
            type: "object",
            additionalProperties: true,
            default: {},
          },
          metadata: {
            type: "object",
            additionalProperties: true,
            default: {},
          },
        },
      },
      JobRunRequest: {
        type: "object",
        additionalProperties: false,
        properties: {
          jobId: {
            type: "string",
            enum: ["fiskeridir-jmeldinger", "sildelaget-catchjournal"],
            description: "Omit to start all registered jobs.",
          },
          args: {
            oneOf: [
              { $ref: "#/components/schemas/FiskeridirJMeldingerArgs" },
              { $ref: "#/components/schemas/SildelagetCatchJournalArgs" },
            ],
          },
        },
      },
      FiskeridirJMeldingerArgs: {
        type: "object",
        additionalProperties: false,
        properties: {
          maxItems: {
            type: "integer",
            minimum: 1,
            description: "Max announcements to process in this run.",
          },
          maxPages: {
            type: "integer",
            minimum: 1,
            description: "Max listing pages to scan.",
          },
          includeArchived: {
            type: "boolean",
            default: false,
          },
          refreshExisting: {
            type: "boolean",
            default: false,
            description:
              "When false, existing Usable J-melding fragments are treated as already processed.",
          },
        },
      },
      SildelagetCatchJournalArgs: {
        type: "object",
        additionalProperties: false,
        properties: {
          selectedTime: {
            type: "integer",
            minimum: 1,
            default: 168,
            example: 8760,
            description:
              "Manual backfill duration in hours. Cron default is 168; use any positive integer, e.g. 8760 for one year.",
          },
          selectedSpecies: {
            type: "string",
            default: "",
          },
          selectedCatchType: {
            type: "string",
            default: "",
          },
          isNor: {
            type: "boolean",
            default: true,
          },
          backfill: {
            type: "boolean",
            default: false,
            description:
              "When true, emits all parsed entries for the selected duration so existing rows can be reimported with route metadata.",
          },
        },
      },
      JobStopRequest: {
        type: "object",
        required: ["jobId"],
        additionalProperties: false,
        properties: {
          jobId: {
            type: "string",
            enum: ["fiskeridir-jmeldinger", "sildelaget-catchjournal"],
          },
        },
      },
      JobRunSingleResponse: {
        type: "object",
        required: ["ok", "mode", "jobId", "runId", "state", "runAt"],
        properties: {
          ok: { type: "boolean", enum: [true] },
          mode: { type: "string", enum: ["single"] },
          jobId: { type: "string" },
          runId: { type: "string" },
          state: { $ref: "#/components/schemas/JobState" },
          runAt: { type: "string", format: "date-time" },
        },
      },
      JobRunAllResponse: {
        type: "object",
        required: ["ok", "mode", "results"],
        properties: {
          ok: { type: "boolean", enum: [true] },
          mode: { type: "string", enum: ["all"] },
          trigger: { type: "string", enum: ["cron"] },
          runAt: { type: "string", format: "date-time" },
          results: {
            type: "array",
            items: { $ref: "#/components/schemas/JobStartResult" },
          },
        },
      },
      JobStartResult: {
        type: "object",
        required: ["jobId", "status"],
        properties: {
          jobId: { type: "string" },
          status: { type: "string", enum: ["started", "skipped", "error"] },
          runId: { type: "string" },
          fragmentId: { type: "string" },
          state: { $ref: "#/components/schemas/JobState" },
          error: { type: "string" },
        },
      },
      JobStateResponse: {
        type: "object",
        required: [
          "ok",
          "fragmentIds",
          "jobs",
          "runningJobIds",
          "state",
          "now",
        ],
        properties: {
          ok: { type: "boolean", enum: [true] },
          fragmentIds: {
            type: "object",
            additionalProperties: { type: "string" },
          },
          jobs: {
            type: "array",
            items: { $ref: "#/components/schemas/JobDefinition" },
          },
          runningJobIds: {
            type: "array",
            items: { type: "string" },
          },
          state: {
            type: "object",
            additionalProperties: { $ref: "#/components/schemas/JobState" },
          },
          now: { type: "string", format: "date-time" },
        },
      },
      JobDefinition: {
        type: "object",
        required: ["id", "name", "schedule", "defaultArgs"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          schedule: { type: "string" },
          defaultArgs: {
            oneOf: [
              { $ref: "#/components/schemas/FiskeridirJMeldingerArgs" },
              { $ref: "#/components/schemas/SildelagetCatchJournalArgs" },
            ],
          },
        },
      },
      JobState: {
        type: "object",
        required: ["jobId", "status"],
        properties: {
          jobId: { type: "string" },
          status: {
            type: "string",
            enum: ["idle", "running", "success", "error", "stopping"],
          },
          runId: { type: "string" },
          startedAt: { type: "string", format: "date-time" },
          finishedAt: { type: "string", format: "date-time" },
          lastSuccessAt: { type: "string", format: "date-time" },
          lastError: { type: "string" },
          progress: { $ref: "#/components/schemas/JobProgress" },
          cursor: {
            type: "object",
            additionalProperties: true,
          },
        },
        additionalProperties: true,
      },
      JobProgress: {
        type: "object",
        properties: {
          scanned: { type: "integer" },
          emitted: { type: "integer" },
          skipped: { type: "integer" },
          total: { type: "integer" },
          percent: { type: "integer", minimum: 0, maximum: 100 },
          pagesProcessed: { type: "integer" },
          pagesTotal: { type: "integer" },
          itemsDiscovered: { type: "integer" },
          knownItems: { type: "integer" },
          skippedExisting: { type: "integer" },
          detailsProcessed: { type: "integer" },
          detailsTotal: { type: "integer" },
          message: { type: "string" },
        },
        additionalProperties: true,
      },
      JobStopResponse: {
        type: "object",
        required: ["ok", "jobId", "message"],
        properties: {
          ok: { type: "boolean", enum: [true] },
          jobId: { type: "string" },
          message: { type: "string" },
        },
      },
      FishfactsCatchWrapper: {
        type: "object",
        required: ["code", "errors", "message", "data"],
        properties: {
          code: { type: "integer", enum: [0] },
          errors: {
            type: "array",
            items: {},
            maxItems: 0,
          },
          message: { type: "string", enum: [""] },
          data: {
            type: "object",
            required: ["catches", "locations", "aisPositions"],
            properties: {
              catches: {
                type: "array",
                items: { $ref: "#/components/schemas/DayCatchResponse" },
              },
              locations: {
                type: "array",
                items: {
                  $ref: "#/components/schemas/VesselLocationResponse",
                },
              },
              aisPositions: {
                type: "array",
                description:
                  "Where each report's AIS track says the fishing happened. Reports the derivation has not run for are absent; reports it could not derive carry a status.",
                items: {
                  $ref: "#/components/schemas/SildelagetAisPosition",
                },
              },
            },
          },
        },
      },
      VesselLocationResponse: {
        type: "object",
        required: [
          "id",
          "latitude",
          "longitude",
          "speed",
          "heading",
          "lastUpdate",
        ],
        properties: {
          id: { type: "integer", format: "int64" },
          latitude: { type: "number" },
          longitude: { type: "number" },
          speed: { type: "number" },
          heading: { type: "number" },
          lastUpdate: { type: "string", format: "date-time" },
        },
      },
      DayCatchResponse: {
        type: "object",
        required: [
          "date",
          "totalFullWeightKg",
          "totalGuttedWeightKg",
          "totalWeightKg",
          "catches",
        ],
        properties: {
          date: { type: "string", format: "date" },
          totalFullWeightKg: { type: "number" },
          totalGuttedWeightKg: { type: "number" },
          totalWeightKg: { type: "number" },
          catches: {
            type: "array",
            items: { $ref: "#/components/schemas/CatchResponse" },
          },
        },
      },
      CatchResponse: {
        type: "object",
        required: ["specie", "fullWeightKg", "guttedWeightKg", "weightKg"],
        properties: {
          specie: { type: "string" },
          fullWeightKg: { type: "number" },
          guttedWeightKg: { type: "number" },
          weightKg: { type: "number" },
        },
      },
      SildelagetCatchEntry: {
        type: "object",
        required: [
          "innmeldingId",
          "reportedDate",
          "reportedTime",
          "vesselName",
          "registrationMark",
          "entryHash",
          "sourceUrl",
          "checkedAt",
          "rawEntry",
          "sourceEventId",
          "createdAt",
          "updatedAt",
          "lines",
          "aisPosition",
        ],
        properties: {
          aisPosition: {
            allOf: [{ $ref: "#/components/schemas/SildelagetAisPosition" }],
            nullable: true,
            description:
              "Derived AIS fishing positions for this report; null when the derivation has never run for it.",
          },
          innmeldingId: { type: "string" },
          reportedDate: { type: "string", format: "date", nullable: true },
          reportedTime: { type: "string", nullable: true },
          vesselName: { type: "string", nullable: true },
          registrationMark: { type: "string", nullable: true },
          entryHash: {
            type: "string",
            pattern: "^[a-f0-9]{64}$",
          },
          sourceUrl: { type: "string", format: "uri" },
          checkedAt: { type: "string", format: "date-time" },
          rawEntry: { type: "object", additionalProperties: true },
          sourceEventId: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          lines: {
            type: "array",
            items: { $ref: "#/components/schemas/SildelagetCatchLine" },
          },
        },
      },
      SildelagetCatchLine: {
        type: "object",
        required: [
          "lineKey",
          "innmeldingId",
          "lineIndex",
          "rawRow",
          "sourceEventId",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          lineKey: { type: "string", pattern: "^[a-f0-9]{64}$" },
          innmeldingId: { type: "string" },
          lineIndex: { type: "integer" },
          fishingStartDate: {
            type: "string",
            format: "date",
            nullable: true,
          },
          fishingStartTime: { type: "string", nullable: true },
          species: { type: "string", nullable: true },
          tonnes: { type: "number", nullable: true },
          weightKg: { type: "number", nullable: true },
          average: { type: "number", nullable: true },
          catchType: { type: "string", nullable: true },
          salesType: { type: "string", nullable: true },
          gear: { type: "string", nullable: true },
          route: { type: "string", nullable: true },
          routeKey: {
            type: "string",
            nullable: true,
            description:
              "Normalized Sildelaget catch-map route key, e.g. #0855.",
          },
          routeFaoArea: { type: "string", nullable: true },
          routeCenterLatitude: { type: "number", nullable: true },
          routeCenterLongitude: { type: "number", nullable: true },
          routeCoordinates: {
            type: "array",
            nullable: true,
            items: {
              type: "object",
              required: ["latitude", "longitude"],
              properties: {
                latitude: { type: "number" },
                longitude: { type: "number" },
              },
            },
          },
          use: { type: "string", nullable: true },
          pct1: { type: "number", nullable: true },
          pct2: { type: "number", nullable: true },
          pct3: { type: "number", nullable: true },
          pct4: { type: "number", nullable: true },
          assortment: { type: "string", nullable: true },
          offerEastSouth: { type: "string", nullable: true },
          offerEastSouthDate: {
            type: "string",
            format: "date",
            nullable: true,
          },
          offerEastSouthTime: { type: "string", nullable: true },
          offerEastNorth: { type: "string", nullable: true },
          offerEastNorthDate: {
            type: "string",
            format: "date",
            nullable: true,
          },
          offerEastNorthTime: { type: "string", nullable: true },
          offerWestSouth: { type: "string", nullable: true },
          offerWestSouthDate: {
            type: "string",
            format: "date",
            nullable: true,
          },
          offerWestSouthTime: { type: "string", nullable: true },
          offerWestNorth: { type: "string", nullable: true },
          offerWestNorthDate: {
            type: "string",
            format: "date",
            nullable: true,
          },
          offerWestNorthTime: { type: "string", nullable: true },
          leasedVessel: { type: "string", nullable: true },
          economicZone: { type: "string", nullable: true },
          municipality: { type: "string", nullable: true },
          coFisher: { type: "string", nullable: true },
          buyer: { type: "string", nullable: true },
          receiver: { type: "string", nullable: true },
          nationality: { type: "string", nullable: true },
          rawRow: { type: "object", additionalProperties: true },
          sourceEventId: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      SildelagetAisPosition: {
        type: "object",
        description:
          "AIS-derived fishing positions for one innmelding: every contiguous stretch of track inside the fishing-speed band (0.3–5.5 kn, both ends inclusive) in the 48 h before the report, each anchored at its centroid. A stretch ends at an out-of-band fix, at a fix with no speed, or at a coverage gap over 30 minutes — never bridged across one, since a centroid spanning a gap would claim a position nothing was observed at. There is no minimum length: a run may rest on a single fix, and `fixCount` is the field to weigh one by.",
        required: [
          "innmeldingId",
          "status",
          "vesselId",
          "reportedAt",
          "reportedLatitude",
          "reportedLongitude",
          "windowFrom",
          "windowTo",
          "fixCount",
          "runs",
          "computedAt",
        ],
        properties: {
          innmeldingId: { type: "string" },
          status: {
            type: "string",
            enum: ["ok", "no-vessel", "no-track", "no-run"],
            description:
              "no-vessel: the report's vessel could not be resolved. no-track: no AIS fixes in the window. no-run: fixes, but none form a qualifying fishing run. Anything but ok means runs is empty and the client should say so rather than fall back silently.",
          },
          vesselId: { type: "integer", nullable: true },
          reportedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
            description:
              "Report timestamp in UTC, resolved from the journal's own timezone.",
          },
          reportedLatitude: { type: "number", nullable: true },
          reportedLongitude: { type: "number", nullable: true },
          windowFrom: { type: "string", format: "date-time" },
          windowTo: { type: "string", format: "date-time" },
          fixCount: {
            type: "integer",
            description: "AIS fixes examined in the window.",
          },
          runs: {
            type: "array",
            items: { $ref: "#/components/schemas/SildelagetAisRun" },
          },
          computedAt: { type: "string", format: "date-time" },
        },
      },
      SildelagetAisRun: {
        type: "object",
        required: [
          "latitude",
          "longitude",
          "fixCount",
          "runStart",
          "runEnd",
          "avgKnots",
          "distanceFromReportedKm",
          "beyondSanityLimit",
        ],
        properties: {
          latitude: { type: "number", description: "Centroid of the run." },
          longitude: { type: "number" },
          fixCount: {
            type: "integer",
            description:
              "Fixes in the run — its weight. Every one carries a speed, so avgKnots is the mean over exactly these fixes. A run may have just one: the derivation reports what it observed and leaves the judgement to the client.",
          },
          runStart: { type: "string", format: "date-time" },
          runEnd: { type: "string", format: "date-time" },
          avgKnots: { type: "number" },
          distanceFromReportedKm: {
            type: "number",
            nullable: true,
            description:
              "Great-circle km from the reported coordinate; null when the report carries none.",
          },
          beyondSanityLimit: {
            type: "boolean",
            description:
              "Further from the reported coordinate than the 150 km sanity limit — flagged, never dropped.",
          },
        },
      },
      CatchFullPage: {
        type: "object",
        required: ["rows", "nextCursor"],
        properties: {
          rows: {
            type: "array",
            items: { $ref: "#/components/schemas/SildelagetCatchEntry" },
          },
          nextCursor: { type: "string", nullable: true },
        },
      },
      JMeldingGeoListRow: {
        type: "object",
        required: [
          "jmNumber",
          "fragmentKey",
          "title",
          "status",
          "url",
          "hasGeo",
        ],
        properties: {
          jmNumber: { type: "string", example: "j-67-2026" },
          fragmentKey: {
            type: "string",
            example: "fishfacts-jmelding-j-67-2026",
          },
          fragmentId: {
            type: "string",
            format: "uuid",
            nullable: true,
            description: "Usable fragment id, when known.",
          },
          title: { type: "string" },
          status: {
            type: "string",
            enum: ["current", "archived", "unknown"],
          },
          url: { type: "string", format: "uri" },
          validFrom: {
            type: "string",
            format: "date-time",
            nullable: true,
            description:
              "Start of the validity window as published by the source; null when none was given.",
          },
          validTo: {
            type: "string",
            format: "date-time",
            nullable: true,
            description:
              "End of the validity window, inclusive of its final day. Null means open-ended (or not yet captured for this record).",
          },
          hasGeo: { type: "boolean" },
          bbox: {
            type: "array",
            nullable: true,
            description: "[minLon, minLat, maxLon, maxLat] in WGS84.",
            items: { type: "number" },
            minItems: 4,
            maxItems: 4,
          },
        },
      },
      JMeldingGeoPage: {
        type: "object",
        required: ["rows", "nextCursor"],
        properties: {
          rows: {
            type: "array",
            items: { $ref: "#/components/schemas/JMeldingGeoListRow" },
          },
          nextCursor: { type: "string", nullable: true },
        },
      },
      JMeldingGeoRecord: {
        allOf: [
          { $ref: "#/components/schemas/JMeldingGeoListRow" },
          {
            type: "object",
            required: ["signature", "areas", "createdAt", "updatedAt"],
            properties: {
              signature: { type: "string" },
              areas: {
                type: "array",
                description:
                  "Named sub-areas, each with raw points. `name` may be null when no preceding heading was detected.",
                items: {
                  type: "object",
                  required: ["points"],
                  properties: {
                    name: { type: "string", nullable: true },
                    points: {
                      type: "array",
                      items: {
                        type: "object",
                        required: ["lat", "lon"],
                        properties: {
                          lat: { type: "number" },
                          lon: { type: "number" },
                        },
                      },
                    },
                  },
                },
              },
              geojson: {
                type: "object",
                nullable: true,
                description:
                  "GeoJSON FeatureCollection rendered from extracted points (one Feature per area). May be the stored projector output or computed via PostGIS ST_AsGeoJSON.",
                additionalProperties: true,
              },
              createdAt: { type: "string", format: "date-time" },
              updatedAt: { type: "string", format: "date-time" },
            },
          },
        ],
      },
      HealthResponse: {
        type: "object",
        required: ["ok"],
        properties: { ok: { type: "boolean", enum: [true] } },
      },
      ErrorResponse: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          message: { type: "string" },
          reason: { type: "string" },
        },
        additionalProperties: true,
      },
      ValidationError: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string", enum: ["invalid_payload"] },
          issues: {
            type: "array",
            description: "Zod issue list when validation fails.",
            items: { type: "object", additionalProperties: true },
          },
        },
      },
      ForbiddenError: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string", enum: ["forbidden"] },
          reason: { type: "string", enum: ["admin_required"] },
        },
      },
      UnknownLayerError: {
        type: "object",
        required: ["error", "layer"],
        properties: {
          error: { type: "string", enum: ["unknown_layer"] },
          layer: { type: "string" },
        },
      },
      UnknownSheetError: {
        type: "object",
        required: ["error", "sheet"],
        properties: {
          error: { type: "string", enum: ["unknown_sheet"] },
          sheet: { type: "string" },
        },
      },
      EventAcceptedResponse: {
        type: "object",
        required: ["eventId"],
        properties: {
          eventId: {
            type: "string",
            description: "Flowcore event id assigned to the ingested event.",
          },
        },
      },
      GenericEventRecord: {
        type: "object",
        required: [
          "id",
          "kind",
          "payload",
          "metadata",
          "sourceEventId",
          "validTime",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          kind: { type: "string" },
          payload: { type: "object", additionalProperties: true },
          metadata: { type: "object", additionalProperties: true },
          sourceEventId: {
            type: "string",
            description: "Flowcore event id that produced this projection.",
          },
          validTime: { type: "string", format: "date-time" },
        },
      },
      TileLayerKind: {
        type: "string",
        enum: ["polygon", "line", "point", "point-heatmap"],
      },
      TileLayer: {
        type: "object",
        required: ["id", "kind", "description", "attributes"],
        properties: {
          id: { type: "string", example: "jmelding-closures" },
          kind: { $ref: "#/components/schemas/TileLayerKind" },
          description: { type: "string" },
          attributes: {
            type: "array",
            description:
              "MVT feature property names emitted by this layer in addition to the geometry.",
            items: { type: "string" },
          },
        },
      },
      HistoricChartLayer: {
        type: "object",
        required: [
          "sheet",
          "year",
          "description",
          "attribution",
          "bounds",
          "placementErrorKm",
          "tiles",
        ],
        properties: {
          sheet: { type: "string", example: "559" },
          year: { type: "integer", example: 2005 },
          assetId: {
            type: "string",
            description:
              "Usable Assets file id of the sheet's PMTiles archive.",
          },
          description: { type: "string" },
          attribution: {
            type: "string",
            description:
              "Required by CC BY 4.0 — render this wherever the sheet is drawn.",
            example:
              "Kartverket: Fiskerikart 559 — Nordsjøen – nordre blad, 2005 — CC BY 4.0",
          },
          bounds: {
            type: "array",
            description:
              "[west, south, east, north] from the fitted graticule.",
            items: { type: "number" },
            minItems: 4,
            maxItems: 4,
          },
          placementErrorKm: {
            type: "number",
            description:
              "How far the fitted georeference lands from the sheet's own printed corners. Sheets above a few km are not fit to show without a human placement pass.",
            example: 1.4,
          },
          tiles: {
            type: "string",
            description: "Tile URL template, relative to /api/tiles.",
            example: "historic-charts/559/{z}/{x}/{y}.webp",
          },
        },
      },
      TileCatalogResponse: {
        type: "object",
        required: ["layers", "rasterLayers"],
        properties: {
          layers: {
            type: "array",
            items: { $ref: "#/components/schemas/TileLayer" },
          },
          rasterLayers: {
            type: "array",
            items: { $ref: "#/components/schemas/HistoricChartLayer" },
          },
        },
      },
      AreaGeometryType: {
        type: "string",
        enum: ["polygon", "polyline"],
      },
      AreaGeometryPolygon: {
        type: "object",
        required: ["type", "coordinates"],
        properties: {
          type: { type: "string", enum: ["Polygon"] },
          coordinates: {
            type: "array",
            description:
              "GeoJSON Polygon coordinates: array of linear rings, each an array of [lon, lat] pairs.",
            items: {
              type: "array",
              items: {
                type: "array",
                items: { type: "number" },
                minItems: 2,
                maxItems: 2,
              },
            },
          },
        },
      },
      AreaGeometryLineString: {
        type: "object",
        required: ["type", "coordinates"],
        properties: {
          type: { type: "string", enum: ["LineString"] },
          coordinates: {
            type: "array",
            description:
              "GeoJSON LineString coordinates: array of [lon, lat] pairs.",
            items: {
              type: "array",
              items: { type: "number" },
              minItems: 2,
              maxItems: 2,
            },
          },
        },
      },
      AreaGeometry: {
        oneOf: [
          { $ref: "#/components/schemas/AreaGeometryPolygon" },
          { $ref: "#/components/schemas/AreaGeometryLineString" },
        ],
        discriminator: {
          propertyName: "type",
          mapping: {
            Polygon: "#/components/schemas/AreaGeometryPolygon",
            LineString: "#/components/schemas/AreaGeometryLineString",
          },
        },
      },
      AreaRecord: {
        type: "object",
        required: [
          "id",
          "name",
          "groupName",
          "geometryType",
          "geometry",
          "color",
          "notes",
          "createdBy",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          groupName: { type: "string" },
          geometryType: { $ref: "#/components/schemas/AreaGeometryType" },
          geometry: { $ref: "#/components/schemas/AreaGeometry" },
          color: { type: "string", nullable: true },
          notes: { type: "string", nullable: true },
          createdBy: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      AreaListResponse: {
        type: "object",
        required: ["rows"],
        properties: {
          rows: {
            type: "array",
            items: { $ref: "#/components/schemas/AreaRecord" },
          },
        },
      },
      AreaCreateInput: {
        type: "object",
        required: ["name", "groupName", "geometryType", "geometry"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120 },
          groupName: { type: "string", minLength: 1, maxLength: 80 },
          geometryType: { $ref: "#/components/schemas/AreaGeometryType" },
          geometry: { $ref: "#/components/schemas/AreaGeometry" },
          color: { type: "string", minLength: 1, maxLength: 32 },
          notes: { type: "string", maxLength: 2000 },
        },
      },
      AreaUpdateInput: {
        type: "object",
        minProperties: 1,
        additionalProperties: false,
        description:
          "Partial update. At least one property must be present. `color` and `notes` may be set to null to clear them.",
        properties: {
          name: { type: "string", minLength: 1, maxLength: 120 },
          groupName: { type: "string", minLength: 1, maxLength: 80 },
          geometryType: { $ref: "#/components/schemas/AreaGeometryType" },
          geometry: { $ref: "#/components/schemas/AreaGeometry" },
          color: {
            type: "string",
            nullable: true,
            minLength: 1,
            maxLength: 32,
          },
          notes: { type: "string", nullable: true, maxLength: 2000 },
        },
      },
      AreaWriteResponse: {
        type: "object",
        required: ["areaId", "eventId"],
        properties: {
          areaId: { type: "string", format: "uuid" },
          eventId: {
            type: "string",
            description:
              "Flowcore event id for the create/update/delete event emitted by this request.",
          },
        },
      },
      PoiEntry: {
        type: "object",
        required: ["key", "lat", "lng"],
        properties: {
          key: {
            type: "string",
            pattern: "^[a-z0-9_]+$",
            description: "Stable snake_case resolver key, e.g. hanstholm_fyr.",
          },
          lat: { type: "number", minimum: -90, maximum: 90 },
          lng: { type: "number", minimum: -180, maximum: 180 },
          title: { type: "string" },
          aliases: { type: "array", items: { type: "string" } },
          source: { type: "string" },
        },
      },
      PoiListResponse: {
        type: "object",
        required: ["pois", "returned"],
        properties: {
          pois: {
            type: "array",
            items: { $ref: "#/components/schemas/PoiEntry" },
          },
          returned: { type: "integer" },
        },
      },
      PoiCreateInput: {
        type: "object",
        required: ["key", "title", "lat", "lng", "source"],
        additionalProperties: false,
        description:
          "verifiedBy/verifiedAt are NOT accepted — attribution is stamped server-side from the authenticated admin.",
        properties: {
          key: {
            type: "string",
            pattern: "^[a-z0-9_]+$",
            minLength: 1,
            maxLength: 80,
          },
          title: { type: "string", minLength: 1, maxLength: 120 },
          lat: { type: "number", minimum: -90, maximum: 90 },
          lng: { type: "number", minimum: -180, maximum: 180 },
          aliases: {
            type: "array",
            maxItems: 20,
            items: { type: "string", minLength: 1, maxLength: 120 },
          },
          source: {
            type: "string",
            minLength: 1,
            maxLength: 300,
            description:
              "Where the coordinate comes from (official register reference, or who supplied it in chat).",
          },
        },
      },
      PoiWriteResponse: {
        type: "object",
        required: ["key", "eventId", "verifiedAt"],
        properties: {
          key: { type: "string" },
          eventId: {
            type: "string",
            description: "Flowcore event id for the emitted poi.created event.",
          },
          verifiedAt: { type: "string", format: "date-time" },
        },
      },
      ReportSubmission: {
        type: "object",
        required: ["sessionId"],
        properties: {
          sessionId: { type: "string" },
          userDescription: {
            type: "string",
            description: "Optional 'What went wrong?' text from the user.",
          },
          contactEmail: {
            type: "string",
            format: "email",
            description:
              "Optional follow-up email (fallback — FishFacts tokens don't expose an email).",
          },
          appVersion: { type: "string" },
          userAgent: { type: "string" },
          viewport: {
            type: "object",
            properties: {
              width: { type: "integer" },
              height: { type: "integer" },
            },
          },
          capturedAt: { type: "string", format: "date-time" },
          messages: {
            type: "array",
            description: "Chat log, oldest first.",
            items: {
              type: "object",
              required: ["role", "content"],
              properties: {
                id: { type: "string" },
                role: { type: "string" },
                content: { type: "string" },
                createdAt: { type: "string" },
              },
            },
          },
          toolCalls: {
            type: "array",
            description: "Parent tool calls (TOOL_CALL/TOOL_RESPONSE).",
            items: {
              type: "object",
              required: ["tool"],
              properties: {
                tool: { type: "string" },
                args: {},
                result: {},
                error: { type: "string" },
                calledAt: { type: "string" },
                durationMs: { type: "number" },
              },
            },
          },
          networkRequests: {
            type: "array",
            description: "FE-originated fetches (FE-visible scope only).",
            items: {
              type: "object",
              required: ["method", "url"],
              properties: {
                method: { type: "string" },
                url: { type: "string" },
                status: { type: "integer" },
                ok: { type: "boolean" },
                error: { type: "string" },
                startedAt: { type: "string" },
                durationMs: { type: "number" },
              },
            },
          },
        },
      },
      ReportSubmitResponse: {
        type: "object",
        required: ["reportId", "fragmentId", "status"],
        properties: {
          reportId: { type: "string", format: "uuid" },
          fragmentId: {
            type: "string",
            description: "Usable fragment id of the created report.",
          },
          status: { type: "string", enum: ["reported"] },
        },
      },
      ReportListItem: {
        type: "object",
        required: ["id", "title", "status", "reporter"],
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          status: { type: "string" },
          reportedAt: { type: "string", format: "date-time" },
          sessionId: { type: "string" },
          reporter: {
            type: "object",
            description: "Server-verified identity from the auth token.",
            properties: {
              fishfactsUserId: { type: "integer" },
              username: { type: "string" },
            },
          },
          contactEmail: {
            type: "string",
            description:
              "User-supplied follow-up address — NOT a verified identity field.",
          },
          appVersion: { type: "string" },
          capturedMessageCount: { type: "integer" },
          capturedToolCallCount: { type: "integer" },
          capturedNetworkRequestCount: { type: "integer" },
          truncated: { type: "boolean" },
        },
      },
      ReportListResponse: {
        type: "object",
        required: ["reports", "returned"],
        properties: {
          reports: {
            type: "array",
            items: { $ref: "#/components/schemas/ReportListItem" },
          },
          returned: { type: "integer" },
        },
      },
      ReportDetail: {
        allOf: [
          { $ref: "#/components/schemas/ReportListItem" },
          {
            type: "object",
            required: ["content"],
            properties: {
              content: {
                type: "string",
                description:
                  "Full report fragment markdown (frontmatter + chat log + tool calls + network requests).",
              },
            },
          },
        ],
      },
      RegulationGroup: {
        type: "object",
        description:
          "An admin-defined navigation group under one country. Its name and order are navigation, so they take effect at once; which regulations belong to it rides the approval pin.",
        required: ["groupId", "jurisdiction", "name", "sortOrder", "retiredAt"],
        properties: {
          groupId: { type: "string", format: "uuid" },
          jurisdiction: { type: "string" },
          name: { type: "string", maxLength: 80 },
          sortOrder: {
            type: "integer",
            description: "Ascending position among that country's groups.",
          },
          retiredAt: {
            type: "string",
            format: "date-time",
            nullable: true,
            description:
              "Non-null = retired. Listed for admins; never shown to users.",
          },
        },
      },
      RegulationQueueCase: {
        type: "object",
        description:
          "One approval-queue case as the inbox lists it. Timestamps are ISO 8601; nullable fields are null until the pipeline or an admin fills them.",
        required: [
          "id",
          "caseKey",
          "title",
          "jurisdiction",
          "sourceType",
          "sourceUrl",
          "changeType",
          "caseType",
          "adminStatus",
          "regulationStatus",
          "verdictStatus",
          "regulatoryValidated",
          "geometryValidated",
          "isRead",
          "firstSeenAt",
          "updatedAt",
          "currentRevisionId",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          caseKey: {
            type: "string",
            description:
              "`${sourceType}:${sourceRef}` — the source's own identity for the regulation.",
          },
          title: { type: "string" },
          authority: { type: "string", nullable: true },
          regulationNumber: { type: "string", nullable: true },
          jurisdiction: { type: "string", description: "FO | NO | IS" },
          sourceType: { type: "string" },
          sourceUrl: { type: "string" },
          category: { type: "string", nullable: true },
          summary: { type: "string", nullable: true },
          changeType: {
            type: "string",
            enum: ["new", "amendment", "replacement", "reopening", "expiry"],
          },
          caseType: {
            type: "string",
            enum: ["ingested", "mismatch", "customer_report", "expiry"],
          },
          adminStatus: {
            type: "string",
            enum: [
              "unread",
              "under_review",
              "awaiting_information",
              "awaiting_regulatory_validation",
              "awaiting_geometry_validation",
              "approved",
              "published",
              "rejected",
              "duplicate",
              "expired",
            ],
          },
          regulationStatus: {
            type: "string",
            enum: ["draft", "validated", "published", "replaced", "expired"],
          },
          sourceComparison: { type: "string", nullable: true },
          verdictStatus: {
            type: "string",
            enum: ["pending", "ok", "failed"],
          },
          regulatoryValidated: { type: "boolean" },
          geometryValidated: { type: "boolean" },
          urgency: { type: "string", nullable: true },
          assignee: { type: "string", nullable: true },
          isRead: { type: "boolean" },
          snoozeUntil: { type: "string", format: "date-time", nullable: true },
          effectiveFrom: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          effectiveTo: { type: "string", format: "date-time", nullable: true },
          expiresAt: { type: "string", format: "date-time", nullable: true },
          firstSeenAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          currentRevisionId: { type: "string", format: "uuid" },
        },
      },
      RegulationQueueListResponse: {
        type: "object",
        required: ["cases", "returned", "total", "limit", "offset"],
        properties: {
          cases: {
            type: "array",
            items: { $ref: "#/components/schemas/RegulationQueueCase" },
          },
          returned: { type: "integer" },
          total: {
            type: "integer",
            description: "Cases matching the filters across all pages.",
          },
          limit: { type: "integer" },
          offset: { type: "integer" },
        },
      },
      PublishedRegulation: {
        type: "object",
        description:
          "A regulation as the user-facing 1st mate sees it: the fields and areas of the revision an admin approved (pinned), never the in-progress draft. Timestamps are ISO 8601.",
        required: [
          "id",
          "caseKey",
          "jurisdiction",
          "sourceType",
          "sourceUrl",
          "title",
          "publishedRevisionId",
          "metadataOnly",
          "inForce",
          "geometries",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          caseKey: { type: "string" },
          jurisdiction: { type: "string" },
          sourceType: { type: "string" },
          sourceUrl: { type: "string" },
          title: { type: "string" },
          displayName: {
            type: "string",
            nullable: true,
            description:
              "The short name an admin gave this regulation, from the PINNED revision — an addition to `title`, never a replacement. Null when none was set. Show it as the heading with a mark that it was shortened, and keep `title` and `regulationNumber` as the legal reference.",
          },
          group: {
            type: "object",
            description:
              "The navigation group this regulation is listed under, resolved from the PINNED revision. Always present: when the admin group it names no longer exists or has been retired, the country's DEFAULT group for its source type is returned instead (`isDefault: true`, id `default:<jurisdiction>:<sourceType>`), which is what makes an ungrouped estate read exactly like the source-based rows. A group is only ever reachable through a member, so an empty group never appears.",
            required: ["id", "name", "sortOrder", "isDefault"],
            properties: {
              id: {
                type: "string",
                description:
                  "An admin group's uuid, or `default:<jurisdiction>:<sourceType>`.",
              },
              name: { type: "string" },
              sortOrder: {
                type: "integer",
                description:
                  "Ascending. Admin groups come first; default groups sort after all of them.",
              },
              isDefault: { type: "boolean" },
            },
          },
          authority: { type: "string", nullable: true },
          regulationNumber: { type: "string", nullable: true },
          category: { type: "string", nullable: true },
          summary: { type: "string", nullable: true },
          applicability: {
            allOf: [{ $ref: "#/components/schemas/RegulationApplicability" }],
            nullable: true,
          },
          seasonalRecurrence: { type: "string", nullable: true },
          interpretationNotes: { type: "string", nullable: true },
          effectiveFrom: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          effectiveTo: { type: "string", format: "date-time", nullable: true },
          expiresAt: { type: "string", format: "date-time", nullable: true },
          sourcePublishedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
            description: "The SOURCE's own publication date, when it gave one.",
          },
          publishedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
            description: "When an admin approved & published it to users.",
          },
          publishedRevisionId: { type: "string", format: "uuid" },
          metadataOnly: {
            type: "boolean",
            description:
              "Approved on legal validation alone — no geometry exists BY DESIGN; an empty `geometries` here is not a parse failure.",
          },
          inForce: {
            type: "string",
            enum: ["current", "upcoming", "expired"],
            description: "Computed from the validity window at read time.",
          },
          geometries: {
            type: "array",
            items: {
              type: "object",
              required: ["id", "position", "kind", "points", "geometrySource"],
              properties: {
                id: { type: "string", format: "uuid" },
                position: { type: "integer" },
                name: { type: "string", nullable: true },
                section: { type: "string", nullable: true },
                kind: { type: "string" },
                season: { type: "string", nullable: true },
                points: {
                  type: "array",
                  description:
                    "The vertex SET as parsed, in source order — never a derived polygon.",
                  items: {
                    type: "object",
                    required: ["lat", "lon"],
                    properties: {
                      lat: { type: "number" },
                      lon: { type: "number" },
                    },
                  },
                },
                geometrySource: {
                  type: "string",
                  enum: ["enumerated", "preparsed", "described"],
                },
                coordinateSystem: { type: "string" },
                precision: { type: "string", nullable: true },
              },
            },
          },
        },
      },
      PublishedRegulationListResponse: {
        type: "object",
        required: ["regulations", "returned", "total", "limit", "offset"],
        properties: {
          regulations: {
            type: "array",
            items: { $ref: "#/components/schemas/PublishedRegulation" },
          },
          returned: { type: "integer" },
          total: {
            type: "integer",
            description: "Regulations matching the filters across all pages.",
          },
          limit: { type: "integer" },
          offset: { type: "integer" },
        },
      },
      RegulationQueueCounts: {
        type: "object",
        required: ["unread", "snoozed", "byAdminStatus"],
        properties: {
          unread: {
            type: "integer",
            description: "Unread cases, snoozed ones excluded.",
          },
          snoozed: { type: "integer" },
          byAdminStatus: {
            type: "object",
            additionalProperties: { type: "integer" },
          },
        },
      },
      RegulationCaseGeometry: {
        type: "object",
        description:
          "One addressable area of a revision. `points` is the vertex SET in source order — never a derived polygon; a `described` geometrySource is flagged, never computed.",
        required: [
          "id",
          "revisionId",
          "position",
          "kind",
          "points",
          "geometrySource",
          "coordinateSystem",
          "geometryValidated",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          revisionId: { type: "string", format: "uuid" },
          position: { type: "integer" },
          name: { type: "string", nullable: true },
          section: { type: "string", nullable: true },
          kind: { type: "string", enum: ["closure", "exemption", "other"] },
          season: { type: "string", nullable: true },
          verticesQuoted: {
            type: "array",
            items: { type: "string" },
            nullable: true,
            description: "The coordinates verbatim as the source printed them.",
          },
          points: {
            type: "array",
            items: {
              type: "object",
              required: ["lat", "lon"],
              properties: {
                lat: { type: "number" },
                lon: { type: "number" },
              },
            },
          },
          geometrySource: {
            type: "string",
            enum: ["enumerated", "preparsed", "described"],
          },
          coordinateSystem: { type: "string" },
          precision: { type: "string", nullable: true },
          geometryValidated: { type: "boolean" },
        },
      },
      RegulationCaseRevision: {
        type: "object",
        description:
          "One revision of a case, with its verdict and source snapshot. The current revision is the case's currentRevisionId, not max(position).",
        required: [
          "id",
          "caseId",
          "position",
          "changeType",
          "author",
          "snapshotUrl",
          "parseStatus",
          "verdictStatus",
          "sourceEventSignature",
          "createdAt",
          "isCurrent",
          "geometries",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          caseId: { type: "string", format: "uuid" },
          position: { type: "integer" },
          contentHash: { type: "string", nullable: true },
          changeType: { type: "string" },
          author: {
            type: "string",
            description:
              "`collector:<job id>` today; `agent` and `admin:<user>` arrive with stage ② writes.",
          },
          snapshotText: { type: "string", nullable: true },
          snapshotUrl: { type: "string" },
          snapshotFetchedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          snapshotFragmentId: { type: "string", nullable: true },
          parserVersion: { type: "string", nullable: true },
          parseStatus: { type: "string" },
          parseError: { type: "string", nullable: true },
          verdictStatus: {
            type: "string",
            enum: ["pending", "ok", "failed"],
          },
          verdict: { type: "object", nullable: true },
          verdictError: { type: "string", nullable: true },
          verdictModel: { type: "string", nullable: true },
          verdictConfidence: { type: "number", nullable: true },
          verdictRecordedAt: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          sourceEventSignature: { type: "string" },
          baseRevisionId: {
            type: "string",
            format: "uuid",
            nullable: true,
            description:
              "The revision this redraft was made against; null on collector revisions.",
          },
          changes: {
            type: "array",
            nullable: true,
            description:
              "Per-change justifications (§12); null on collector revisions.",
            items: {
              type: "object",
              properties: {
                field: { type: "string" },
                justification: { type: "string" },
              },
            },
          },
          fields: {
            allOf: [{ $ref: "#/components/schemas/RegulationRevisionFields" }],
            nullable: true,
            description:
              "Full editable-field snapshot; null on pre-B3 collector revisions.",
          },
          createdAt: { type: "string", format: "date-time" },
          isCurrent: { type: "boolean" },
          geometries: {
            type: "array",
            items: { $ref: "#/components/schemas/RegulationCaseGeometry" },
          },
        },
      },
      RegulationAdminAction: {
        description:
          "One §12 inbox action, discriminated on `kind`. Nullable fields clear: `assignee: null` unassigns, `urgency: null` returns to routine, `until: null` wakes a snoozed case.",
        oneOf: [
          {
            type: "object",
            required: ["kind", "read"],
            properties: {
              kind: { type: "string", enum: ["mark_read"] },
              read: { type: "boolean" },
            },
          },
          {
            type: "object",
            required: ["kind", "assignee"],
            properties: {
              kind: { type: "string", enum: ["assign"] },
              assignee: { type: "string", nullable: true },
            },
          },
          {
            type: "object",
            required: ["kind", "urgency"],
            properties: {
              kind: { type: "string", enum: ["set_urgency"] },
              urgency: {
                type: "string",
                enum: ["critical", "high", "medium", "low"],
                nullable: true,
              },
            },
          },
          {
            type: "object",
            required: ["kind", "until"],
            properties: {
              kind: { type: "string", enum: ["snooze"] },
              until: { type: "string", format: "date-time", nullable: true },
            },
          },
          {
            type: "object",
            required: ["kind", "note"],
            properties: {
              kind: { type: "string", enum: ["request_information"] },
              note: { type: "string", maxLength: 2000 },
            },
          },
          {
            type: "object",
            required: ["kind", "reason"],
            properties: {
              kind: { type: "string", enum: ["reject"] },
              reason: { type: "string", maxLength: 2000 },
            },
          },
          {
            type: "object",
            required: ["kind", "duplicateOfCaseId"],
            properties: {
              kind: { type: "string", enum: ["mark_duplicate"] },
              duplicateOfCaseId: { type: "string", format: "uuid" },
            },
          },
        ],
      },
      RegulationActionAccepted: {
        type: "object",
        required: ["actionId", "eventId", "recordedAt"],
        properties: {
          actionId: { type: "string", format: "uuid" },
          eventId: { type: "string" },
          recordedAt: { type: "string", format: "date-time" },
        },
      },
      RegulationCaseAction: {
        type: "object",
        description:
          "One audit-trail row: the projection of a recorded admin action.",
        required: ["id", "caseId", "kind", "action", "actor", "recordedAt"],
        properties: {
          id: { type: "string", format: "uuid" },
          caseId: { type: "string", format: "uuid" },
          kind: { type: "string" },
          action: { $ref: "#/components/schemas/RegulationAdminAction" },
          actor: { type: "string", description: "`admin:<username>`" },
          recordedAt: { type: "string", format: "date-time" },
        },
      },
      RegulationCaseNote: {
        type: "object",
        description:
          "One private admin working note. Never leaves the admin surface.",
        required: [
          "noteId",
          "caseId",
          "caseKey",
          "text",
          "actor",
          "recordedAt",
        ],
        properties: {
          noteId: { type: "string", format: "uuid" },
          caseId: { type: "string", format: "uuid" },
          caseKey: { type: "string" },
          text: { type: "string" },
          actor: { type: "string", description: "`admin:<username>`" },
          recordedAt: { type: "string", format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      RegulationApplicability: {
        type: "object",
        description:
          "Who a regulation applies to (§4), as queryable structure rather than prose. Three states are distinct and all meaningful: the whole block `null` = nobody has extracted it yet; the block present with a dimension key absent = the source states no restriction on that dimension; a dimension key present = the source states that restriction. Values are quoted from the source in ITS OWN language, never translated or broadened.",
        properties: {
          species: { type: "array", items: { type: "string" } },
          gear: { type: "array", items: { type: "string" } },
          vesselType: { type: "array", items: { type: "string" } },
          vesselLength: {
            type: "object",
            description: 'Bounds as printed, e.g. `{ max: "15 m" }`.',
            properties: {
              min: { type: "string" },
              max: { type: "string" },
            },
          },
          vesselPower: {
            type: "object",
            description: 'Bounds as printed, e.g. `{ max: "120 BT" }`.',
            properties: {
              min: { type: "string" },
              max: { type: "string" },
            },
          },
          vesselFlag: { type: "array", items: { type: "string" } },
          fishery: { type: "array", items: { type: "string" } },
          permits: { type: "array", items: { type: "string" } },
          exemptions: { type: "array", items: { type: "string" } },
          activity: {
            type: "string",
            enum: ["prohibited", "allowed"],
            description:
              "Whether the listed activity is prohibited or allowed inside the areas — some areas are seasonal PERMISSIONS, not closures.",
          },
          evidence: {
            type: "object",
            description:
              "One VERBATIM source quote per stated dimension, keyed by dimension name. The extraction job refuses an answer whose quote is not an exact substring of the source text, so a value the admin sees always has the sentence it came from next to it.",
            properties: {
              species: { type: "string" },
              gear: { type: "string" },
              vesselType: { type: "string" },
              vesselLength: { type: "string" },
              vesselPower: { type: "string" },
              vesselFlag: { type: "string" },
              fishery: { type: "string" },
              permits: { type: "string" },
              exemptions: { type: "string" },
              activity: { type: "string" },
            },
          },
          notes: {
            type: "string",
            description:
              "A message to the ADMIN reviewing the proposal, not part of the rule — what the source left unsaid, which article to consult. A source stating no applicability at all yields `{ notes }` and nothing else.",
          },
        },
      },
      RegulationRevisionFields: {
        type: "object",
        description:
          "The complete editable interpretation of a case. A revision carries the full resulting snapshot, not a delta — undo is then a pure pointer move.",
        required: ["title"],
        properties: {
          title: { type: "string" },
          displayName: {
            type: "string",
            nullable: true,
            maxLength: 120,
            description:
              "A short admin-set name for a statute whose official title is unreadably long. Additive: `title` stays the official title. Omitted or null means none; changing it needs a `displayName` justification like any other field.",
          },
          groupId: {
            type: "string",
            format: "uuid",
            nullable: true,
            description:
              "The admin-defined group this regulation is navigated under; null means its country's default group. Membership is what users see, so it travels the propose \u2192 approve path like any other field and needs a `groupId` justification. The group must exist, belong to this case's jurisdiction and not be retired, or the proposal is refused with `group_not_found` / `group_not_of_jurisdiction` / `group_retired`.",
          },
          authority: { type: "string", nullable: true },
          regulationNumber: { type: "string", nullable: true },
          category: { type: "string", nullable: true },
          summary: { type: "string", nullable: true },
          effectiveFrom: {
            type: "string",
            format: "date-time",
            nullable: true,
          },
          effectiveTo: { type: "string", format: "date-time", nullable: true },
          expiresAt: { type: "string", format: "date-time", nullable: true },
          seasonalRecurrence: { type: "string", nullable: true },
          interpretationNotes: { type: "string", nullable: true },
          applicability: {
            allOf: [{ $ref: "#/components/schemas/RegulationApplicability" }],
            nullable: true,
          },
        },
      },
      RegulationRevisionProposal: {
        type: "object",
        required: ["baseRevisionId", "fields"],
        properties: {
          baseRevisionId: {
            type: "string",
            format: "uuid",
            description: "The revision the edit was made against.",
          },
          fields: { $ref: "#/components/schemas/RegulationRevisionFields" },
          geometries: {
            type: "array",
            nullable: true,
            description:
              "Full replacement area set; null/omitted keeps the base revision's areas.",
            items: { type: "object" },
          },
          justifications: {
            type: "object",
            additionalProperties: { type: "string" },
            description:
              "field → why it changed. Required for exactly the fields that differ (use key `geometries` for the area set).",
          },
        },
      },
      RegulationValidationRequest: {
        type: "object",
        required: ["revisionId", "scope", "validated"],
        properties: {
          revisionId: { type: "string", format: "uuid" },
          scope: { type: "string", enum: ["legal", "geometry"] },
          geometryId: {
            type: "string",
            format: "uuid",
            nullable: true,
            description: "Required exactly when scope is `geometry`.",
          },
          validated: { type: "boolean" },
          note: { type: "string", nullable: true },
        },
      },
      RegulationApprovalRequest: {
        type: "object",
        required: ["revisionId"],
        properties: {
          revisionId: { type: "string", format: "uuid" },
          metadataOnly: {
            type: "boolean",
            default: false,
            description:
              "Approve on legal validation alone — §12's publish-metadata-only path for cases whose geometry cannot be verified.",
          },
          note: { type: "string", nullable: true },
        },
      },
      RegulationStaleRevisionError: {
        type: "object",
        required: ["error", "currentRevisionId", "revisionsSince"],
        properties: {
          error: { type: "string", enum: ["stale_revision"] },
          currentRevisionId: { type: "string", format: "uuid" },
          namedRevisionId: { type: "string", format: "uuid" },
          revisionsSince: {
            type: "array",
            description:
              "The revisions that superseded the named one — who moved the draft and why.",
            items: {
              type: "object",
              properties: {
                id: { type: "string", format: "uuid" },
                position: { type: "integer" },
                author: { type: "string" },
                changes: {
                  type: "array",
                  items: { type: "object" },
                  nullable: true,
                },
                createdAt: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
      RegulationCaseValidation: {
        type: "object",
        required: [
          "id",
          "caseId",
          "revisionId",
          "scope",
          "validated",
          "actor",
          "recordedAt",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          caseId: { type: "string", format: "uuid" },
          revisionId: { type: "string", format: "uuid" },
          scope: { type: "string", enum: ["legal", "geometry"] },
          geometryId: { type: "string", format: "uuid", nullable: true },
          validated: { type: "boolean" },
          note: { type: "string", nullable: true },
          actor: { type: "string" },
          recordedAt: { type: "string", format: "date-time" },
        },
      },
      RegulationCaseApproval: {
        type: "object",
        description:
          "Approvals including refused ones — the losers of the edit-after-review race stay on the audit trail with `applied: false` and the reason.",
        required: [
          "id",
          "caseId",
          "revisionId",
          "metadataOnly",
          "actor",
          "recordedAt",
          "applied",
        ],
        properties: {
          id: { type: "string", format: "uuid" },
          caseId: { type: "string", format: "uuid" },
          revisionId: { type: "string", format: "uuid" },
          metadataOnly: { type: "boolean" },
          note: { type: "string", nullable: true },
          actor: { type: "string" },
          recordedAt: { type: "string", format: "date-time" },
          applied: { type: "boolean" },
          refusalReason: { type: "string", nullable: true },
        },
      },
      RegulationCaseDetail: {
        type: "object",
        required: [
          "case",
          "revisions",
          "sources",
          "links",
          "actions",
          "validations",
          "approvals",
          "notes",
        ],
        properties: {
          case: {
            allOf: [
              { $ref: "#/components/schemas/RegulationQueueCase" },
              {
                type: "object",
                description:
                  "The detail read returns the full record — the list shape plus the §4 blocks the inbox table has no column for.",
                properties: {
                  sourceRef: { type: "string" },
                  applicability: {
                    allOf: [
                      { $ref: "#/components/schemas/RegulationApplicability" },
                    ],
                    nullable: true,
                    description:
                      "Queryable §4 Applicability structure (species, gear, vessel classes, …), with a verbatim source quote per stated dimension.",
                  },
                  sourceStatus: { type: "string" },
                  publishedAt: {
                    type: "string",
                    format: "date-time",
                    nullable: true,
                  },
                  seasonalRecurrence: { type: "string", nullable: true },
                  evidence: { type: "object", nullable: true },
                  detectedBy: { type: "string" },
                  lastCheckedAt: { type: "string", format: "date-time" },
                  lastVerifiedAt: {
                    type: "string",
                    format: "date-time",
                    nullable: true,
                  },
                  interpretationNotes: { type: "string", nullable: true },
                  duplicateOfCaseId: {
                    type: "string",
                    format: "uuid",
                    nullable: true,
                  },
                  contentHash: { type: "string", nullable: true },
                  createdAt: { type: "string", format: "date-time" },
                },
              },
            ],
          },
          revisions: {
            type: "array",
            items: { $ref: "#/components/schemas/RegulationCaseRevision" },
          },
          sources: {
            type: "array",
            items: {
              type: "object",
              required: [
                "caseId",
                "sourceType",
                "sourceRef",
                "isPrimary",
                "firstSeenAt",
                "lastCheckedAt",
              ],
              properties: {
                caseId: { type: "string", format: "uuid" },
                sourceType: { type: "string" },
                sourceRef: { type: "string" },
                url: { type: "string", nullable: true },
                isPrimary: { type: "boolean" },
                comparison: { type: "string", nullable: true },
                firstSeenAt: { type: "string", format: "date-time" },
                lastCheckedAt: { type: "string", format: "date-time" },
              },
            },
          },
          actions: {
            type: "array",
            description: "The admin-action audit trail, oldest first.",
            items: { $ref: "#/components/schemas/RegulationCaseAction" },
          },
          validations: {
            type: "array",
            description: "Every validation decision ever taken, oldest first.",
            items: { $ref: "#/components/schemas/RegulationCaseValidation" },
          },
          approvals: {
            type: "array",
            items: { $ref: "#/components/schemas/RegulationCaseApproval" },
          },
          notes: {
            type: "array",
            description:
              "Private admin working notes, NEWEST first — the only list here that is not oldest-first. Admin-only: they are absent from every published surface.",
            items: { $ref: "#/components/schemas/RegulationCaseNote" },
          },
          links: {
            type: "array",
            items: {
              type: "object",
              required: ["caseId", "kind", "targetCaseKey", "createdAt"],
              properties: {
                caseId: { type: "string", format: "uuid" },
                kind: { type: "string", enum: ["replaces", "repeals"] },
                targetCaseKey: { type: "string" },
                targetCaseId: {
                  type: "string",
                  format: "uuid",
                  nullable: true,
                },
                createdAt: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
      AisTrackPoint: {
        type: "object",
        required: ["t", "lat", "lon", "speed", "heading", "course", "status"],
        properties: {
          t: {
            type: "string",
            format: "date-time",
            description: "AIS event time (UTC).",
          },
          lat: { type: "number" },
          lon: { type: "number" },
          speed: {
            type: "number",
            nullable: true,
            description: "Speed over ground (knots).",
          },
          heading: { type: "number", nullable: true },
          course: { type: "number", nullable: true },
          status: { type: "string", nullable: true },
        },
      },
      AisVesselTrack: {
        type: "object",
        required: ["vesselId", "pointCount", "last", "points"],
        properties: {
          vesselId: { type: "integer" },
          pointCount: { type: "integer" },
          last: {
            description: "Most recent fix in the window (null if none).",
            nullable: true,
            allOf: [{ $ref: "#/components/schemas/AisTrackPoint" }],
          },
          points: {
            type: "array",
            description: "Downsampled fixes, ascending by time.",
            items: { $ref: "#/components/schemas/AisTrackPoint" },
          },
        },
      },
      AisTracksResponse: {
        type: "object",
        required: ["from", "to", "vessels"],
        properties: {
          from: { type: "string", format: "date-time" },
          to: { type: "string", format: "date-time" },
          vessels: {
            type: "array",
            description: "One entry per requested vessel (order preserved).",
            items: { $ref: "#/components/schemas/AisVesselTrack" },
          },
        },
      },
      AisTrackWindowRequest: {
        type: "object",
        required: ["vesselId", "from", "to"],
        properties: {
          vesselId: {
            type: "integer",
            minimum: 0,
            description:
              "Vessel id (location.vessel_id). An id with no fixes — including an unknown one — is answered with an empty window rather than an error.",
          },
          from: {
            type: "string",
            format: "date-time",
            description: "Inclusive lower bound (ISO-8601).",
          },
          to: {
            type: "string",
            format: "date-time",
            description:
              "Inclusive upper bound (ISO-8601). Must not be before `from`; `from === to` is allowed, because the map really does carry zero-length tows.",
          },
        },
      },
      AisTrackWindowsRequest: {
        type: "object",
        required: ["windows"],
        properties: {
          windows: {
            type: "array",
            minItems: 1,
            maxItems: 500,
            description:
              "The (vessel, time-range) pairs to answer, 1…500 (AIS_TRACK_WINDOWS_MAX, both bounds inclusive). Order is the response order, and the same vessel may appear more than once.",
            items: { $ref: "#/components/schemas/AisTrackWindowRequest" },
          },
          maxPointsPerWindow: {
            type: "integer",
            minimum: 1,
            maximum: 50000,
            default: 4000,
            description:
              "Points returned per window. This is a DOWNSAMPLE, not a truncation: the window is cut into `ceil(windowSeconds / maxPointsPerWindow)`-second buckets and the latest fix in each is kept, so a long window comes back thinned but whole — the tail of a tow is never cut off. Out-of-range values are clamped to [1, 50000].",
          },
          minKnots: {
            type: "number",
            minimum: 0,
            description:
              "Optional speed-band lower bound (knots). Must be finite with 0 <= minKnots <= maxKnots. Fixes with no speed are dropped when either bound is given.",
          },
          maxKnots: {
            type: "number",
            minimum: 0,
            description:
              "Optional speed-band upper bound (knots). Must be finite with 0 <= minKnots <= maxKnots.",
          },
        },
      },
      AisTrackWindow: {
        type: "object",
        required: ["vesselId", "from", "to", "pointCount", "points"],
        properties: {
          vesselId: { type: "integer" },
          from: {
            type: "string",
            format: "date-time",
            description: "Echo of the requested inclusive lower bound.",
          },
          to: {
            type: "string",
            format: "date-time",
            description: "Echo of the requested inclusive upper bound.",
          },
          pointCount: {
            type: "integer",
            description: "Number of fixes in `points`; 0 for an empty window.",
          },
          points: {
            type: "array",
            description:
              "Downsampled fixes, ascending by time. Every fix falls inside this window (inclusive at both ends).",
            items: { $ref: "#/components/schemas/AisTrackPoint" },
          },
        },
      },
      AisTrackWindowsResponse: {
        type: "object",
        required: ["windows"],
        properties: {
          windows: {
            type: "array",
            description:
              "One entry per requested window, in request order — including windows with no fixes, which come back with `pointCount: 0`.",
            items: { $ref: "#/components/schemas/AisTrackWindow" },
          },
        },
      },
    },
  },
} as const;
