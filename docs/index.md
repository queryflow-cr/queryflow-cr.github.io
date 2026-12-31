---
layout: home

hero:
  name: QueryFlow
  text: Columnar SQL & Streaming Database Framework in Crystal
  tagline: Embed a vectorized SQL engine, build continuous streaming pipelines with EMIT CHANGES, or compose a full distributed database from 25 modular shards.
  image:
    src: /logo.svg
    alt: QueryFlow
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: Core Engine
      link: /core/engine
    - theme: alt
      text: Explore All 25 Libraries
      link: /libraries/
    - theme: alt
      text: GitHub
      link: https://github.com/queryflow-cr/queryflow

features:
  - title: Streaming-First, Analytical Built In
    details: Every operator streams RecordBatches, Watermarks, and CheckpointBarriers. Batch analytics is simply a bounded stream; continuous SQL uses TUMBLE/HOP windows and EMIT CHANGES retractions.
  - title: Off-GC Apache Arrow Foundation
    details: 64-byte aligned, reference-counted columnar buffers live outside Boehm GC with exact byte-level accounting via Arrow::MemoryPool and zero-copy Arrow C Data interchange.
  - title: Multi-Core Partitioned Execution
    details: Built for Crystal's Fiber::ExecutionContext with bounded-channel backpressure, shared-nothing per-partition hash tables, and selective Parquet/Vortex/ORC predicate pruning.
  - title: Modular Like Apache DataFusion
    details: Pull in the batteries-included queryflow umbrella shard or cherry-pick individual shards for LSM storage, HNSW vector search, FTS, geospatial, Kafka, NATS, Postgres wire, PromQL, or distributed execution.
---

<div class="qf-section">
  <h2>What is QueryFlow for?</h2>
  <p class="qf-lead">
    QueryFlow is the Crystal counterpart to Apache DataFusion combined with a streaming SQL runtime. Use it to embed fast analytical queries inside a Crystal service, process live Kafka/NATS/CDC/OTLP streams with incremental materialized views, or assemble your own specialized database, lakehouse query node, or observability backend.
  </p>
</div>

<div class="qf-section">
  <h2>Layered Architecture</h2>
  <p class="qf-lead">
    Start with just the core engine or compose any combination of storage engines, specialized indexes, streaming connectors, and wire protocols.
  </p>

  <div class="qf-arch">
    <div class="qf-layer">
      <div class="qf-layer-label">Protocols &amp; Interfaces</div>
      <div class="qf-chips">
        <a class="qf-chip" href="/libraries/pg">PostgreSQL Wire v3</a>
        <a class="qf-chip" href="/core/umbrella#arrow-flight--flight-sql">Arrow Flight &amp; Flight SQL</a>
        <a class="qf-chip" href="/core/umbrella#embedded-adbc-110">ADBC 1.1.0</a>
        <a class="qf-chip" href="/libraries/http-api">HTTP / SSE / WebSocket</a>
        <a class="qf-chip" href="/libraries/live-flight">LiveFrame Flight</a>
        <a class="qf-chip" href="/libraries/cli">Interactive SQL CLI</a>
      </div>
    </div>

    <div class="qf-layer">
      <div class="qf-layer-label">Query Engine &amp; Languages</div>
      <div class="qf-chips">
        <a class="qf-chip" href="/core/engine">SQL &amp; Streaming Engine</a>
        <a class="qf-chip" href="/core/functions">Functions &amp; Sketches</a>
        <a class="qf-chip" href="/libraries/promql">PromQL Engine</a>
        <a class="qf-chip" href="/libraries/substrait">Substrait Plans</a>
        <a class="qf-chip" href="/libraries/metrics">EXPLAIN ANALYZE &amp; Metrics</a>
        <a class="qf-chip" href="/libraries/tracing">OTel Plan Tracing</a>
      </div>
    </div>

    <div class="qf-layer">
      <div class="qf-layer-label">Distribution &amp; Connectors</div>
      <div class="qf-chips">
        <a class="qf-chip" href="/libraries/distributed">Distributed Execution</a>
        <a class="qf-chip" href="/libraries/cluster">SWIM Gossip Cluster</a>
        <a class="qf-chip" href="/libraries/connectors">NDJSON &amp; Debezium CDC</a>
        <a class="qf-chip" href="/libraries/kafka">Kafka / Redpanda</a>
        <a class="qf-chip" href="/libraries/nats">NATS &amp; JetStream</a>
        <a class="qf-chip" href="/libraries/db-federation">SQLite &amp; Postgres Federation</a>
        <a class="qf-chip" href="/libraries/otel">OpenTelemetry OTLP</a>
      </div>
    </div>

    <div class="qf-layer">
      <div class="qf-layer-label">Storage &amp; Indexing</div>
      <div class="qf-chips">
        <a class="qf-chip" href="/libraries/lsm">WAL + LSM Storage</a>
        <a class="qf-chip" href="/libraries/tiered-storage">Hot / Cold Tiered Storage</a>
        <a class="qf-chip" href="/libraries/bloom">Split-Block Bloom Filters</a>
        <a class="qf-chip" href="/libraries/vector">HNSW Vector Search</a>
        <a class="qf-chip" href="/libraries/search">BM25 Full-Text Search</a>
        <a class="qf-chip" href="/libraries/geo">Geospatial &amp; R-Tree</a>
      </div>
    </div>

    <div class="qf-layer">
      <div class="qf-layer-label">Columnar Foundation</div>
      <div class="qf-chips">
        <a class="qf-chip" href="/core/common">queryflow-common</a>
        <a class="qf-chip" href="/libraries/foundation">Arrow / Parquet / Vortex / IPC / Avro / ORC</a>
        <a class="qf-chip" href="/libraries/foundation#lakehouse-table-formats">Delta / Iceberg / DuckLake</a>
        <a class="qf-chip" href="/libraries/foundation#cloud-object-storage">S3 / GCS / Azure ObjectStore</a>
      </div>
    </div>
  </div>
</div>

<div class="qf-section">
  <h2>Quick Taste</h2>
  <p class="qf-lead">
    Query Parquet, Vortex, Iceberg, Delta, or live streams in a few lines of idiomatic Crystal.
  </p>

```crystal
require "queryflow"

pool = Arrow::MemoryPool.new
session = QueryFlow::Session.new(QueryFlow::RuntimeEnv.new(memory_pool: pool))
session.register_builtin_functions

# Query local files or S3/GCS/Azure via object-store
session.register_parquet("sales", "file:///data/sales.parquet")

plan = session.sql(<<-SQL)
  SELECT region, SUM(amount) AS revenue, COUNT(*) AS orders
  FROM sales
  WHERE region IS NOT NULL
  GROUP BY region
  ORDER BY revenue DESC
SQL

batches = session.collect(plan)
puts QueryFlow::CLI::TableFormatter.format(plan.schema, batches)
batches.each(&.release)
```
</div>

<div class="qf-section">
  <h2>Core &amp; Library Guides</h2>
  <p class="qf-lead">
    Dive straight into the core runtime or jump to any specialized shard.
  </p>

  <div class="qf-grid">
    <a class="qf-card" href="/core/umbrella">
      <div class="qf-card-title">queryflow <span class="qf-card-badge">Core</span></div>
      <p class="qf-card-desc">Batteries-included distribution, auto-registered formats, ADBC 1.1.0 driver, and Arrow Flight SQL service.</p>
    </a>
    <a class="qf-card" href="/core/common">
      <div class="qf-card-title">queryflow-common <span class="qf-card-badge">Core</span></div>
      <p class="qf-card-desc">Errors, ChangelogOp Z-set weights, ScalarValue, TableReference, and off-GC FlatGroupTable.</p>
    </a>
    <a class="qf-card" href="/core/engine">
      <div class="qf-card-title">queryflow-engine <span class="qf-card-badge">Core</span></div>
      <p class="qf-card-desc">SQL planner, DataFrame API, optimizers, streaming EMIT CHANGES, MaterializedView, and lakehouse I/O.</p>
    </a>
    <a class="qf-card" href="/core/functions">
      <div class="qf-card-title">queryflow-functions <span class="qf-card-badge">Core</span></div>
      <p class="qf-card-desc">Vectorized SQL UDFs (Variant, JSON, strings, time, crypto, observability) plus HyperLogLog &amp; T-Digest.</p>
    </a>
    <a class="qf-card" href="/libraries/lsm">
      <div class="qf-card-title">Storage &amp; Indexing <span class="qf-card-badge">6 shards</span></div>
      <p class="qf-card-desc">Embedded WAL/LSM, hot/cold tiered Parquet storage, split-block Bloom filters, HNSW vectors, BM25 FTS, and R-Tree geo.</p>
    </a>
    <a class="qf-card" href="/libraries/connectors">
      <div class="qf-card-title">Connectors &amp; Federation <span class="qf-card-badge">5 shards</span></div>
      <p class="qf-card-desc">NDJSON/Debezium CDC/SSE/WS, Kafka/Redpanda, NATS/JetStream, SQLite/Postgres pushdown, and OTLP ingestion.</p>
    </a>
    <a class="qf-card" href="/libraries/pg">
      <div class="qf-card-title">Protocols &amp; Languages <span class="qf-card-badge">5 shards</span></div>
      <p class="qf-card-desc">PostgreSQL Wire v3 server &amp; client, HTTP/SSE/WS API, reactive LiveFrame Flight, PromQL, and Substrait.</p>
    </a>
    <a class="qf-card" href="/libraries/cluster">
      <div class="qf-card-title">Clustering &amp; Observability <span class="qf-card-badge">5 shards</span></div>
      <p class="qf-card-desc">SWIM gossip cluster, distributed Arrow Flight execution, EXPLAIN ANALYZE metrics, plan tracing, and SQL REPL CLI.</p>
    </a>
  </div>
</div>
