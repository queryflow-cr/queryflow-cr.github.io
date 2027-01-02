# Reading Results & Typed Rows

QueryFlow gives you four ways to consume query results depending on whether you want quick inspection, idiomatic Crystal structs, streaming batches, or materialized Arrow data.

## 1. Quick Inspection with `show`

For CLIs, notebooks, and debugging, `df.show` executes the query and formats up to 20 rows (configurable via `df.show(50)`) as an ASCII table:

```crystal skip
puts session.sql_df("SELECT region, SUM(amount) AS revenue FROM sales GROUP BY region").show
```

## 2. Typed Crystal Structs (`define_schema` + `stream_typed`)

For application code, `QueryFlow.define_schema` generates a typed Crystal struct that decodes columns directly from Arrow batches—no manual array downcasting or index math:

```crystal
require "queryflow-engine"

# Declare schemas at top level (Crystal forbids type declarations inside blocks/methods)
QueryFlow.define_schema RegionSummary, region: String, revenue: Float64, orders: Int64

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  plan = session.sql(<<-SQL)
    SELECT region, SUM(amount) AS revenue, COUNT(*) AS orders
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL

  session.stream_typed(RegionSummary, plan).each do |row|
    puts "#{row.region}: $#{row.revenue} (#{row.orders} orders)"
  end
end
```

```text title="Output"
north: $40.0 (1 orders)
east: $25.0 (2 orders)
west: $25.0 (1 orders)
```

Use nilable Crystal types (such as `String?` or `Float64?`) for columns that can contain SQL `NULL` values.

<Tip title="Why `define_schema` must be at top level">
`QueryFlow.define_schema` expands into a Crystal `module` and `struct` declaration. Crystal only allows type definitions at file or module scope, never inside a method or `Session.open do ... end` block.
</Tip>

## 3. Streaming Columnar Batches (`each_batch` & `with_batches`)

When processing large results without loading all rows at once—or when working directly with Arrow columns—use `each_batch` or `with_batches`:

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  # Stream one batch at a time; each batch is released automatically after the block
  session.each_batch("SELECT region, amount FROM sales WHERE amount >= 15.0") do |batch|
    regions = batch["region"].as(Arrow::Utf8ViewArray)
    amounts = batch["amount"].as(Arrow::Float64Array)
    batch.row_count.times do |i|
      puts "#{regions[i]} => #{amounts[i]}"
    end
  end

  # Or compose Crystal Iterator methods with guaranteed cleanup via with_batches
  total_rows = session.with_batches("SELECT * FROM sales") do |cursor|
    cursor.sum(&.row_count)
  end
  puts "Total rows: #{total_rows}"
end
```

<Warning title="Borrowed batch leases">
Each batch yielded by `each_batch` (or pulled from `with_batches`) is valid only until the next iteration. Copy any values you need to keep after the loop, or call `batch.take` / `batch.retain` if you intentionally want an owned handle (see [Memory & Resource Lifetimes](/guide/memory-and-lifetimes)).
</Warning>

## 4. Scoped Collection (`collect { |batches| ... }`)

If you need all result batches available simultaneously (for example, to count total batches or pass them to a formatter), use the **block form** of `session.collect`:

```crystal skip
session.collect("SELECT * FROM sales ORDER BY amount DESC") do |batches|
  puts "Materialized #{batches.size} batch(es), #{batches.sum(&.row_count)} rows"
end
```

Every batch in `batches` is released automatically when the block exits.

## Next Steps

- Understand exactly what QueryFlow frees automatically (and when you own a handle) in [Memory & Resource Lifetimes](/guide/memory-and-lifetimes).
- Tune multi-core parallelism and disk spilling in [Configuration & Parallelism](/guide/configuration).
