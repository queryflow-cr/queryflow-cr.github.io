# Memory & Resource Lifetimes

QueryFlow stores columnar buffers in 64-byte aligned memory outside Crystal's Boehm GC, tracked by `Arrow::MemoryPool`. This prevents multi-gigabyte tables from triggering GC stop-the-world pauses and lets you enforce explicit byte budgets.

For everyday application code, stick to Crystal's block-scoped APIs (`Session.open`, `each_batch`, `with_batches`, `stream_typed`, and block-form `collect`) and cleanup happens automatically. This page explains the exact ownership rules so there are no surprises when you go deeper.

## Ownership Quick Reference

| API | Ownership & Cleanup Behavior |
|---|---|
| `QueryFlow::Session.open { |s| ... }` | Closes the session, releases session-owned tables, and trims cached memory slabs on block exit. |
| `session.register(...)` / `register_batches` / `register_owned` | Transfers batch/table ownership to the `Session` (released when the session closes). |
| `session.register_table(name, provider)` | Registers an external `TableProvider` without taking lifecycle ownership (close standalone tables separately). |
| `session.each_batch` / `df.each_batch` | Yields a temporary `Arrow::LeasedBatch`; released automatically before the next iteration. |
| `session.with_batches { |cursor| ... }` | Yields an `Arrow::BatchCursor` (`Iterator`); each `next` releases the previous lease, and block exit cleans up the stream. |
| `session.stream_typed(RowType, plan)` | Decodes rows into regular GC-managed Crystal structs and releases underlying batches automatically. |
| `session.collect(plan) { |batches| ... }` | Releases all collected batches automatically when the block exits. |
| `session.collect(plan)` *(non-block)* | **Returns owned `Array(Arrow::RecordBatch)`** — caller must call `batches.each(&.release)`. |
| `stream.each_batch` *(raw `RecordBatchStream`)* | **Yields owned `Arrow::RecordBatch`** — caller must release each batch. |
| `lease.take` / `lease.retain` | Converts a borrowed lease into an owned handle that the caller must release. |

<Info title="Peak memory while streaming">
`each_batch` and `with_batches` bound the **consumer** to holding one batch at a time. Operators inside the query itself—such as `GROUP BY`, `ORDER BY`, `JOIN`, in-memory tables, or buffered parallel partitions—still allocate memory according to the work they perform. Configure a memory limit and disk spilling if queries can exceed RAM (see [Configuration & Parallelism](/guide/configuration)).
</Info>

## Long-Lived Sessions

For short-lived scripts or request-scoped queries, prefer `Session.open`:

```crystal skip
QueryFlow::Session.open do |session|
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])
  puts session.sql_df("SELECT SUM(amount) AS total FROM sales").show
end
```

For long-running servers that share one `Session` across requests, construct `Session.new` and call `session.close` during graceful shutdown.

## Enforcing a Memory Budget

Wrap a session in a capped `Arrow::MemoryPool` to fail fast with `Arrow::MemoryLimitError` (aliased as `QueryFlow::MemoryLimitError`) if allocations exceed a ceiling:

```crystal
require "queryflow-engine"

Arrow::MemoryPool.open(limit_bytes: 256_i64 * 1024 * 1024) do |pool|
  env = QueryFlow::RuntimeEnv.new(memory_pool: pool)
  QueryFlow::Session.open(env) do |session|
    session.register("nums", n: (1_i64..1000_i64).to_a)
    puts session.sql_df("SELECT SUM(n) AS total FROM nums").show
  end
end
```

## Building Arrow Arrays Directly (`Arrow::Arena` & `Arrow::ColumnArray.from`)

When constructing multiple Arrow arrays or batches directly (for example, inside a custom `TableProvider` or `ScalarUDF`), use `Arrow::Arena.open` so every tracked handle is released in reverse order even if an exception is raised:

```crystal
require "queryflow-engine"

Arrow::Arena.open do |arena|
  prices = arena.array([10.0, 25.0, 15.0])
  batch  = arena.batch(region: ["east", "west", "east"], price: prices.to_a)
  puts "Built batch with #{batch.row_count} rows"
end
```

You can also convert any Crystal `Array(T)` into a columnar Arrow array via `Arrow::ColumnArray.from(values, pool: pool)` (block-scoped with `Arrow::ColumnArray.from(values, pool: pool) { |arr| ... }` for automatic cleanup).

## Standalone Extension Resources

Extension tables and tools allocated outside a `Session` provide matching `.open` block helpers—such as `LsmTable.open`, `TieredTable.open`, `IndexedTableProvider.open`, `FlatGroupTable.open`, `live_stream.each_frame`, and `QueryProfiler.profile { |r| ... }`—so their files, locks, and off-GC arenas are always cleaned up deterministically.

## Next Steps

- Learn how to enable multi-core parallelism and disk spilling in [Configuration & Parallelism](/guide/configuration).
- See how to handle `MemoryLimitError` and other errors in [Errors & Troubleshooting](/guide/errors).
