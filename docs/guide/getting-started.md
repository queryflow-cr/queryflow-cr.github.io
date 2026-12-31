# Getting Started

This guide walks through installing QueryFlow, running your first analytical and typed SQL queries, managing off-GC Arrow memory cleanly, and enabling multi-core execution.

## Prerequisites

- **Crystal `>= 1.22.0`** (with `Fiber::ExecutionContext` support for multi-core parallelism)
- **Native libraries** (depending on which shards you install):
  - `queryflow-common`: **no native dependencies**
  - `queryflow-engine`: `libssl-dev`, `libzstd-dev`, `pkg-config`, and a Rust toolchain (`cargo`/`rustc`) for `arrow-vortex`'s static `pco_shim` (built automatically by `postinstall`)
  - Full umbrella `queryflow`: adds `libsqlite3-dev` (for SQLite federation via `queryflow-db-federation`)

::: tip macOS (Homebrew)
```bash
brew install zstd openssl@3 sqlite pkg-config rust
```
:::

::: tip Ubuntu / Debian
```bash
sudo apt-get install -y libzstd-dev libssl-dev libsqlite3-dev pkg-config cargo
```
:::

## Installation

### Option A: Batteries-included umbrella shard

Add `queryflow` to your `shard.yml` to pull in all 25 QueryFlow shards plus Arrow formats, cloud object stores, ADBC, and Flight SQL under a single `require "queryflow"`:

```yaml
dependencies:
  queryflow:
    github: queryflow-cr/queryflow
    branch: main
```

### Option B: Minimal core engine only

If you only need SQL, DataFrames, and built-in functions without extra connectors or wire servers:

```yaml
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
  queryflow-functions:
    github: queryflow-cr/functions
    branch: main
```

Then run:

```bash
shards install
```

## Your First Query

Create `app.cr`:

```crystal
require "queryflow-engine"
require "queryflow-functions"

pool = Arrow::MemoryPool.new
session = QueryFlow::Session.new(QueryFlow::RuntimeEnv.new(memory_pool: pool))
session.register_builtin_functions

# Build an in-memory Arrow RecordBatch
schema = Arrow::Schema.new([
  Arrow::Field.new("region", Arrow::DataType.utf8_view, nullable: false),
  Arrow::Field.new("amount", Arrow::DataType.float64, nullable: false),
])

batch = Arrow::RecordBatch.new(schema, [
  Arrow::Utf8ViewArray.from_values(["east", "west", "east", "north"], pool: pool),
  Arrow::Float64Array.from_values([10.0, 25.0, 15.0, 40.0], pool: pool),
] of Arrow::ColumnArray)

session.register_batches("sales", schema, [batch])

# Run SQL and decode into a compile-time typed Crystal struct
QueryFlow.define_schema RegionSummary, region: String, revenue: Float64, orders: Int64

plan = session.sql(<<-SQL)
  SELECT
    UPPER(region) AS region,
    SUM(amount) AS revenue,
    COUNT(*) AS orders
  FROM sales
  GROUP BY region
  ORDER BY revenue DESC
SQL

session.stream_typed(RegionSummary, plan).each do |row|
  puts "#{row.region}: $#{row.revenue} (#{row.orders} orders)"
end
```

Run it:

```bash
crystal run app.cr
```

## Memory Pool Hygiene

QueryFlow keeps columnar data in off-GC, reference-counted `Arrow::AlignedBuffer` allocations tracked by `Arrow::MemoryPool`. This avoids Boehm GC pauses on large datasets and lets you enforce strict memory budgets (`Arrow::MemoryPool.new(limit_bytes: ...)`).

When you call `session.collect(plan)` directly, **always release the returned `RecordBatch`es** once you are done reading them:

```crystal
batches = session.collect(plan)
begin
  batches.each do |b|
    puts "Batch with #{b.row_count} rows"
  end
ensure
  batches.each(&.release)
end
```

When using `session.stream_typed(...)`, QueryFlow manages and releases each batch automatically as the stream advances.

## Enabling Multi-Core Parallelism

Compile or run with `-Dexecution_context` to enable parallel execution across CPU cores via Crystal's `Fiber::ExecutionContext`:

```bash
crystal run --release -Dexecution_context app.cr
```

With `-Dexecution_context` and `target_partitions > 1`, scans, hash aggregates, joins, partitioned windows, `DISTINCT` aggregates, and set operations execute in parallel across hash-partitioned channels.

::: info Ordering in parallel mode
Just like standard SQL, row order is unspecified unless your query includes an explicit `ORDER BY`.
:::

## Querying External Files & Lakehouses

With `queryflow-engine` (or the umbrella `queryflow`), registering external datasets is one call:

```crystal
session.register_parquet("events", "file:///data/events.parquet")
session.register_vortex("metrics", "file:///data/metrics.vortex")
session.register_csv("users", "file:///data/users.csv")
session.register_ndjson("logs", "file:///data/logs.ndjson")
session.register_delta("orders", "file:///data/delta_orders")
session.register_iceberg("warehouse", "file:///data/iceberg_table")
```

To query files on S3, GCS, or Azure, register the matching `object-store-*` backend on `session.register_object_store("s3", store)` — see [Foundation Shards](/libraries/foundation).
