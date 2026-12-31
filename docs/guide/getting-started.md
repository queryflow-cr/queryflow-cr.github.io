# Getting Started

This guide walks through installing QueryFlow, running your first analytical and typed SQL queries, managing off-GC Arrow memory cleanly, and enabling multi-core execution.

## Prerequisites

- **Crystal `>= 1.22.0`** (with `Fiber::ExecutionContext` support for multi-core parallelism)
- **Native libraries** (depending on which shards you install):
  - `queryflow-common`: **no native dependencies**
  - `queryflow-engine`: `libssl-dev`, `libzstd-dev`, and `pkg-config`
  - Full umbrella `queryflow`: adds `libsqlite3-dev` (for SQLite federation via `queryflow-db-federation`)

::: tip macOS (Homebrew)
```bash
brew install zstd openssl@3 sqlite pkg-config
```
:::

::: tip Ubuntu / Debian
```bash
sudo apt-get install -y libzstd-dev libssl-dev libsqlite3-dev pkg-config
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

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  # Register an in-memory table directly from Crystal arrays (schema & types inferred)
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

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
end
```

Run it:

```bash
crystal run app.cr
```

## Scoped Memory Lifetimes

QueryFlow stores columnar data in off-GC, reference-counted `Arrow::AlignedBuffer` allocations tracked by `Arrow::MemoryPool`. This avoids Boehm GC pauses on large datasets and lets you enforce strict memory budgets (`Arrow::MemoryPool.open(limit_bytes: ...)`).

Every user-facing API uses Crystal's block-scoped lifetime model so buffers recycle deterministically back into `MemoryPool`'s slab cache with **no manual `.release` calls**:

- **Session-owned tables & pools:** `QueryFlow::Session.open` releases all tables registered via `session.register(...)` / `session.register_owned(...)` and trims cached slabs when the block exits.
- **Auto-releasing lazy batch streams:** `session.each_batch` / `df.each_batch` (and `with_batches` for full `Iterator` composability) stream lazily through `Arrow::BatchCursor`, releasing each batch *before* pulling the next to keep peak RAM bounded to a single batch:

```crystal
QueryFlow::Session.open do |session|
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  # Lazily stream one batch at a time (O(1) peak memory)
  session.each_batch("SELECT region, SUM(amount) FROM sales GROUP BY region") do |batch|
    puts "Batch with #{batch.row_count} rows"
  end

  # Or compose Crystal Iterator methods with guaranteed cleanup
  total_rows = session.with_batches("SELECT * FROM sales") { |cursor| cursor.sum(&.row_count) }

  # Or materialize all batches for a scope (auto-released on block exit)
  session.collect("SELECT * FROM sales") do |batches|
    puts "Collected #{batches.size} batch(es)"
  end
end
```

- **Composable Arrow expressions (`Arrow::Arena`):** When building or transforming multiple Arrow arrays/batches directly, `Arrow::Arena.open` releases every tracked handle in reverse order on block exit:

```crystal
Arrow::Arena.open do |arena|
  prices = arena.array([10.0, 25.0, 15.0])
  batch  = arena.batch(region: ["east", "west", "east"], price: prices.to_a)
  puts batch.row_count
end
```

- **Standalone tables & readers:** Long-lived resources outside a `Session` also provide `.open` blocks (`TieredTable.open`, `LsmTable.open`, `IndexedTableProvider.open`, `FlatGroupTable.open`) and streaming readers (`format.each_batch`, `live_stream.each_frame`, `QueryProfiler.profile { |r| ... }`).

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
