# Choosing an Extension

**Most applications need none of these.** Core [`queryflow-engine`](/core/engine) (plus [`queryflow-functions`](/core/functions)) already handles SQL, DataFrames, in-memory arrays, CSV, Parquet, Vortex, ORC, Avro, Arrow IPC, Delta/Iceberg/DuckLake, and in-process live streaming.

Only add an extension shard when your application needs a specific storage engine, search index, external broker, network protocol, or cluster capability. Each extension page is self-contained so you can read only the one you need.

## Which Extension Do I Need?

| I want to… | Use | Notes |
|---|---|---|
| Query Crystal arrays, CSV, Parquet, or single NDJSON files | [`queryflow-engine`](/guide/getting-started) *(core)* | No extension needed |
| Use SQL string, date, math, JSON, or Variant functions | [`queryflow-functions`](/core/functions) *(core)* | No extension needed |
| Run live SQL (`EMIT CHANGES`, windows, views) over in-process channels | [`queryflow-engine`](/streaming/) *(core)* | No extension needed |
| Scan directories/globs, Hive `key=value/` partitions, compressed/tailing NDJSON, Debezium CDC, or SSE/WS | [`queryflow-connectors`](/libraries/connectors) | Extends core file & streaming I/O |
| Query an existing SQLite or PostgreSQL database | [`queryflow-db-federation`](/libraries/db-federation) | QueryFlow acts as the **client** |
| Let `psql`, BI tools, or Postgres drivers query my Crystal app | [`queryflow-pg`](/libraries/pg) | QueryFlow acts as the **server** |
| Expose SQL, SSE, WebSockets, or PromQL over HTTP | [`queryflow-http-api`](/libraries/http-api) | JSON, NDJSON, CSV, Arrow IPC |
| Stream zero-copy columnar results to Python/BI over Arrow Flight SQL or ADBC | [`queryflow` umbrella](/core/umbrella) | See [ADBC](/core/adbc) & [Flight SQL](/core/flight-sql) |
| Stream reactive incremental UI deltas with cursor replay over Flight | [`queryflow-live-flight`](/libraries/live-flight) | Reactive live dashboards |
| Store rows durably in an embedded key-value / SQL engine on disk | [`queryflow-lsm`](/libraries/lsm) | WAL + LSM-Tree + `LsmStateStore` |
| Keep recent rows in memory and flush older data to cold Parquet/Vortex with skip indexes | [`queryflow-tiered-storage`](/libraries/tiered-storage) | Hot/cold columnar storage |
| Accelerate joins or filter pruning with Bloom / zone-map / bitmap indexes | [`queryflow-bloom`](/libraries/bloom) | Split-block Bloom filters |
| Run vector similarity / HNSW nearest-neighbor search | [`queryflow-vector`](/libraries/vector) | ANN indexes + distance UDFs |
| Run BM25 full-text search or Lucene queries | [`queryflow-search`](/libraries/search) | Inverted index + FTS UDFs |
| Run geospatial `ST_*` functions or R-Tree bounding-box queries | [`queryflow-geo`](/libraries/geo) | 33 OGC `ST_*` UDFs |
| Read from or write to Kafka / Redpanda or NATS / JetStream | [`queryflow-kafka`](/libraries/kafka) / [`queryflow-nats`](/libraries/nats) | Pure-Crystal protocol clients |
| Receive OpenTelemetry OTLP logs, metrics, traces, and profiles | [`queryflow-otel`](/libraries/otel) | Turnkey OTLP HTTP receiver |
| Evaluate PromQL over metrics tables | [`queryflow-promql`](/libraries/promql) | Standalone or with `queryflow-otel` |
| Serialize logical plans for cross-engine exchange | [`queryflow-substrait`](/libraries/substrait) | Substrait Protobuf v3 |
| Profile queries with `EXPLAIN ANALYZE`, `system.*` tables, or auth/quotas | [`queryflow-metrics`](/libraries/metrics) | Metrics + governance + alert rules |
| Export Graphviz/Mermaid/Perfetto/Flamegraph execution profiles | [`queryflow-tracing`](/libraries/tracing) | Per-operator span tracing |
| Run an interactive SQL REPL or format query tables in a CLI | [`queryflow-cli`](/libraries/cli) | Standalone `queryflow` binary |
| Form a cluster or distribute query stages across nodes | [`queryflow-cluster`](/libraries/cluster) / [`queryflow-distributed`](/libraries/distributed) | SWIM gossip + Flight shuffles |

## Ecosystem Map

| Layer | Shards |
|---|---|
| **Servers, Protocols & Languages** | [PostgreSQL Wire v3](/libraries/pg), [Arrow Flight & Flight SQL](/core/flight-sql), [ADBC 1.1.0](/core/adbc), [HTTP / SSE / WebSocket](/libraries/http-api), [Live Flight](/libraries/live-flight), [PromQL Engine](/libraries/promql), [Substrait Plans](/libraries/substrait) |
| **Connectors & Federation** | [NDJSON, Globs & Debezium CDC](/libraries/connectors), [Kafka & Redpanda](/libraries/kafka), [NATS & JetStream](/libraries/nats), [SQLite & Postgres Federation](/libraries/db-federation), [OpenTelemetry OTLP](/libraries/otel) |
| **Storage & Indexing** | [LSM Storage](/libraries/lsm), [Tiered Storage](/libraries/tiered-storage), [Bloom Filters](/libraries/bloom), [Vector Search & HNSW](/libraries/vector), [Full-Text Search & BM25](/libraries/search), [Geospatial & R-Tree](/libraries/geo) |
| **Clustering, Observability & Tooling** | [SWIM Cluster](/libraries/cluster), [Distributed Execution](/libraries/distributed), [Metrics, Catalog & Governance](/libraries/metrics), [Plan Tracing](/libraries/tracing), [SQL CLI & REPL](/libraries/cli) |
| **Foundation** | [queryflow-engine](/core/engine), [queryflow-functions](/core/functions), [queryflow-common](/core/common), [Arrow / ObjectStore / SQL Parser](/libraries/foundation) |

## Storage & Indexing

- **[LSM Storage](/libraries/lsm)**: Persist rows durably on local disk with primary-key lookups and streaming checkpoints (`queryflow-lsm`).
- **[Tiered Storage](/libraries/tiered-storage)**: Keep recent rows in memory and flush older data to cold Parquet or Vortex files with skip indexes (`queryflow-tiered-storage`).
- **[Bloom Filters](/libraries/bloom)**: Skip non-matching batches and speed up joins using Split-Block Bloom, zone-map, and bitmap indexes (`queryflow-bloom`).
- **[Vector Search](/libraries/vector)**: Run exact or approximate (HNSW, SQ8, IVF) nearest-neighbor search and vector distance UDFs (`queryflow-vector`).
- **[Full-Text Search](/libraries/search)**: Index text collections with BM25 ranking, Lucene queries, and SQL full-text predicates (`queryflow-search`).
- **[Geospatial & R-Tree](/libraries/geo)**: Compute distances, containment, geohashes, and R-Tree spatial lookups with 33 `ST_*` UDFs (`queryflow-geo`).

## Connectors & Federation

- **[NDJSON, Globs & CDC](/libraries/connectors)**: Scan directories and Hive partitions, tail compressed NDJSON, decode Debezium CDC, and ingest SSE/WebSockets (`queryflow-connectors`).
- **[Kafka & Redpanda](/libraries/kafka)**: Read Kafka topics as bounded or live SQL tables and write query outputs back without `librdkafka` (`queryflow-kafka`).
- **[NATS & JetStream](/libraries/nats)**: Subscribe to Core NATS or JetStream subjects and publish streaming SQL outputs back (`queryflow-nats`).
- **[SQLite & Postgres Federation](/libraries/db-federation)**: Query existing SQLite and PostgreSQL databases with automatic SQL pushdown and join them with local data (`queryflow-db-federation`).
- **[OpenTelemetry OTLP](/libraries/otel)**: Receive OTLP logs, metrics, traces, and profiles over HTTP directly into live SQL tables (`queryflow-otel`).

## Servers, Protocols & Languages

- **[PostgreSQL Wire Server](/libraries/pg)**: Let `psql`, BI tools, and standard Postgres drivers query your Crystal app over Postgres Wire v3 (`queryflow-pg`).
- **[HTTP / SSE / WebSocket API](/libraries/http-api)**: Serve SQL and PromQL over HTTP with JSON, CSV, NDJSON, Arrow IPC, SSE, and WebSocket streaming (`queryflow-http-api`).
- **[Live Flight](/libraries/live-flight)**: Push typed incremental updates and resumable cursors to real-time dashboards over Arrow Flight (`queryflow-live-flight`).
- **[PromQL Engine](/libraries/promql)**: Parse and evaluate PromQL instant/range queries over any metrics table or expose a Grafana API (`queryflow-promql`).
- **[Substrait Plans](/libraries/substrait)**: Serialize and deserialize logical query plans in the standard Substrait Protobuf format (`queryflow-substrait`).

## Clustering, Distribution & Observability

- **[SWIM Cluster](/libraries/cluster)**: Discover peers, route shards via consistent hashing, and coordinate fencing leases over gossip (`queryflow-cluster`).
- **[Distributed Execution](/libraries/distributed)**: Fan out multi-stage SQL queries across worker nodes over Arrow Flight and Substrait (`queryflow-distributed`).
- **[Metrics, Catalog & Governance](/libraries/metrics)**: Run `EXPLAIN ANALYZE`, inspect `system.*` tables, enforce auth/quotas, and run alert rules (`queryflow-metrics`).
- **[Plan Tracing](/libraries/tracing)**: Export per-operator query profiles as Graphviz DOT, Mermaid, Perfetto/Chrome Trace, and flamegraphs (`queryflow-tracing`).
- **[SQL CLI & REPL](/libraries/cli)**: Run an interactive multiline SQL shell or embed multi-format table formatting in your app (`queryflow-cli`).

Also see [Foundation Shards](/libraries/foundation) if you need to configure cloud object-storage backends (`s3://`, `gs://`, `az://`) or use the underlying Arrow or SQL parser shards directly.
