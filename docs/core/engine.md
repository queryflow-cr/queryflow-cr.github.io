# SQL & Streaming Engine (`queryflow-engine`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-engine</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/engine">queryflow-cr/engine</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-engine/">Symbol Reference →</a></div>
</div>

`queryflow-engine` is the core shard of QueryFlow. It provides `QueryFlow::Session`, the SQL planner and optimizer, the fluent `DataFrame` API, native file and lakehouse readers, typed row decoding, and unified batch + streaming execution.

*(New to QueryFlow? Start with [Getting Started](/guide/getting-started) and the step-by-step guides before using this reference.)*

## Installation

```yaml
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
```

```crystal
require "queryflow-engine"
```

## Quick Reference: Session

`QueryFlow::Session` manages registered catalogs, tables, object stores, UDFs, and query execution. Use `Session.open` for automatic resource cleanup:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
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

Key `Session` capabilities:
- **Configuration & parallelism:** Pass a `RuntimeEnv` (such as `QueryFlow::RuntimeEnv.default_parallel` under `-Dexecution_context`) and/or `SessionConfig` to `Session.open` / `Session.new`. See [Configuration & Parallelism](/guide/configuration).
- **Catalogs & `information_schema`:** `register_catalog`, `register_schema`, `register_table`, `deregister_table`. Enable `information_schema` (`tables`, `columns`, `schemata`) via `SessionConfig.new(information_schema: true)` or `session.ensure_information_schema!`.
- **SQL parsing & plan cache:** `session.dialect = ...` (ANSI, PostgreSQL, or Streaming dialect) and parameterized SQL plan caching (`clear_sql_plan_cache`, `param_plan_cache_hits`).
- **Execution methods:**
  - `session.sql(query)` — parses and returns a lazy `LogicalPlan`
  - `session.sql_df(query)` — parses and returns a lazy `DataFrame`
  - `session.each_batch(plan) { |batch| ... }` / `session.with_batches(plan) { |cursor| ... }` — auto-releasing lazy streaming
  - `session.collect(plan) { |batches| ... }` — scoped collection (auto-releases on block exit; non-block `session.collect(plan)` returns owned batches that the caller must `.release`)
  - `session.stream_typed(RowType, plan)` — compile-time typed row decoding
  - `session.execute_stream(plan)` — low-level `RecordBatchStream` for streaming views and custom sinks

## Registering Data Sources

### In-Memory Tables & Live Streams

```crystal
# From Crystal arrays (types inferred automatically)
session.register("orders", id: [1_i64, 2_i64], amount: [10.0, 25.0])

# From existing Arrow RecordBatches (transfers ownership to session)
session.register_batches("orders_raw", schema, [batch1, batch2])

# Unbounded streaming table backed by Channel(QueryFlow::StreamMessage)
ch = Channel(QueryFlow::StreamMessage).new(16)
session.register_stream("events", schema, ch)
```

*(If your table has a column named `name` or `schema`, pass a positional `NamedTuple`: `session.register("users", {name: ["Alice"], age: [30]})`.)*

### File Formats & Lakehouse Tables

| Method | Format / Catalog |
|---|---|
| `register_parquet(name, uri)` | Apache Parquet (row-group pruning + filter evaluation while decoding) |
| `register_vortex(name, uri)` | Vortex `.vortex` (projection + zone-map pruning + limit pushdown) |
| `register_orc(name, uri)` | Apache ORC (stripe statistics pruning) |
| `register_avro(name, uri)` | Apache Avro |
| `register_arrow_ipc(name, uri)` | Apache Arrow IPC / Feather v2 |
| `register_ipc(name, uri)` | QueryFlow QIPC format |
| `register_csv(name, uri, ...)` | Delimited CSV |
| `register_ndjson(name, uri, ...)` | Single-file newline-delimited JSON |
| `register_delta(name, uri, ...)` | Delta Lake table |
| `register_iceberg(name, uri, ...)` | Apache Iceberg v2 & REST Catalog |
| `register_ducklake(name, uri, ...)` | DuckLake catalog |

Register cloud stores with `session.register_object_store("s3", store)` (bare scheme name, without `://`). Export results with `write_csv`, `write_ipc`, `write_ndjson`, or SQL `COPY ... TO`. See [Querying Files & Cloud Storage](/guide/querying-files).

## DataFrame API

Use `session.dataframe("sales")` or `session.sql_df(...)` with `QueryFlow.col` and `QueryFlow.lit`:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  df = session.dataframe("sales")
    .filter(QueryFlow.col("amount") > QueryFlow.lit(10.0))
    .select_columns(:region, :amount)
    .sort("amount")
    .limit(50)

  puts df.show(20)
end
```

Supported `DataFrame` operations: `filter`, `project`, `select_columns`, `with_column`, `with_column_renamed`, `drop_columns`, `sort`, `distinct`, `limit`, `aggregate`, `join`, `cross_join`, `union`, `union_distinct`, `intersect`, `except`, `window`, `cache` / `release_cache`, `count`, `show`, `explain`, `each_batch`, `with_batches`, `collect`, `write_csv`, and `write_ipc`. See [SQL & DataFrames](/guide/sql-and-dataframes).

## Streaming SQL & `MaterializedView`

QueryFlow runs bounded and unbounded queries over the same pipeline, supporting `TUMBLE` / `HOP` event-time windows, `SymmetricHashJoinExec`, and `EMIT CHANGES` retractions.

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  schema = Arrow::Schema.new([
    Arrow::Field.new("region", Arrow::DataType::Utf8View, nullable: false),
    Arrow::Field.new("amount", Arrow::DataType::Float64, nullable: false),
  ])

  ch = Channel(QueryFlow::StreamMessage).new(8)
  session.register_stream("live_sales", schema, ch)

  spawn do
    pool = session.memory_pool
    batch = Arrow::RecordBatch.new(schema, [
      Arrow::Utf8ViewArray.from_values(["east", "east"], pool: pool),
      Arrow::Float64Array.from_values([10.0, 25.0], pool: pool),
    ] of Arrow::ColumnArray)
    ch.send(batch)
    ch.send(QueryFlow::EndOfStream.new)
  end

  plan = session.sql(<<-SQL)
    SELECT region, SUM(amount) AS total
    FROM live_sales
    GROUP BY region
    EMIT CHANGES
  SQL

  stream = session.execute_stream(plan)
  view = QueryFlow::MaterializedView.new(stream.schema)
  view.consume(stream)
  puts "Active groups: #{view.row_count}"
end
```

See the dedicated [Streaming & Live Queries](/streaming/) guide for step-by-step walkthroughs of retractions, unbounded streams, windows, and checkpointing.

## Compile-Time Typed Row Decoding

Declare row schemas at top-level (file/module) scope with `QueryFlow.define_schema`:

```crystal
require "queryflow-engine"

QueryFlow.define_schema SalesRow, region: String, total: Float64

QueryFlow::Session.open do |session|
  session.register("sales", region: ["east", "west", "east"], amount: [10.0, 25.0, 15.0])

  plan = session.sql("SELECT region, SUM(amount) AS total FROM sales GROUP BY region ORDER BY region")
  session.stream_typed(SalesRow, plan).each do |row|
    puts "#{row.region} => #{row.total}"
  end
end
```

## Extension Points

- **Custom data sources:** Include `QueryFlow::TableProvider` (implement `#schema` and `#scan`; `#boundedness` defaults to bounded; optionally implement `#supports_filter_pushdown`, `#statistics`, `#insert_batches`) and register via `session.register_table`.
- **Custom catalogs & schemas:** Include `QueryFlow::CatalogProvider` or `QueryFlow::SchemaProvider`.
- **Custom functions:** Register `ScalarUDF`, `AggregateUDF`, `WindowUDF`, or `TableFunction` via `register_udf`, `register_udaf`, `register_udwf`, and `register_udtf`.
- **Custom formats & `COPY TO` writers:** Register via `session.register_external_format` and `session.register_copy_writer`.

See [Extending QueryFlow](/guide/extending) for complete recipes.
