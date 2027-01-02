# Configuration & Parallelism

QueryFlow defaults to single-partition execution so simple embedded queries have minimal overhead. When you want multi-core query execution, `information_schema` metadata, external disk spilling, or query timeouts, configure `SessionConfig` and `RuntimeEnv`.

## Enabling Multi-Core Parallelism

Parallel execution requires **two** things:

1. **Compile with `-Dexecution_context`** so Crystal's multi-threaded `Fiber::ExecutionContext::Parallel` scheduler is enabled.
2. **Use `QueryFlow::RuntimeEnv.default_parallel`** (or set `target_partitions > 1` on `RuntimeEnv` / `SessionConfig`), because `RuntimeEnv.new` defaults `target_partitions` to `1`.

```crystal
require "queryflow-engine"

env = QueryFlow::RuntimeEnv.default_parallel
QueryFlow::Session.open(env) do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  puts session.sql_df(<<-SQL).show
    SELECT region, SUM(amount) AS revenue
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

Run with `-Dexecution_context` (and `--release` for production benchmarks):

```bash
crystal run --release -Dexecution_context app.cr
```

With `-Dexecution_context` and `target_partitions > 1`, scans, hash aggregates, joins, partitioned windows, `DISTINCT` aggregates, and set operations execute in parallel across hash-partitioned channels.

<Info title="Row ordering in parallel mode">
Just like standard SQL, row order is unspecified unless your query includes an explicit `ORDER BY`.
</Info>

## Configuring `SessionConfig`

Pass a `QueryFlow::SessionConfig` when opening a session to enable `information_schema`, tune batch sizes, or set defaults:

```crystal
require "queryflow-engine"

config = QueryFlow::SessionConfig.new(
  batch_size: 8_192,
  information_schema: true,
)

QueryFlow::Session.open(config: config) do |session|
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  puts session.sql_df("SELECT table_name FROM information_schema.tables").show
end
```

*(You can also enable `information_schema` on an existing session with `session.ensure_information_schema!`.)*

## Disk Spilling (`DiskManager` & `spill_memory_budget`)

To let large sorts spill sorted runs to temporary files on disk instead of failing with `MemoryLimitError`, configure **both** a `DiskManager` and a `spill_memory_budget` on `RuntimeEnv`:

```crystal
require "queryflow-engine"

disk_manager = QueryFlow::DiskManager.new("/tmp/queryflow-spill")
env = QueryFlow::RuntimeEnv.new(
  disk_manager: disk_manager,
  spill_memory_budget: 64_i64 * 1024 * 1024, # 64 MiB before spilling
)

QueryFlow::Session.open(env) do |session|
  session.register("nums", n: (1_i64..1000_i64).to_a.reverse)
  puts session.sql_df("SELECT n FROM nums ORDER BY n LIMIT 5").show
end
```

<Note title="Memory pool limit vs. spill budget">
`Arrow::MemoryPool.new(limit_bytes: ...)` enforces a hard ceiling that raises `MemoryLimitError` when reached. External spilling is triggered by `RuntimeEnv`'s `spill_memory_budget` together with a `DiskManager`.
</Note>

## Cancellation & Query Timeouts

Use `QueryFlow::CancellationToken` (or `ScopedCancellationToken`) to cancel long-running or unbounded queries cleanly across all worker fibers:

```crystal
require "queryflow-engine"

token = QueryFlow::CancellationToken.new
# Cancel from another fiber or on shutdown: token.cancel

QueryFlow::Session.open do |session|
  session.register("nums", n: [1_i64, 2_i64, 3_i64])
  plan = session.sql("SELECT SUM(n) AS total FROM nums")
  session.each_batch(plan, cancellation: token) do |batch|
    puts "Batch rows: #{batch.row_count}"
  end
end
```

Cancelled queries raise `QueryFlow::QueryCancelledError` (or `QueryFlow::QueryTimeoutError` on timeout) and release all in-flight batches.

## Next Steps

- Learn which exceptions QueryFlow raises and how to rescue them in [Errors & Troubleshooting](/guide/errors).
- Add your own Crystal functions or custom data sources in [Extending QueryFlow](/guide/extending).
