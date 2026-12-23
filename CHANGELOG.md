# Changelog

## [2.19.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.19.0...v2.19.1) (2026-12-23)


### Bug Fixes

* **activity:** give Fishing effort queries 60 s instead of 30 s ([8b115af](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8b115af6a70c5876524aa4cd6f788523937a9805))
* **activity:** give Fishing effort queries 60 s instead of 30 s ([9351664](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9351664b19ede3c3046f642ef95fb88f8c518c45))

## [2.19.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.18.0...v2.19.0) (2026-12-22)


### Features

* **activity:** tracks for any window, in FishFacts' track-file shape ([#218](https://github.com/flowcore-io/fishfacts-ai-backend/issues/218)) ([496f3a7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/496f3a70a0f04523b3e58daaac902cec0099028b))

## [2.18.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.17.0...v2.18.0) (2026-12-09)


### Features

* **activity:** accept an optional minimum fishing run per request ([#216](https://github.com/flowcore-io/fishfacts-ai-backend/issues/216)) ([963e153](https://github.com/flowcore-io/fishfacts-ai-backend/commit/963e153a9749a44c551b64df1502e9465db347a3))

## [2.17.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.16.2...v2.17.0) (2026-11-10)


### Features

* **ais:** fishing activity history endpoints for past seasons ([8427c4d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8427c4de3fc1daca73081784794aec8f73e17f4d))
* **ais:** fishing activity history endpoints for past seasons ([e183a49](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e183a490284d234efaf80677aa76561fbebfea3a))


### Bug Fixes

* **ais:** overlapping hover windows are a 400 ([3c8eef5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/3c8eef568284d3927c1e7ca3963938c693f13e8e))
* **ais:** pick regional candidates by the returned cells, not the bbox ([36b2fe7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/36b2fe75164dd2949c5b33af7fa66e5021376a60))
* **ais:** the activity bbox and the antimeridian no longer change minutes ([ed748f7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ed748f73f50f1c696e0a711cd5e499ca0baf36b9))

## [2.16.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.16.1...v2.16.2) (2026-10-15)


### Bug Fixes

* **pathways:** expire local processed markers so the pump pod stops leaking memory ([8e5b57d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8e5b57d8419fab01c033a68314ffbc89cda5fcb5))
* **pathways:** expire local processed markers so the pump pod stops leaking memory ([da2d4ad](https://github.com/flowcore-io/fishfacts-ai-backend/commit/da2d4ad79c6862994bd5568884e411acab9877d7))

## [2.16.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.16.0...v2.16.1) (2026-10-06)


### Bug Fixes

* **regulations:** publish immutable Norwegian authority vectors ([#209](https://github.com/flowcore-io/fishfacts-ai-backend/issues/209)) ([f94eb18](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f94eb18db724184441f982c8151b9e580dcb1194))

## [2.16.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.15.0...v2.16.0) (2026-10-06)


### Features

* **regulations:** add lossless immutable revision snapshot transport ([e65bff4](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e65bff42144fdb5a607ef77ca6b43cfdb0233ae7))
* **regulations:** add lossless immutable revision snapshot transport ([4c4af73](https://github.com/flowcore-io/fishfacts-ai-backend/commit/4c4af73935a550edb99be556ff92707f11911997))
* **regulations:** pin immutable reviewed revision shapes ([e437495](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e437495a28e8c33506ec03f09ccc745a9ab073b6))
* **regulations:** pin immutable reviewed revision shapes ([15b229f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/15b229f3b22f92a73fa895e37bd9f17b8fce9ce3))
* **regulations:** reconstruct bounded coastal shapes through durable review requests ([5e722a0](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5e722a0758c068cc51340bede9103e83d27eef39))
* **regulations:** reconstruct bounded coastal shapes through durable review requests ([206eed9](https://github.com/flowcore-io/fishfacts-ai-backend/commit/206eed9fb5339892b6785031ba62bf58926f798e))
* **regulations:** serialize replayable case command delivery ([84b556c](https://github.com/flowcore-io/fishfacts-ai-backend/commit/84b556c6f2138677793ba265a665f54f4fa694ac))
* **regulations:** serialize replayable case command delivery ([21b68c2](https://github.com/flowcore-io/fishfacts-ai-backend/commit/21b68c2ff42765b608cdac31eb49a39e19c70379))


### Bug Fixes

* **regulations:** durably quarantine conflicting immutable parts ([0d21a2a](https://github.com/flowcore-io/fishfacts-ai-backend/commit/0d21a2aa8cb569c11cfbd5250684ec0072ddeafa))
* **regulations:** fence unreconciled delivery prefixes ([913eab1](https://github.com/flowcore-io/fishfacts-ai-backend/commit/913eab17be38a93f0341d8f83a30c7bd602a6006))
* **regulations:** preserve causal identities and gate published tile bypasses ([5137802](https://github.com/flowcore-io/fishfacts-ai-backend/commit/51378020faf04c9816f8e3da75fea27cb3c0aa27))
* **regulations:** preserve durable command identity and drain replay backlogs ([026df75](https://github.com/flowcore-io/fishfacts-ai-backend/commit/026df75091a05794a1013cc29a200d1b04dc87db))
* **regulations:** preserve reconstruction UUID identity across request status and retries ([e693ab6](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e693ab6a5540036e91c7619d52de203107f1353f))
* **regulations:** prevent predecessor starvation during snapshot replay ([09cb83d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/09cb83d4492354d0551f1be5ed86b44efa425f0b))
* **regulations:** quarantine immutable command header conflicts ([443e2f5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/443e2f580c54c9d6cf6d7b00e99e68a027b9cb38))
* **regulations:** recover ancestor dependencies and canonical run identity ([d19197d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d19197d4cbde4085d0b1dd8db326a7de312d1a6a))
* **regulations:** resolve reconstruction retries after replay catchup ([31ae51d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/31ae51d80cbb84c94a7c058c2edced64a7139301))
* **regulations:** serialize resumed snapshot work per case ([f007704](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f007704433f803c0a160e2be27ae45aa2851f1bc))
* **tests:** use configurable snapshot assembly database in CI ([6b716d7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/6b716d7236ec4874fd2e23e80f383cd2553d77a3))

## [2.15.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.14.0...v2.15.0) (2026-09-30)


### Features

* **regulations:** store the authority's drawn shape for each Norwegian closure ([#202](https://github.com/flowcore-io/fishfacts-ai-backend/issues/202)) ([15ce58b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/15ce58b31419421270ae3645887dc4892067d282))

## [2.14.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.13.2...v2.14.0) (2026-09-29)


### Features

* **closures:** read one area per Norwegian closure and cross-check it against Fiskeridirektoratet ([#201](https://github.com/flowcore-io/fishfacts-ai-backend/issues/201)) ([da36eab](https://github.com/flowcore-io/fishfacts-ai-backend/commit/da36eab3bfa01a09b19240b9bbb734642258125b))
* **regulations:** published corpus fragments carry the confirmed applicability ([#199](https://github.com/flowcore-io/fishfacts-ai-backend/issues/199)) ([711efa8](https://github.com/flowcore-io/fishfacts-ai-backend/commit/711efa80e38d7d86dcc571b3c4753fc9784f86e8))

## [2.13.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.13.1...v2.13.2) (2026-09-25)


### Bug Fixes

* **pathways:** create the shared pathway state at boot and never 502 a durable write whose wait failed ([#197](https://github.com/flowcore-io/fishfacts-ai-backend/issues/197)) ([cf7f53d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/cf7f53dcd2671355d1221f8d5d1cb52cce4e3daa))

## [2.13.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.13.0...v2.13.1) (2026-09-25)


### Bug Fixes

* **pathways:** share pathway state across replicas so awaited writes resolve on every pod ([#195](https://github.com/flowcore-io/fishfacts-ai-backend/issues/195)) ([00bc4d8](https://github.com/flowcore-io/fishfacts-ai-backend/commit/00bc4d8c0c2ac86f110f9fe5b0350253c848955f))

## [2.13.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.12.0...v2.13.0) (2026-09-22)


### Features

* **regulations:** corpus fragments carry admin display names and groups ([#193](https://github.com/flowcore-io/fishfacts-ai-backend/issues/193)) ([eb8025a](https://github.com/flowcore-io/fishfacts-ai-backend/commit/eb8025a49c4f860e7fbb9e7476f90a891e1af6ea))

## [2.12.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.11.0...v2.12.0) (2026-09-22)


### Features

* **regulations:** admin-defined regulation groups per country ([#192](https://github.com/flowcore-io/fishfacts-ai-backend/issues/192)) ([00fb683](https://github.com/flowcore-io/fishfacts-ai-backend/commit/00fb683e0173f827aa1ec1586e191f45572975a4))
* **regulations:** admin-set display name on a regulation revision ([#189](https://github.com/flowcore-io/fishfacts-ai-backend/issues/189)) ([15e367b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/15e367b14e181a17767c3644cbb3b10b949227c3))
* **regulations:** private admin notes on a regulation case ([#190](https://github.com/flowcore-io/fishfacts-ai-backend/issues/190)) ([782e07e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/782e07e29a83a6c7f035a8d657f5cc5c1d5cfb6d))

## [2.11.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.10.1...v2.11.0) (2026-09-17)


### Features

* **regulations:** applicability evidence, notes and the extraction reader ([#186](https://github.com/flowcore-io/fishfacts-ai-backend/issues/186)) ([85511cf](https://github.com/flowcore-io/fishfacts-ai-backend/commit/85511cf5aa7744bc3e7d04a86dea3dec6b01fc4d))
* **regulations:** applicability extraction job, backfill order and trigger route ([#187](https://github.com/flowcore-io/fishfacts-ai-backend/issues/187)) ([100742b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/100742b7af27c15474c8f0283e5ce50cf196f6e7))

## [2.10.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.10.0...v2.10.1) (2026-09-10)


### Bug Fixes

* **regulations:** honour the 202 contract when projection outruns the write wait ([#184](https://github.com/flowcore-io/fishfacts-ai-backend/issues/184)) ([f3ec259](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f3ec25965cc53de0195901cbb39c22e54b4e33ba))
* **regulations:** snapshot a snapshot-less revision at approval, closing the draft-scalar leak ([#183](https://github.com/flowcore-io/fishfacts-ai-backend/issues/183)) ([138b48e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/138b48eab4a5972fb7f765c78ef17d371f640fa0))

## [2.10.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.9.0...v2.10.0) (2026-09-10)


### Features

* **regulations:** sync the published corpus on approve/decline ([#181](https://github.com/flowcore-io/fishfacts-ai-backend/issues/181)) ([29854a1](https://github.com/flowcore-io/fishfacts-ai-backend/commit/29854a1ed4ec39183946fc7c15a39b80d4f0dcce))

## [2.9.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.8.0...v2.9.0) (2026-09-08)


### Features

* **regulations:** approval publishes — the pinned published lane (stage ③) ([#177](https://github.com/flowcore-io/fishfacts-ai-backend/issues/177)) ([d6a569f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d6a569f2347be13414ee721e2d06539f1648b4e3))
* **regulations:** published-corpus sync for the 1st mate's retrieval ([#179](https://github.com/flowcore-io/fishfacts-ai-backend/issues/179)) ([6e962cd](https://github.com/flowcore-io/fishfacts-ai-backend/commit/6e962cd18009681424be8837bc13a142a752fcce))


### Bug Fixes

* **regulations:** store case geometry as written, and let reparse read Vørn ([#176](https://github.com/flowcore-io/fishfacts-ai-backend/issues/176)) ([c85b3ab](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c85b3ab42ce4976f789f3c9e886582d337a03a3c))

## [2.8.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.7.0...v2.8.0) (2026-09-07)


### Features

* **regulations:** admin agent tool endpoints (stage ② B4) ([#173](https://github.com/flowcore-io/fishfacts-ai-backend/issues/173)) ([d63d146](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d63d146b2fc6424465117b5cee344d88c676ec6b))

## [2.7.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.6.1...v2.7.0) (2026-09-07)


### Features

* **regulations:** inbox action events for the approval queue (stage ② B2) ([#171](https://github.com/flowcore-io/fishfacts-ai-backend/issues/171)) ([424bc99](https://github.com/flowcore-io/fishfacts-ai-backend/commit/424bc991a53c9e483fd29bcda8201f5fee90dad1))
* **regulations:** read API for the admin approval queue ([#169](https://github.com/flowcore-io/fishfacts-ai-backend/issues/169)) ([4636422](https://github.com/flowcore-io/fishfacts-ai-backend/commit/46364227af6cab2456ea5b152633d6003bd761fb))
* **regulations:** revision, validation and approval events (stage ② B3) ([#172](https://github.com/flowcore-io/fishfacts-ai-backend/issues/172)) ([def4078](https://github.com/flowcore-io/fishfacts-ai-backend/commit/def4078092de8814b8dde2ce8bb56cc5b45191f1))


### Bug Fixes

* **sildelaget:** configurable journal user-agent + one cron run per replica ([#174](https://github.com/flowcore-io/fishfacts-ai-backend/issues/174)) ([01d7a5b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/01d7a5b1930cffe1daa9da26cb15aeec4ea8252e))

## [2.6.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.6.0...v2.6.1) (2026-09-04)


### Bug Fixes

* **regulations:** move the queue onto an unambiguous flow-type name ([#167](https://github.com/flowcore-io/fishfacts-ai-backend/issues/167)) ([aee0399](https://github.com/flowcore-io/fishfacts-ai-backend/commit/aee0399f24843cbe5fa01cb7ea5c1dc8f5fd8c48))

## [2.6.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.5.1...v2.6.0) (2026-09-03)


### Features

* **logasavn:** read statutes through the Usable Chat embed, not OpenRouter ([#161](https://github.com/flowcore-io/fishfacts-ai-backend/issues/161)) ([c519dbd](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c519dbdb735958efb5fa04ead0e6dccd5371afa1))
* **regulations:** project announcement events into the approval-queue case model ([#166](https://github.com/flowcore-io/fishfacts-ai-backend/issues/166)) ([71e1689](https://github.com/flowcore-io/fishfacts-ai-backend/commit/71e1689b9cadd60d007e479700382ebfa35e791d))
* **regulations:** record structured verdicts over case revisions ([#163](https://github.com/flowcore-io/fishfacts-ai-backend/issues/163)) ([7d9192a](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7d9192af1e95d2f352cc5b6afb0308344f5bac1d))
* **regulations:** sync parser output into the raw corpus collection ([#164](https://github.com/flowcore-io/fishfacts-ai-backend/issues/164)) ([331db26](https://github.com/flowcore-io/fishfacts-ai-backend/commit/331db26801aa0322066135446fd3c3a07143092d))

## [2.5.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.5.0...v2.5.1) (2026-09-03)


### Bug Fixes

* **vessels:** fold accents when matching a report's vessel name ([#159](https://github.com/flowcore-io/fishfacts-ai-backend/issues/159)) ([973a078](https://github.com/flowcore-io/fishfacts-ai-backend/commit/973a0780d3d62810db006d8172a04ac76b53f944))

## [2.5.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.4.0...v2.5.0) (2026-08-31)


### Features

* **tiles:** serve historic chart raster tiles from PMTiles archives ([5475107](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5475107dd64b1c83a2763fd3c29e76b1b960cb81))
* **tiles:** serve historic chart raster tiles from PMTiles archives ([16e0655](https://github.com/flowcore-io/fishfacts-ai-backend/commit/16e065597c093bd29e9762cbaa0634546f27bd6f))


### Bug Fixes

* **tiles:** validate tile coordinates and stop echoing upstream errors ([a66052f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a66052f21650c46f4543d05f88edd52800c6294b))

## [2.4.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.3.4...v2.4.0) (2026-08-26)


### Features

* **ais:** serve tracks for many independent windows in one query ([02c05fe](https://github.com/flowcore-io/fishfacts-ai-backend/commit/02c05fe3295903d2fbe7c09856cfc72fb71d565d))
* **ais:** serve tracks for many independent windows in one query ([5c5c209](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5c5c20984cefc291e31da67defdc0e3921a4bf7a))


### Bug Fixes

* **ais:** make the per-window downsample's cap actually hold ([f1f6fa5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f1f6fa578243348ea722d21c92d07f6468c90302))

## [2.3.4](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.3.3...v2.3.4) (2026-08-19)


### Bug Fixes

* let name and strong mark together settle what neither can alone ([ba13315](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ba133157620093b6c0e802e32b5bcba63852c894))
* let name and strong mark together settle what neither can alone ([651aada](https://github.com/flowcore-io/fishfacts-ai-backend/commit/651aada0f75bef08f8e24850ee8599f041b70701))
* the name's tail must be the hull's own mark, not another word ([db4d103](https://github.com/flowcore-io/fishfacts-ai-backend/commit/db4d103cbf501e03516e1d93e2c803a124ea07ae))

## [2.3.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.3.2...v2.3.3) (2026-08-19)


### Bug Fixes

* recognise a vessel FishFacts no longer lists as active ([a5b6899](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a5b68994a82e5e6d24a9186892472d2a4c7efb1b))
* recognise a vessel FishFacts no longer lists as active ([9702ede](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9702ede0bc30febc6aff412730a31939abcf5d06))

## [2.3.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.3.1...v2.3.2) (2026-08-19)


### Bug Fixes

* match Sildelaget vessels the registry names with their own mark ([f1d0f8b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f1d0f8b53455c6267f8a2418120d3101c2ffec5a))
* match Sildelaget vessels the registry names with their own mark ([ec21907](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ec21907f59d57d50605a9d32fd817dd11d78a522))

## [2.3.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.3.0...v2.3.1) (2026-08-18)


### Bug Fixes

* **sildelaget:** serve a 500-row page of /api/catch/full ([4aa151f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/4aa151fac597d0893f1cd775aeb62aa883683115))
* **sildelaget:** serve a 500-row page of /api/catch/full ([5a8d083](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5a8d083d6615f18acdbd6a507115d0c1675caa7a))

## [2.3.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.2.0...v2.3.0) (2026-08-17)


### Features

* **sildelaget:** derive AIS catch positions server-side for /api/catch ([d2dfd6e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d2dfd6e1f36ea229e9d81fd66f5197559f658ae7))
* **sildelaget:** derive catch positions from AIS server-side ([4b3f2c8](https://github.com/flowcore-io/fishfacts-ai-backend/commit/4b3f2c8a348a5e47fab44333f9301e46e64efb3b))
* **sildelaget:** resolve vessels from the AIS replica instead of the FishFacts API ([bdc8ff8](https://github.com/flowcore-io/fishfacts-ai-backend/commit/bdc8ff81bebb6f5b8a057cc96c018d5c583fb259))
* **sildelaget:** speed is the whole rule, and the band is code not config ([5ad61c0](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5ad61c01c669aa0849bea8e82c4a5850f0710870))


### Bug Fixes

* **sildelaget:** read the real vessel registry, and stop persisting outages as answers ([7cd6c12](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7cd6c12ddbb43a56a112deeccac46f24d8a26932))

## [2.2.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.1.0...v2.2.0) (2026-08-05)


### Features

* **jmelding:** give drawn regulations a summary, a link, and an honest category ([c563718](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c5637184f091ae382ddb6c0958aa942123d0c8b8))
* **jmelding:** give drawn regulations a summary, a link, and an honest category ([509b290](https://github.com/flowcore-io/fishfacts-ai-backend/commit/509b290c679a7ab80ba983c72eb011040c4dbfd0))


### Bug Fixes

* **logasavn:** keep model prose out of the re-emit suppression key ([9fec2d5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9fec2d5aa9aa528a816bb132f943d769858d1c02))

## [2.1.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v2.0.0...v2.1.0) (2026-08-04)


### Features

* **logasavn:** ingest statutory closures — LLM author, parser cross-check ([473eca5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/473eca5e8326d0a5a9520898e5ca3e64c3cd274e))
* **logasavn:** ingest statutory closures with an LLM author and the parser as cross-check ([5a0de88](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5a0de88db07f49992a5d0227a03f4e0fcb2e07ee))


### Bug Fixes

* **logasavn:** contain a statute failure to that statute ([350ecfa](https://github.com/flowcore-io/fishfacts-ai-backend/commit/350ecfab0bb6ad89abd01c20b337ca33626d69cd))
* **logasavn:** contain a statute failure to that statute, not just a flaky call ([c67864e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c67864e9d6c0aad3393974690ca80a3bc18df49d))
* **logasavn:** let the sweep create its own index, and run it daily ([f7c63b6](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f7c63b6fc44f0ac4a180bb9e06f86a81f7bbdcc1))
* **logasavn:** let the sweep create its own index, and run it daily ([ba16a9d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ba16a9d9fbc0b696ac6c3b4f34c9e0f82b9ea765))
* **logasavn:** separate gate failures from correct declinations, guard each statute ([6bd984a](https://github.com/flowcore-io/fishfacts-ai-backend/commit/6bd984a428d471e857b39e20d4dcee933bc2592d))

## [2.0.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.31.0...v2.0.0) (2026-08-04)


### ⚠ BREAKING CHANGES

* **logasavn:** `logasavn_review` is dropped and `GET/PATCH /api/logasavn/review` no longer exist. Re-run `logasavn-sweep` after deploying to publish the index.

### Features

* **logasavn:** index the corpus, stop authoring geometry ([d4a0118](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d4a0118d296767cd6bf40f3cc221cca42a62f08a))

## [1.31.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.30.0...v1.31.0) (2026-08-03)


### Features

* **logasavn:** draw approved statutory closures on the map ([18561d7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/18561d7d6a0df94b35166930b9e22ca8803ac995))
* **logasavn:** draw approved statutory closures on the map ([57d3d85](https://github.com/flowcore-io/fishfacts-ai-backend/commit/57d3d855f92c004675cb4e5b8f3de3cfde9c2571))


### Bug Fixes

* **logasavn:** never retract a closure just because we could not read it ([47ef5fd](https://github.com/flowcore-io/fishfacts-ai-backend/commit/47ef5fd652608b7112c092a716397ed05e68082b))

## [1.30.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.29.0...v1.30.0) (2026-08-03)


### Features

* **logasavn:** let a human actually work the review queue ([16a9b21](https://github.com/flowcore-io/fishfacts-ai-backend/commit/16a9b21eacd938e0d353be14f93047138d1f39e0))
* **logasavn:** let a human actually work the review queue ([327d9eb](https://github.com/flowcore-io/fishfacts-ai-backend/commit/327d9eb27aff0a7578da27332abcaceb27d836fe))


### Bug Fixes

* **logasavn:** make a re-decision visible, and count the queue in SQL ([5f67e23](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5f67e233b0d42f20a8467f7a230fe47fbd2de52c))

## [1.29.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.28.2...v1.29.0) (2026-08-03)


### Features

* **logasavn:** parse closure geometry from Faroese statute fragments ([69578a3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/69578a39ac5b007ff0a908f49247c6394af28978))
* **logasavn:** parse closure geometry from Faroese statute fragments ([436e0ac](https://github.com/flowcore-io/fishfacts-ai-backend/commit/436e0ac9c182fd17214df7ce94a893e6fb6bf939))
* **logasavn:** sweep the corpus into a hash-pinned review queue ([65316c5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/65316c5df947bfbc611406b66429324fd078e89f))
* **logasavn:** sweep the corpus into a hash-pinned review queue ([d4bdc6d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d4bdc6de63ac4b8578535f0a3e02713bb1b8df17))


### Bug Fixes

* **logasavn:** rank unknown validity below in-force, not above it ([b20113f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/b20113f1bd461c9edbc85f099cb32a0328660f17))
* **logasavn:** read the corpus's real notation zoo, and fail closed on the rest ([2507918](https://github.com/flowcore-io/fishfacts-ai-backend/commit/25079185ab1bb3247ccc9ea6f454ae7018fb5707))
* **logasavn:** withhold undecidable segmentation, and mark drawableAreas pre-supersession ([d1cb297](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d1cb2970db4700a18ebf38973577cacf41ad434b))

## [1.28.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.28.1...v1.28.2) (2026-08-03)


### Bug Fixes

* **vorn:** a well-formed slug year beats validity; assert expiry on a fixed clock ([4c28f6f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/4c28f6f8fa626a13317ecfe8c8a29b9f734c280a))
* **vorn:** stop truncating typo'd slugs into 404s, title the year from the body ([26ba2f7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/26ba2f7b989aaf021d36d2955b5e876786689dbd))
* **vorn:** stop truncating typo'd slugs into 404s, title the year from the body ([26e4211](https://github.com/flowcore-io/fishfacts-ai-backend/commit/26e4211b760940c17a0be67afee66132db247cce))

## [1.28.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.28.0...v1.28.1) (2026-07-31)


### Bug Fixes

* **jmeldinger:** finish the normalisation and cover the branch it promises ([1d53b10](https://github.com/flowcore-io/fishfacts-ai-backend/commit/1d53b1078292598d6155353707e00930036ceb69))
* **jmeldinger:** read row timestamps as the driver actually returns them ([044fa8e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/044fa8ea05b993b0730accb381629afd8f06ddf8))
* **jmeldinger:** read row timestamps as the driver actually returns them ([898fce0](https://github.com/flowcore-io/fishfacts-ai-backend/commit/898fce0bc5a300b0d24e8baa715eb6d370640b77))

## [1.28.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.27.0...v1.28.0) (2026-07-31)


### Features

* **jmeldinger:** sync Usable fragments from the repaired read model ([50b430b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/50b430b1b195ba56f8e95611cbcfb6400b519c2e))
* **jmeldinger:** sync Usable fragments from the repaired read model ([e7c8ec2](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e7c8ec24a6a8167e22a7b345526846b70b969777))


### Bug Fixes

* **jmeldinger:** make the fragment sync runnable, correct, and testable ([23497ad](https://github.com/flowcore-io/fishfacts-ai-backend/commit/23497ad837f4eb88d5d71034e032ab148c424699))
* **jmeldinger:** say when a --limit dry run is not a corpus-wide count ([ee76cc5](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ee76cc53248cb62da97f70d59ac899c7aadfd3ac))

## [1.27.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.26.1...v1.27.0) (2026-07-31)


### Features

* **reports:** attach the map screenshot to issue reports as a file ([2c20845](https://github.com/flowcore-io/fishfacts-ai-backend/commit/2c20845fd40107eab73ebfd5cd7a5e02890c73df))

## [1.26.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.26.0...v1.26.1) (2026-07-31)


### Bug Fixes

* **jmeldinger:** address review — reachable statuses, parseable dates, honest runbook ([46efebd](https://github.com/flowcore-io/fishfacts-ai-backend/commit/46efebd11250b49581949fe88cf8e636e614835c))
* **jmeldinger:** decide "current" against the clock, not a keyword ([c73f7e9](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c73f7e9a77cf8acf0dc4ebe65751aa1b6033b076))
* **jmeldinger:** decide "current" against the clock, not a keyword ([0d84cd3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/0d84cd3adff25d04fbddf303186cef6fd4d7ee98))
* **jmeldinger:** re-derive stored FO geometry without replaying the pathway ([a382e39](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a382e398ad920bd9fc08ca4374904f56edc59a4b))

## [1.26.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.25.0...v1.26.0) (2026-07-31)


### Features

* **reports:** accept and render the FE's map state and route ([c203cc6](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c203cc6881d6c2debfce2566a18d5a5faa0831ac))
* **reports:** capture the map view and route in issue reports ([0eb7025](https://github.com/flowcore-io/fishfacts-ai-backend/commit/0eb70258c219a69fb7661ccb437c0c7721e9c547))


### Bug Fixes

* **reports:** map state fails closed; strip the query from route ([9a806d1](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9a806d11a4f6c88888b30423a7665f0637585652))
* **reports:** review pass — selectedTotals, and no zero in-view line off-map ([15fa594](https://github.com/flowcore-io/fishfacts-ai-backend/commit/15fa5945068a4115c9c73c294deae851bb0fe775))

## [1.25.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.24.0...v1.25.0) (2026-07-29)


### Features

* **reports:** agent-readability round — clip accounting, failure markers, timestamps ([0165768](https://github.com/flowcore-io/fishfacts-ai-backend/commit/01657683781eaf130062b238b2e4c4d9689b4289))
* **reports:** agent-readability round — FE clip accounting, failure markers, timestamps ([c160d95](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c160d95356ea746027bed6844030a8bd3cf8807f))


### Bug Fixes

* **reports:** PR-review round — inline tool names in summary, cap feClippedValues, verbatim-string test ([a041660](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a0416609152be7e6e9d5fae59f70deadf6910cfc))

## [1.24.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.23.1...v1.24.0) (2026-07-29)


### Features

* **poi:** admin-gated durable POI write — POST /api/poi via poi.created.0 event + fragment projector ([1daaf6e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/1daaf6e8220f6057fa8d71fd61a2d39e070c5a2b))
* **poi:** admin-gated durable POI write (POST /api/poi, event-sourced) ([9cfca3f](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9cfca3f7c6c0f537248ba93d92e72ca8394c288a))
* **reports:** in-chat issue report ingest + admin Usable proxy routes ([34e1b9e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/34e1b9e3bf9e5919884af9589979df8d1f7b12ca))
* **reports:** in-chat issue report ingest + admin Usable proxy routes ([f6a0cf4](https://github.com/flowcore-io/fishfacts-ai-backend/commit/f6a0cf4a0a39f7394d4105a51da7874eac95198a))


### Bug Fixes

* **poi:** review fixes — JSON.stringify YAML scalars, single-source key regex + title prefix ([8031e91](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8031e91bb159d17f2e0e9cd6a661ad91d0311ab3))
* **reports:** drain oversized bodies before the 413 response ([dc9aabf](https://github.com/flowcore-io/fishfacts-ai-backend/commit/dc9aabf419b7a2c21307ce1b3586b37de673d0f6))
* **reports:** PR-review round — sanitise unfenced scalars, fail-closed type check, JSON 413 ([01c877b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/01c877b434457385671cefad7e1836399cb55b3d))
* **reports:** review-pass hardening — leak, fences, scope, limits ([a2c06f1](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a2c06f1eb6ad8958cb490d3f973a39885cbb7fe1))

## [1.23.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.23.0...v1.23.1) (2026-07-22)


### Bug Fixes

* **poi:** parse frontmatter from fragment content — REST responses omit the frontmatter column ([dee8523](https://github.com/flowcore-io/fishfacts-ai-backend/commit/dee85239361464789733dbeb28ae1071ae978c7f))
* **poi:** parse frontmatter from fragment content — REST responses omit the frontmatter column ([569d563](https://github.com/flowcore-io/fishfacts-ai-backend/commit/569d563ffc1a5994ec5cb14542c2d2e7b036b034))

## [1.23.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.22.3...v1.23.0) (2026-07-22)


### Features

* **poi:** serve the Point-of-Interest gazetteer from Usable fragments ([9d142b3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9d142b3824a0abb2a5c8b3ba041a0406d0a00ddf))
* **poi:** serve the Point-of-Interest gazetteer from Usable fragments ([d8008ab](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d8008abbe8b58503bdfe369622b5e938d07cd4af))


### Bug Fixes

* **poi:** fail refresh on transient detail-fetch errors; parallelize detail fetches ([d794b27](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d794b279998ff07b7c38f20fc528c7fbe1e272fd))

## [1.22.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.22.2...v1.22.3) (2026-07-08)


### Bug Fixes

* **vorn:** normalize closure rings in the geo projector, keep events faithful ([1ff8c9c](https://github.com/flowcore-io/fishfacts-ai-backend/commit/1ff8c9cb23eee90475f97f7cafa1322639985a32))
* **vorn:** normalize closure rings in the geo projector, keep events faithful ([00c47b1](https://github.com/flowcore-io/fishfacts-ai-backend/commit/00c47b1f8d24b2d8ce57761b2fa211c0cdf4c040))

## [1.22.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.22.1...v1.22.2) (2026-07-08)


### Bug Fixes

* **vorn:** recover typo'd closing vertex in veiðibann rings ([98b7004](https://github.com/flowcore-io/fishfacts-ai-backend/commit/98b700484a90da1fe39ce7c13d71e8d0d629f5b2))

## [1.22.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.22.0...v1.22.1) (2026-07-06)


### Bug Fixes

* **ais:** qualify speed column in getTracks WHERE (fixes POST /tracks 500) ([764a969](https://github.com/flowcore-io/fishfacts-ai-backend/commit/764a9696d8c6affa3a6de125c28e62d7643fe50b))
* **ais:** qualify speed column in getTracks WHERE (ILLEGAL_AGGREGATION) ([aeac364](https://github.com/flowcore-io/fishfacts-ai-backend/commit/aeac364a67c37cbd6438ab3f3fa56b9c3f3ec585))

## [1.22.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.21.2...v1.22.0) (2026-07-06)


### Features

* **ais:** polygon clip + speed band for vessel tracks ([1abd081](https://github.com/flowcore-io/fishfacts-ai-backend/commit/1abd081a187c7ca98d44f156a68506ca523d9fc6))
* **ais:** polygon clip + speed band for vessel tracks ([fe7f763](https://github.com/flowcore-io/fishfacts-ai-backend/commit/fe7f7639711a00c8fedd5f914dfc65c773caf697))

## [1.21.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.21.1...v1.21.2) (2026-07-03)


### Bug Fixes

* **ais:** raise effort/density query budget to 55s ([#96](https://github.com/flowcore-io/fishfacts-ai-backend/issues/96)) ([254a090](https://github.com/flowcore-io/fishfacts-ai-backend/commit/254a090171cfcefc0c1d8997d51a49c4934d93dc))

## [1.21.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.21.0...v1.21.1) (2026-07-02)


### Bug Fixes

* **ais:** release the polygon-literal query fix for effort and density ([9bd0417](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9bd04177de8d1daf4ac75bddbdfc71df891c6038))

## [1.21.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.20.0...v1.21.0) (2026-07-02)


### Features

* **ais:** per-vessel fishing-effort endpoint + polygon clip on density ([#92](https://github.com/flowcore-io/fishfacts-ai-backend/issues/92)) ([fde2772](https://github.com/flowcore-io/fishfacts-ai-backend/commit/fde27723860afdc98a1b32440b3c6564246f4607))

## [1.20.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.19.0...v1.20.0) (2026-07-01)


### Features

* **financials:** FX + cross-company market/compare + categories ([#90](https://github.com/flowcore-io/fishfacts-ai-backend/issues/90)) ([7c4bd86](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7c4bd8656e1cbe9cd14cbe173310cb3b6fa74615))

## [1.19.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.18.1...v1.19.0) (2026-07-01)


### Features

* **financials:** annual-report financials API (single-company, native currency) ([#88](https://github.com/flowcore-io/fishfacts-ai-backend/issues/88)) ([e4f0fe2](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e4f0fe236a7fa173b09dec66126ddf3e5e33b1e7))

## [1.18.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.18.0...v1.18.1) (2026-06-29)


### Bug Fixes

* **closures:** match Vørn veiðibann typo'd slugs (nr 12/13 were missed) ([#86](https://github.com/flowcore-io/fishfacts-ai-backend/issues/86)) ([e559183](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e5591832cc81c8fdf0f0da3e3a95716990e5e95e))

## [1.18.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.17.0...v1.18.0) (2026-06-24)


### Features

* **ais:** vesselIds gear filter on /api/ais/density (GET+POST) ([#84](https://github.com/flowcore-io/fishfacts-ai-backend/issues/84)) ([c64efaf](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c64efaf089eabdad1bc914150b5ca46dbf0dda17))

## [1.17.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.16.1...v1.17.0) (2026-06-24)


### Features

* **ais:** GET /api/ais/density — fleet-density grid for area recommendations ([#82](https://github.com/flowcore-io/fishfacts-ai-backend/issues/82)) ([d82ddc6](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d82ddc6396781d1c3b541d98f9b89c32f1d97510))

## [1.16.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.16.0...v1.16.1) (2026-06-23)


### Bug Fixes

* **gebco:** raise pump concurrency to 48 for the gebco flow type ([#80](https://github.com/flowcore-io/fishfacts-ai-backend/issues/80)) ([842979b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/842979b392d9b40fbc515bc2b7bf9abf04138096))

## [1.16.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.15.1...v1.16.0) (2026-06-23)


### Features

* **gebco:** ingest GEBCO undersea feature names into PostGIS geo index ([#78](https://github.com/flowcore-io/fishfacts-ai-backend/issues/78)) ([1905267](https://github.com/flowcore-io/fishfacts-ai-backend/commit/1905267c76f2542dccc10152661fa48d8ef93558))

## [1.15.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.15.0...v1.15.1) (2026-06-23)


### Bug Fixes

* bump @flowcore/pathways to 2.4.6 (guarded notification-client JSON.parse) ([#76](https://github.com/flowcore-io/fishfacts-ai-backend/issues/76)) ([b41f0d7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/b41f0d7a3ef483eac618cdb62aea7b9b653c9625))

## [1.15.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.14.0...v1.15.0) (2026-06-23)


### Features

* **jobs:** move job-state store from Usable fragments to Postgres ([#73](https://github.com/flowcore-io/fishfacts-ai-backend/issues/73)) ([c548d83](https://github.com/flowcore-io/fishfacts-ai-backend/commit/c548d8314c10a2a27de6e9c340945fef5367ee65))

## [1.14.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.13.0...v1.14.0) (2026-06-19)


### Features

* **closures:** bulk-draw endpoint for whole regulation sets ([#71](https://github.com/flowcore-io/fishfacts-ai-backend/issues/71)) ([2384391](https://github.com/flowcore-io/fishfacts-ai-backend/commit/23843914c64d47d0beba5eb2497d4b448cd72f65))

## [1.13.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.12.0...v1.13.0) (2026-06-19)


### Features

* **closures:** expose closure type (category) in geo search ([#69](https://github.com/flowcore-io/fishfacts-ai-backend/issues/69)) ([e80ee31](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e80ee31948ee66305ac84e2ebd117d5a189132ba))

## [1.12.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.11.1...v1.12.0) (2026-06-19)


### Features

* **gillnet:** ingest Faroese gillnet positions (Vørn daily snapshot) ([#67](https://github.com/flowcore-io/fishfacts-ai-backend/issues/67)) ([64f22f0](https://github.com/flowcore-io/fishfacts-ai-backend/commit/64f22f060a1b68526c8332fcc091cb80b20cd071))

## [1.11.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.11.0...v1.11.1) (2026-06-19)


### Bug Fixes

* **pump:** raise default pump concurrency to 8 for low-volume flows ([#65](https://github.com/flowcore-io/fishfacts-ai-backend/issues/65)) ([53c56a3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/53c56a31ffc61b1fe0f6e82c373c9deee259a4d9))

## [1.11.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.8...v1.11.0) (2026-06-19)


### Features

* **closures:** Faroese & Icelandic closures in the shared geo index ([#63](https://github.com/flowcore-io/fishfacts-ai-backend/issues/63)) ([8229bb6](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8229bb677c89c52f87d1c3fdbd96890822ace072))

## [1.10.8](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.7...v1.10.8) (2026-06-18)


### Bug Fixes

* **jobs:** stop hammering Usable with job-state writes (PATCH storm) ([#61](https://github.com/flowcore-io/fishfacts-ai-backend/issues/61)) ([0ccbb1e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/0ccbb1ea9ea29a6e0f7d5ed3f5e96b9bad91b37e))

## [1.10.7](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.6...v1.10.7) (2026-06-18)


### Bug Fixes

* **ais:** batch the live tail emit (was 1 event per webhook request) ([#59](https://github.com/flowcore-io/fishfacts-ai-backend/issues/59)) ([d5aaf1c](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d5aaf1c0a88c2093168a5199706132ebf26ee1d2))

## [1.10.6](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.5...v1.10.6) (2026-06-18)


### Bug Fixes

* **ais:** dedicated MySQL pool for the live tail (isolate from backfill) ([#57](https://github.com/flowcore-io/fishfacts-ai-backend/issues/57)) ([b10cf48](https://github.com/flowcore-io/fishfacts-ai-backend/commit/b10cf4890eb3cf05b0e1828d5a74266047c7588a))

## [1.10.5](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.4...v1.10.5) (2026-06-18)


### Bug Fixes

* **ais:** raise CH-refill page deadline 15s -&gt; 120s ([#55](https://github.com/flowcore-io/fishfacts-ai-backend/issues/55)) ([24698af](https://github.com/flowcore-io/fishfacts-ai-backend/commit/24698affebde8715613b7a5219e82369075ed12c))

## [1.10.4](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.3...v1.10.4) (2026-06-18)


### Bug Fixes

* **ais:** tighten CH-refill page deadline to 15s for faster shrink ([#53](https://github.com/flowcore-io/fishfacts-ai-backend/issues/53)) ([7f56800](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7f5680038ebe003135398ba28771f8bc71012cdb))

## [1.10.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.2...v1.10.3) (2026-06-18)


### Bug Fixes

* **ais:** adaptive page-size shrink for CH refill on dense buckets ([#51](https://github.com/flowcore-io/fishfacts-ai-backend/issues/51)) ([099be06](https://github.com/flowcore-io/fishfacts-ai-backend/commit/099be0619bfdca7e2341774c52ddfea77be167a3))

## [1.10.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.1...v1.10.2) (2026-06-17)


### Bug Fixes

* resume CH-refill mid-bucket via persisted cursor (handle huge buckets) ([#49](https://github.com/flowcore-io/fishfacts-ai-backend/issues/49)) ([7cc0212](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7cc02127f7d08d1fe494b44e6d8609d8a777f496))

## [1.10.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.10.0...v1.10.1) (2026-06-17)


### Bug Fixes

* timeout Flowcore fetch in the CH-refill reader ([#47](https://github.com/flowcore-io/fishfacts-ai-backend/issues/47)) ([d45a497](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d45a4974c67a5d5e74b055f42ad16bf3d80efab5))

## [1.10.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.9.0...v1.10.0) (2026-06-17)


### Features

* decouple AIS backfill into emit + separate CH-refill jobs ([#45](https://github.com/flowcore-io/fishfacts-ai-backend/issues/45)) ([5caa408](https://github.com/flowcore-io/fishfacts-ai-backend/commit/5caa40859593ade05fcee8883d3fa0089844a66e))

## [1.9.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.8.0...v1.9.0) (2026-06-17)


### Features

* AIS vessel-position pipeline + resilient forward-fill/backfill ([#43](https://github.com/flowcore-io/fishfacts-ai-backend/issues/43)) ([a5e7e22](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a5e7e22f1f598487d646c75f465d2fe22c431d81))

## [1.8.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.7.4...v1.8.0) (2026-06-04)


### Features

* enrich sildelaget catches with route areas ([130c8a9](https://github.com/flowcore-io/fishfacts-ai-backend/commit/130c8a92750a7da9c0b8da69230cfd66b974dfcc))

## [1.7.4](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.7.3...v1.7.4) (2026-06-04)


### Bug Fixes

* configure pathway timeout and websocket notifier ([ef53c55](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ef53c55ef551febe8236f5ed76d77acbd62c615c))

## [1.7.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.7.2...v1.7.3) (2026-06-04)


### Bug Fixes

* require admin for operational routes ([dcf8d7c](https://github.com/flowcore-io/fishfacts-ai-backend/commit/dcf8d7cbf10295187b3303ce3a52688d5d810f40))

## [1.7.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.7.1...v1.7.2) (2026-06-04)


### Bug Fixes

* document sildelaget manual backfill duration ([a2272d7](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a2272d7e9692910d2d9a66bc75f8e69250b43536))

## [1.7.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.7.0...v1.7.1) (2026-06-04)


### Bug Fixes

* parse sildelaget namespaced xlsx exports ([8ae9937](https://github.com/flowcore-io/fishfacts-ai-backend/commit/8ae9937fea0203b7a6fb6a04f12f39d648480e88))

## [1.7.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.6.0...v1.7.0) (2026-06-03)


### Features

* add sildelaget catch API ([7158c07](https://github.com/flowcore-io/fishfacts-ai-backend/commit/7158c07a6a4a30ca78432093a63dba4eba496597))

## [1.6.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.5.1...v1.6.0) (2026-06-02)


### Features

* **api:** areas CRUD + MVT tiles + full swagger docs ([#35](https://github.com/flowcore-io/fishfacts-ai-backend/issues/35)) ([e31fcc2](https://github.com/flowcore-io/fishfacts-ai-backend/commit/e31fcc2b306fc2f1eef3d03e43128eca2b9d029b))

## [1.5.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.5.0...v1.5.1) (2026-05-18)


### Bug Fixes

* **jobs:** release runner lock when initial state-store save fails ([#33](https://github.com/flowcore-io/fishfacts-ai-backend/issues/33)) ([a640ec3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a640ec305fc9b992c1f8813c4de427e651a0d3e5))

## [1.5.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.4.3...v1.5.0) (2026-05-13)


### Features

* **jobs:** add diagnostic logging to scraper + runner ([#31](https://github.com/flowcore-io/fishfacts-ai-backend/issues/31)) ([a8ab3ef](https://github.com/flowcore-io/fishfacts-ai-backend/commit/a8ab3efb94e6a187c58df1b14fab66eb115edeaf))

## [1.4.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.4.2...v1.4.3) (2026-05-13)


### Bug Fixes

* **jobs:** runner never leaves lastRunStatus stuck at running + CLAUDE.md runbook ([#29](https://github.com/flowcore-io/fishfacts-ai-backend/issues/29)) ([ca759d3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/ca759d330842a216df941354bbcd21ec174b9783))

## [1.4.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.4.1...v1.4.2) (2026-05-12)


### Bug Fixes

* **pathways:** re-enable autoProvision.pathway for pulses + restart commands ([#27](https://github.com/flowcore-io/fishfacts-ai-backend/issues/27)) ([472d243](https://github.com/flowcore-io/fishfacts-ai-backend/commit/472d243431a45520aba5d54bd6f49c48013606b3))

## [1.4.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.4.0...v1.4.1) (2026-05-12)


### Bug Fixes

* include drizzle/meta in Docker image for migrations ([#25](https://github.com/flowcore-io/fishfacts-ai-backend/issues/25)) ([b440826](https://github.com/flowcore-io/fishfacts-ai-backend/commit/b440826a6000af8579f32c208edc66b1fe7edac6))

## [1.4.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.3.1...v1.4.0) (2026-05-12)


### Features

* jmelding geo API + switch prod to dedicated fishfacts tenant ([#23](https://github.com/flowcore-io/fishfacts-ai-backend/issues/23)) ([606a062](https://github.com/flowcore-io/fishfacts-ai-backend/commit/606a06284cd6a39abf51959bfcc707e5896ee4ea))

## [1.3.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.3.0...v1.3.1) (2026-05-07)


### Bug Fixes

* **jobs:** refreshExisting=true bypasses listing-fingerprint short-circuit ([#21](https://github.com/flowcore-io/fishfacts-ai-backend/issues/21)) ([9887002](https://github.com/flowcore-io/fishfacts-ai-backend/commit/988700221f120b0127c14b36860156cb45644faf))

## [1.3.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.2.2...v1.3.0) (2026-05-07)


### Features

* **events:** activate j-melding chunking for events over 60KB ([#19](https://github.com/flowcore-io/fishfacts-ai-backend/issues/19)) ([476468d](https://github.com/flowcore-io/fishfacts-ai-backend/commit/476468dcb137c6acfc88793193edffda23426ec8))

## [1.2.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.2.1...v1.2.2) (2026-05-07)


### Bug Fixes

* **pathways:** omit chunking metadata for non-chunked j-melding writes ([#17](https://github.com/flowcore-io/fishfacts-ai-backend/issues/17)) ([9898b6b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/9898b6bc7f850d454ed75f40a645484c05966680))

## [1.2.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.2.0...v1.2.1) (2026-05-07)


### Bug Fixes

* **jobs:** restore 30000-char bodyMarkdown cap to keep events well under 64KB ([#15](https://github.com/flowcore-io/fishfacts-ai-backend/issues/15)) ([bdc992b](https://github.com/flowcore-io/fishfacts-ai-backend/commit/bdc992b1230fd4f2e30f52c099f2ba504ea1b158))

## [1.2.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.1.3...v1.2.0) (2026-05-07)


### Features

* **events:** chunk j-melding announcements over 60KB and reassemble in handler ([#11](https://github.com/flowcore-io/fishfacts-ai-backend/issues/11)) ([d452b2e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d452b2eed87e467cfa728c29bcd3368ad7695416))

## [1.1.3](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.1.2...v1.1.3) (2026-05-07)


### Bug Fixes

* **pathways:** write j-melding events fire-and-forget so jobs don't block 10s ([#9](https://github.com/flowcore-io/fishfacts-ai-backend/issues/9)) ([4b81485](https://github.com/flowcore-io/fishfacts-ai-backend/commit/4b814852dfc6c7cfdff087ae3911c0e322e13b66))

## [1.1.2](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.1.1...v1.1.2) (2026-05-07)


### Bug Fixes

* **jobs:** cap j-melding bodyMarkdown so events fit Flowcore 64KB limit ([#7](https://github.com/flowcore-io/fishfacts-ai-backend/issues/7)) ([2fe5494](https://github.com/flowcore-io/fishfacts-ai-backend/commit/2fe5494b5e66214a092a31b9c557e1f56d20f260))

## [1.1.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.1.0...v1.1.1) (2026-05-07)


### Bug Fixes

* **jobs:** capture upstream response in job error message ([#5](https://github.com/flowcore-io/fishfacts-ai-backend/issues/5)) ([965fa7e](https://github.com/flowcore-io/fishfacts-ai-backend/commit/965fa7e79ab85019d2bc1222462aed65c3393a64))

## [1.1.0](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.0.1...v1.1.0) (2026-05-06)


### Features

* **auth:** add x-auth-token middleware that validates against fishfacts.fo ([#3](https://github.com/flowcore-io/fishfacts-ai-backend/issues/3)) ([35191a3](https://github.com/flowcore-io/fishfacts-ai-backend/commit/35191a3f7282973fe98aa161cfe453566659071f))

## [1.0.1](https://github.com/flowcore-io/fishfacts-ai-backend/compare/v1.0.0...v1.0.1) (2026-05-06)


### Bug Fixes

* **pathways:** wire virtual pathway with cluster mode for production ([d2fe3cf](https://github.com/flowcore-io/fishfacts-ai-backend/commit/d2fe3cfea9d85c0cd6a443d05dacf9268143da61))

## 1.0.0 (2026-05-06)


### Features

* initial release ([356e035](https://github.com/flowcore-io/fishfacts-ai-backend/commit/356e0357202da5184b788298b196ffcbe74c7781))


### Bug Fixes

* **test:** use grep instead of rg for portability in CI ([86f6ba2](https://github.com/flowcore-io/fishfacts-ai-backend/commit/86f6ba2867b7fb9b0eeb3ee934af59946188bad6))
