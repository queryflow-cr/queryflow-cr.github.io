# SQL & DataFrames

QueryFlow supports two first-class ways to build queries over the exact same engine: **SQL strings** and the fluent **`DataFrame` API**. Both compile to the same `LogicalPlan`, run through the exact same optimizer, and can be freely mixed.

## Side-by-Side Comparison

Given the same `sales` table:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  # SQL style
  sql_df = session.sql_df(<<-SQL)
    SELECT region, amount
    FROM sales
    WHERE amount > 10.0
    ORDER BY amount DESC, region
    LIMIT 50
  SQL

  # Equivalent DataFrame style
  api_df = session.dataframe("sales")
    .filter(QueryFlow.col("amount") > 10.0)
    .select_columns(:region, :amount)
    .sort(QueryFlow::SortExpr.new(QueryFlow.col("amount"), asc: false))
    .limit(50)

  puts api_df.show
end
```

```text title="Output"
+--------+--------+
| region | amount |
+--------+--------+
| north  | 40.0   |
| west   | 25.0   |
| east   | 15.0   |
+--------+--------+
```

## When to Choose Which

- **Use SQL** for complex joins, window functions, CTEs (`WITH`), ad-hoc user queries, or anything where SQL is already the clearest way to express the logic.
- **Use `DataFrame`** when you are assembling queries dynamically in Crystal (conditional filters, programmatic column selection, reusable query fragments) without concatenating SQL strings.
- **Mix both:** Start with `session.sql_df("SELECT ...")` and chain `.filter(...)`, `.limit(...)`, `.explain`, or `.show` on the result.

## Aggregations with DataFrames

Use `QueryFlow.col(...)` expression helpers (`.sum`, `.count`, `.min`, `.max`, `.avg`, `.alias`) with `.aggregate(group_by, aggs)`:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  summary = session.dataframe("sales")
    .aggregate(
      ["region"],
      [
        QueryFlow.col("amount").sum.alias("revenue"),
        QueryFlow.col("amount").count.alias("orders"),
      ],
    )
    .sort(QueryFlow::SortExpr.new(QueryFlow.col("revenue"), asc: false))

  puts summary.show
end
```

## Joins (SQL and DataFrame)

Joins work across any combination of registered tables—for example, joining an in-memory Crystal array with a CSV or Parquet file:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region_id: [1_i64, 2_i64, 1_i64],
    amount: [10.0, 25.0, 15.0],
  )
  session.register("regions",
    id: [1_i64, 2_i64],
    label: ["East Coast", "West Coast"],
  )

  # SQL JOIN
  puts session.sql_df(<<-SQL).show
    SELECT r.label, SUM(s.amount) AS revenue
    FROM sales s
    INNER JOIN regions r ON s.region_id = r.id
    GROUP BY r.label
    ORDER BY revenue DESC, r.label
  SQL

  # DataFrame JOIN
  joined = session.dataframe("sales")
    .join(session.dataframe("regions"), on: [{"region_id", "id"}])
    .select_columns(:label, :amount)
  puts joined.show
end
```

## Lazy Execution & Inspecting Plans

Transformations on `DataFrame` (`.filter`, `.select_columns`, `.with_column`, `.aggregate`, `.join`, `.sort`, `.limit`, `.distinct`, `.union`) are **lazy**—they only build a `LogicalPlan`.

Execution starts only when you call an action:
- `.show(limit = 20)` — formats rows as an ASCII table string
- `.count` — returns total row count
- `.each_batch { |batch| ... }` / `.with_batches { |cursor| ... }` — streams batches lazily
- `.collect { |batches| ... }` — materializes batches inside a scoped block
- `.write_csv(path)` / `.write_ipc(path)` — writes output to disk

To inspect how QueryFlow optimizes your query before or alongside running it, print `df.explain`:

```crystal skip
puts session.dataframe("sales")
  .filter(QueryFlow.col("amount") > 10.0)
  .select_columns(:region, :amount)
  .explain
```

## Next Steps

- Learn all ways to read query results safely in [Reading Results & Typed Rows](/guide/reading-results).
- See the full `DataFrame` and `Session` method list in the [SQL & Streaming Engine Reference](/core/engine).
