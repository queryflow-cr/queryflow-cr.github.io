# How Queries Work

You don't need to know database internals to use QueryFlow well, but understanding the five steps between registering data and reading results makes everything else click—especially lazy evaluation, optimization, and streaming.

## The Application-Level Lifecycle

```text
Crystal arrays, files, or live streams
                 │
                 ▼
       QueryFlow::Session          (registers named tables & functions)
                 │
                 ▼
        SQL or DataFrame           (builds a lazy LogicalPlan)
                 │
                 ▼
      Optimize & Plan              (pushes down filters, prunes unused columns)
                 │
                 ▼
     Execute & Read Results        (show / stream_typed / each_batch / collect)
```

### 1. Register sources on a `Session`
A `QueryFlow::Session` acts as your query context. Calling `session.register(...)`, `session.register_csv(...)`, `session.register_parquet(...)`, or `session.register_stream(...)` binds a data source to a table name.

Registration is lightweight—for Parquet or CSV files, QueryFlow inspects metadata/schema without loading the entire file into memory.

### 2. Describe transformations lazily
Both `session.sql("SELECT ...")` and `session.dataframe("sales").filter(...)` produce a **logical plan** (or a `DataFrame` wrapping one). **No rows are read yet.**

This lets you compose filters, projections, joins, and limits freely—and inspect the query plan with `df.explain` before running it.

### 3. Automatic optimization before execution
When you execute a query, QueryFlow's optimizer rewrites the plan automatically:
- **Projection pruning:** If a Parquet file has 50 columns and your query selects 2, only those 2 columns are read.
- **Filter pushdown:** `WHERE` predicates are pushed into Parquet/Vortex/ORC readers (and federated databases) so non-matching row groups are skipped completely.
- **TopK & constant folding:** `ORDER BY ... LIMIT N` uses a bounded TopK heap instead of sorting the entire table.

### 4. Pull results as batches or typed rows
Execution starts only when you call a consuming method:
- **`df.show`** — prints a formatted ASCII preview.
- **`session.stream_typed(RowType, plan)`** — decodes rows into compile-time typed Crystal structs.
- **`session.each_batch(plan) { |batch| ... }`** — processes one columnar batch at a time and releases it before pulling the next.
- **`session.collect(plan) { |batches| ... }`** — gathers all batches for the duration of a block, then releases them.

### 5. Bounded vs. unbounded tables
For files and in-memory arrays, the table is **bounded**: the query reads to the end and finishes. For live channels, Kafka, or CDC feeds, the table is **unbounded**: the exact same SQL engine keeps running as new events arrive and emits incremental updates or windowed summaries.

<Info title="Want to go deeper?">
If you are writing custom operators, tuning query plans, or contributing to QueryFlow, see the full [Architecture & Execution](/core/architecture) reference for logical/physical optimizer passes, Arrow `Utf8View` layouts, `SelectionVector`s, and `StreamMessage` protocols.
</Info>

## Next Steps

- Deciding which shards your project actually needs? Read [Choosing Shards](/guide/choosing-shards).
- Ready to query CSV, Parquet, and cloud buckets? Continue to [Querying Files & Cloud Storage](/guide/querying-files).
