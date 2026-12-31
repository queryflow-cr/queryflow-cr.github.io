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

<div class="qf-arch">
  <div class="qf-layer">
    <div class="qf-layer-label">Servers, Protocols &amp; Languages</div>
    <div class="qf-chips">
      <a class="qf-chip" href="/libraries/pg">PostgreSQL Wire v3</a>
      <a class="qf-chip" href="/core/flight-sql">Arrow Flight &amp; Flight SQL</a>
      <a class="qf-chip" href="/core/adbc">ADBC 1.1.0</a>
      <a class="qf-chip" href="/libraries/http-api">HTTP / SSE / WebSocket</a>
      <a class="qf-chip" href="/libraries/live-flight">Live Flight</a>
      <a class="qf-chip" href="/libraries/promql">PromQL Engine</a>
      <a class="qf-chip" href="/libraries/substrait">Substrait Plans</a>
    </div>
  </div>
  <div class="qf-layer">
    <div class="qf-layer-label">Connectors &amp; Federation</div>
    <div class="qf-chips">
      <a class="qf-chip" href="/libraries/connectors">NDJSON, Globs &amp; Debezium CDC</a>
      <a class="qf-chip" href="/libraries/kafka">Kafka &amp; Redpanda</a>
      <a class="qf-chip" href="/libraries/nats">NATS &amp; JetStream</a>
      <a class="qf-chip" href="/libraries/db-federation">SQLite &amp; Postgres Federation</a>
      <a class="qf-chip" href="/libraries/otel">OpenTelemetry OTLP</a>
    </div>
  </div>
  <div class="qf-layer">
    <div class="qf-layer-label">Storage &amp; Indexing</div>
    <div class="qf-chips">
      <a class="qf-chip" href="/libraries/lsm">LSM Storage</a>
      <a class="qf-chip" href="/libraries/tiered-storage">Tiered Storage</a>
      <a class="qf-chip" href="/libraries/bloom">Bloom Filters</a>
      <a class="qf-chip" href="/libraries/vector">Vector Search &amp; HNSW</a>
      <a class="qf-chip" href="/libraries/search">Full-Text Search &amp; BM25</a>
      <a class="qf-chip" href="/libraries/geo">Geospatial &amp; R-Tree</a>
    </div>
  </div>
  <div class="qf-layer">
    <div class="qf-layer-label">Clustering, Observability &amp; Tooling</div>
    <div class="qf-chips">
      <a class="qf-chip" href="/libraries/cluster">SWIM Cluster</a>
      <a class="qf-chip" href="/libraries/distributed">Distributed Execution</a>
      <a class="qf-chip" href="/libraries/metrics">Metrics, Catalog &amp; Governance</a>
      <a class="qf-chip" href="/libraries/tracing">Plan Tracing</a>
      <a class="qf-chip" href="/libraries/cli">SQL CLI &amp; REPL</a>
    </div>
  </div>
  <div class="qf-layer">
    <div class="qf-layer-label">Foundation</div>
    <div class="qf-chips">
      <a class="qf-chip" href="/core/engine">queryflow-engine</a>
      <a class="qf-chip" href="/core/functions">queryflow-functions</a>
      <a class="qf-chip" href="/core/common">queryflow-common</a>
      <a class="qf-chip" href="/libraries/foundation">Arrow / ObjectStore / SQL Parser</a>
    </div>
  </div>
</div>

## Storage & Indexing

<div class="qf-grid">
  <a class="qf-card" href="/libraries/lsm">
    <div class="qf-card-title">LSM Storage</div>
    <p class="qf-card-desc">Persist rows durably on local disk with primary-key lookups and streaming checkpoints (<code>queryflow-lsm</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/tiered-storage">
    <div class="qf-card-title">Tiered Storage</div>
    <p class="qf-card-desc">Keep recent rows in memory and flush older data to cold Parquet or Vortex files with skip indexes (<code>queryflow-tiered-storage</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/bloom">
    <div class="qf-card-title">Bloom Filters</div>
    <p class="qf-card-desc">Skip non-matching batches and speed up joins using Split-Block Bloom, zone-map, and bitmap indexes (<code>queryflow-bloom</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/vector">
    <div class="qf-card-title">Vector Search</div>
    <p class="qf-card-desc">Run exact or approximate (HNSW, SQ8, IVF) nearest-neighbor search and vector distance UDFs (<code>queryflow-vector</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/search">
    <div class="qf-card-title">Full-Text Search</div>
    <p class="qf-card-desc">Index text collections with BM25 ranking, Lucene queries, and SQL full-text predicates (<code>queryflow-search</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/geo">
    <div class="qf-card-title">Geospatial &amp; R-Tree</div>
    <p class="qf-card-desc">Compute distances, containment, geohashes, and R-Tree spatial lookups with 33 <code>ST_*</code> UDFs (<code>queryflow-geo</code>).</p>
  </a>
</div>

## Connectors & Federation

<div class="qf-grid">
  <a class="qf-card" href="/libraries/connectors">
    <div class="qf-card-title">NDJSON, Globs &amp; CDC</div>
    <p class="qf-card-desc">Scan directories and Hive partitions, tail compressed NDJSON, decode Debezium CDC, and ingest SSE/WebSockets (<code>queryflow-connectors</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/kafka">
    <div class="qf-card-title">Kafka &amp; Redpanda</div>
    <p class="qf-card-desc">Read Kafka topics as bounded or live SQL tables and write query outputs back without <code>librdkafka</code> (<code>queryflow-kafka</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/nats">
    <div class="qf-card-title">NATS &amp; JetStream</div>
    <p class="qf-card-desc">Subscribe to Core NATS or JetStream subjects and publish streaming SQL outputs back (<code>queryflow-nats</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/db-federation">
    <div class="qf-card-title">SQLite &amp; Postgres Federation</div>
    <p class="qf-card-desc">Query existing SQLite and PostgreSQL databases with automatic SQL pushdown and join them with local data (<code>queryflow-db-federation</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/otel">
    <div class="qf-card-title">OpenTelemetry OTLP</div>
    <p class="qf-card-desc">Receive OTLP logs, metrics, traces, and profiles over HTTP directly into live SQL tables (<code>queryflow-otel</code>).</p>
  </a>
</div>

## Servers, Protocols & Languages

<div class="qf-grid">
  <a class="qf-card" href="/libraries/pg">
    <div class="qf-card-title">PostgreSQL Wire Server</div>
    <p class="qf-card-desc">Let <code>psql</code>, BI tools, and standard Postgres drivers query your Crystal app over Postgres Wire v3 (<code>queryflow-pg</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/http-api">
    <div class="qf-card-title">HTTP / SSE / WebSocket API</div>
    <p class="qf-card-desc">Serve SQL and PromQL over HTTP with JSON, CSV, NDJSON, Arrow IPC, SSE, and WebSocket streaming (<code>queryflow-http-api</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/live-flight">
    <div class="qf-card-title">Live Flight</div>
    <p class="qf-card-desc">Push typed incremental updates and resumable cursors to real-time dashboards over Arrow Flight (<code>queryflow-live-flight</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/promql">
    <div class="qf-card-title">PromQL Engine</div>
    <p class="qf-card-desc">Parse and evaluate PromQL instant/range queries over any metrics table or expose a Grafana API (<code>queryflow-promql</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/substrait">
    <div class="qf-card-title">Substrait Plans</div>
    <p class="qf-card-desc">Serialize and deserialize logical query plans in the standard Substrait Protobuf format (<code>queryflow-substrait</code>).</p>
  </a>
</div>

## Clustering, Distribution & Observability

<div class="qf-grid">
  <a class="qf-card" href="/libraries/cluster">
    <div class="qf-card-title">SWIM Cluster</div>
    <p class="qf-card-desc">Discover peers, route shards via consistent hashing, and coordinate fencing leases over gossip (<code>queryflow-cluster</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/distributed">
    <div class="qf-card-title">Distributed Execution</div>
    <p class="qf-card-desc">Fan out multi-stage SQL queries across worker nodes over Arrow Flight and Substrait (<code>queryflow-distributed</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/metrics">
    <div class="qf-card-title">Metrics, Catalog &amp; Governance</div>
    <p class="qf-card-desc">Run <code>EXPLAIN ANALYZE</code>, inspect <code>system.*</code> tables, enforce auth/quotas, and run alert rules (<code>queryflow-metrics</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/tracing">
    <div class="qf-card-title">Plan Tracing</div>
    <p class="qf-card-desc">Export per-operator query profiles as Graphviz DOT, Mermaid, Perfetto/Chrome Trace, and flamegraphs (<code>queryflow-tracing</code>).</p>
  </a>
  <a class="qf-card" href="/libraries/cli">
    <div class="qf-card-title">SQL CLI &amp; REPL</div>
    <p class="qf-card-desc">Run an interactive multiline SQL shell or embed multi-format table formatting in your app (<code>queryflow-cli</code>).</p>
  </a>
</div>

Also see [Foundation Shards](/libraries/foundation) if you need to configure cloud object-storage backends (`s3://`, `gs://`, `az://`) or use the underlying Arrow or SQL parser shards directly.
