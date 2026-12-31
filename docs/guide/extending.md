---
next: false
---

# Extending QueryFlow

You can extend `queryflow-engine` directly in Crystal without modifying the engine—most commonly by adding custom SQL functions (UDFs) or plugging in your own data source (`TableProvider`).

## Writing a Custom Scalar UDF

Register vectorized functions on a `Session` with `session.register_udf`. Your block receives the evaluated argument columns (`Array(Arrow::ColumnArray)`) and the active `Arrow::MemoryPool`, and returns a new `Arrow::ColumnArray`:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("items",
    item: ["book", "pen", "lamp"],
    price: [20.0, 5.0, 40.0],
  )

  # Register a vectorized 10% tax function
  session.register_udf("with_tax", returns: Arrow::DataType::Float64) do |args, pool|
    Arrow::Kernels.mul_scalar(args[0].as(Arrow::Float64Array), 1.1, pool)
  end

  puts session.sql_df(<<-SQL).show
    SELECT item, price, with_tax(price) AS total
    FROM items
    ORDER BY price
  SQL
end
```

Expected output:

```text
+------+-------+-------+
| item | price | total |
+------+-------+-------+
| pen  | 5.0   | 5.5   |
| book | 20.0  | 22.0  |
| lamp | 40.0  | 44.0  |
+------+-------+-------+
```

For aggregate, window, and table-valued functions, `Session` also supports `register_udaf` (`AggregateUDF`), `register_udwf` (`WindowUDF`), and `register_udtf` (`TableFunction`).

## Writing a Custom `TableProvider`

Include `QueryFlow::TableProvider` to expose any Crystal data source—an in-memory cache, REST API, or custom file format—as a SQL table. Only two methods are required:

- **`#schema : Arrow::Schema`** — describes the table's columns and types.
- **`#scan(projection, filters, limit) : QueryFlow::ExecutionPlan`** — returns an execution plan yielding batches.

(`#boundedness` defaults to `Boundedness::Bounded`; override it to return `Boundedness::Unbounded` for streaming sources. Optionally override `#supports_filter_pushdown`, `#statistics`, or `#insert_batches`.)

```crystal
require "queryflow-engine"

class RangeTable
  include QueryFlow::TableProvider

  def initialize(@count : Int64)
  end

  def schema : Arrow::Schema
    Arrow::Schema.new([
      Arrow::Field.new("n", Arrow::DataType::Int64, nullable: false),
    ])
  end

  def scan(
    projection : Array(Int32)?,
    filters : Array(QueryFlow::LogicalExpr),
    fetch : Int64?,
  ) : QueryFlow::ExecutionPlan
    max = fetch ? Math.min(@count, fetch) : @count
    values = Array(Int64).new(max.to_i32) { |i| i.to_i64 + 1_i64 }
    arr = Arrow::Int64Array.from_values(values)
    batch = Arrow::RecordBatch.new(schema, [arr] of Arrow::ColumnArray)
    QueryFlow::Physical::MemorySourceExec.new(schema, [batch], projection: projection, fetch: fetch)
  end
end

QueryFlow::Session.open do |session|
  session.register_table("numbers", RangeTable.new(5_i64))
  puts session.sql_df("SELECT n, n * n AS squared FROM numbers").show
end
```

## Other Extension Points

- **Catalogs & schemas:** Include `QueryFlow::CatalogProvider` or `QueryFlow::SchemaProvider` and register with `session.register_catalog` / `session.register_schema`.
- **External formats & `COPY TO`:** Register custom `STORED AS ...` handlers via `session.register_external_format` and `session.register_copy_writer`.
- **Building standalone ecosystem shards:** If you are authoring a reusable connector or index shard that shouldn't depend on the full SQL engine, depend on [`queryflow-common`](/core/common).

## Where to Go Next

You now know the core QueryFlow workflow. Pick the branch that matches your project:

<div class="qf-grid">
  <a class="qf-card" href="/streaming/">
    <div class="qf-card-title">Streaming &amp; Live Queries</div>
    <p class="qf-card-desc">Run continuous SQL over live event streams, incremental retractions, windows, and materialized views.</p>
  </a>
  <a class="qf-card" href="/core/engine">
    <div class="qf-card-title">Core Reference</div>
    <p class="qf-card-desc">Browse the Session, DataFrame, built-in functions, ADBC, Flight SQL, and engine architecture reference.</p>
  </a>
  <a class="qf-card" href="/libraries/">
    <div class="qf-card-title">Extensions Catalogue</div>
    <p class="qf-card-desc">Opt into persistent storage, vector/text/geo search, Kafka/NATS/CDC, Postgres wire, HTTP API, or clustering.</p>
  </a>
</div>
