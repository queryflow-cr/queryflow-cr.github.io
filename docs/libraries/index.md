# Additional Libraries

Beyond the four [Core](/core/umbrella) shards (`queryflow`, `queryflow-common`, `queryflow-engine`, `queryflow-functions`), QueryFlow ships **21 modular libraries** that you can combine independently to assemble exactly the storage engines, indexes, connectors, wire protocols, clustering, and observability tools your system needs.

## Storage & Indexing

<div class="qf-grid">
  <a class="qf-card" href="/libraries/lsm">
    <div class="qf-card-title">queryflow-lsm <span class="qf-card-badge">Storage</span></div>
    <p class="qf-card-desc">Embedded pure-Crystal WAL + LSM-Tree storage engine, SQL-queryable LsmTable, and durable LsmStateStore.</p>
  </a>
  <a class="qf-card" href="/libraries/tiered-storage">
    <div class="qf-card-title">queryflow-tiered-storage <span class="qf-card-badge">Storage</span></div>
    <p class="qf-card-desc">Hot BatchChain + ObjectStore WAL + cold Parquet with co-located Bloom/Trigram skip indexes and compaction.</p>
  </a>
  <a class="qf-card" href="/libraries/bloom">
    <div class="qf-card-title">queryflow-bloom <span class="qf-card-badge">Index</span></div>
    <p class="qf-card-desc">Cache-line-aligned Split-Block Bloom Filters, dynamic join predicate transfer, and pluggable IndexProvider.</p>
  </a>
  <a class="qf-card" href="/libraries/vector">
    <div class="qf-card-title">queryflow-vector <span class="qf-card-badge">Index</span></div>
    <p class="qf-card-desc">Vector similarity kernels (Cosine, L2, Dot, L1), multi-layer HNSW ANN index, and vectorized SQL UDFs.</p>
  </a>
  <a class="qf-card" href="/libraries/search">
    <div class="qf-card-title">queryflow-search <span class="qf-card-badge">Index</span></div>
    <p class="qf-card-desc">Full-text inverted index, BM25 ranking, tokenizers/analyzers, and SQL FTS functions.</p>
  </a>
  <a class="qf-card" href="/libraries/geo">
    <div class="qf-card-title">queryflow-geo <span class="qf-card-badge">Index</span></div>
    <p class="qf-card-desc">Geometries (Point/LineString/Polygon), WKT/GeoJSON, Geohash, generic R-Tree spatial index, and ST_* UDFs.</p>
  </a>
</div>

## Connectors & Federation

<div class="qf-grid">
  <a class="qf-card" href="/libraries/connectors">
    <div class="qf-card-title">queryflow-connectors <span class="qf-card-badge">Streaming</span></div>
    <p class="qf-card-desc">Zero-dependency NDJSON, Debezium CDC to ChangelogOp, HTTP SSE, and WebSocket connectors.</p>
  </a>
  <a class="qf-card" href="/libraries/kafka">
    <div class="qf-card-title">queryflow-kafka <span class="qf-card-badge">Broker</span></div>
    <p class="qf-card-desc">Pure-Crystal Kafka / Redpanda binary protocol client, streaming TableProvider source, and RecordBatchStream sink.</p>
  </a>
  <a class="qf-card" href="/libraries/nats">
    <div class="qf-card-title">queryflow-nats <span class="qf-card-badge">Broker</span></div>
    <p class="qf-card-desc">NATS and JetStream streaming source and sink connectors for continuous SQL pipelines.</p>
  </a>
  <a class="qf-card" href="/libraries/db-federation">
    <div class="qf-card-title">queryflow-db-federation <span class="qf-card-badge">Federation</span></div>
    <p class="qf-card-desc">Federated SQLite and PostgreSQL TableProviders with projection, filter, and limit pushdown.</p>
  </a>
  <a class="qf-card" href="/libraries/otel">
    <div class="qf-card-title">queryflow-otel <span class="qf-card-badge">Telemetry</span></div>
    <p class="qf-card-desc">OpenTelemetry OTLP (Protobuf &amp; JSON) streaming ingestion into SQL tables and OTLP/Prometheus export.</p>
  </a>
</div>

## Protocols, APIs & Languages

<div class="qf-grid">
  <a class="qf-card" href="/libraries/pg">
    <div class="qf-card-title">queryflow-pg <span class="qf-card-badge">Protocol</span></div>
    <p class="qf-card-desc">Pure-Crystal PostgreSQL Wire Protocol v3 server and client for psql, BI tools, and standard Postgres drivers.</p>
  </a>
  <a class="qf-card" href="/libraries/http-api">
    <div class="qf-card-title">queryflow-http-api <span class="qf-card-badge">API</span></div>
    <p class="qf-card-desc">HTTP, SSE, and WebSocket SQL &amp; PromQL server supporting JSON, NDJSON, CSV, Arrow IPC, and /metrics.</p>
  </a>
  <a class="qf-card" href="/libraries/live-flight">
    <div class="qf-card-title">queryflow-live-flight <span class="qf-card-badge">Reactive</span></div>
    <p class="qf-card-desc">Reactive LiveFrame streaming protocol over Arrow Flight with ViewDelta strategies and scatter-gather.</p>
  </a>
  <a class="qf-card" href="/libraries/promql">
    <div class="qf-card-title">queryflow-promql <span class="qf-card-badge">Language</span></div>
    <p class="qf-card-desc">Standalone PromQL parser, O(S+T) engine, LogicalPlanner, and Prometheus HTTP Query API.</p>
  </a>
  <a class="qf-card" href="/libraries/substrait">
    <div class="qf-card-title">queryflow-substrait <span class="qf-card-badge">Interchange</span></div>
    <p class="qf-card-desc">Substrait Protobuf LogicalPlan serializer and deserializer for cross-engine and distributed plan transport.</p>
  </a>
</div>

## Clustering, Distribution & Observability

<div class="qf-grid">
  <a class="qf-card" href="/libraries/cluster">
    <div class="qf-card-title">queryflow-cluster <span class="qf-card-badge">Cluster</span></div>
    <p class="qf-card-desc">SWIM gossip membership, failure detection, peer KV state, seed discovery, and leaderless ownership election.</p>
  </a>
  <a class="qf-card" href="/libraries/distributed">
    <div class="qf-card-title">queryflow-distributed <span class="qf-card-badge">Distributed</span></div>
    <p class="qf-card-desc">Multi-node distributed query planning and stage execution over Arrow Flight and Substrait.</p>
  </a>
  <a class="qf-card" href="/libraries/metrics">
    <div class="qf-card-title">queryflow-metrics <span class="qf-card-badge">Observability</span></div>
    <p class="qf-card-desc">Per-operator execution metrics, EXPLAIN ANALYZE instrumentation, QueryRegistry, and system.* catalog.</p>
  </a>
  <a class="qf-card" href="/libraries/tracing">
    <div class="qf-card-title">queryflow-tracing <span class="qf-card-badge">Observability</span></div>
    <p class="qf-card-desc">OTel ExecutionPlan span tracing plus Graphviz DOT, Mermaid, Chrome Trace, and Flamegraph exporters.</p>
  </a>
  <a class="qf-card" href="/libraries/cli">
    <div class="qf-card-title">queryflow-cli <span class="qf-card-badge">Tooling</span></div>
    <p class="qf-card-desc">Interactive multiline SQL REPL, TableFormatter, live MaterializedView renderer, and queryflow binary.</p>
  </a>
</div>

Also see [Foundation Shards](/libraries/foundation) for the companion `arrow-cr/*`, `object-store-cr/*`, and `sql-parser-cr/sql-parser` libraries that QueryFlow builds on.
