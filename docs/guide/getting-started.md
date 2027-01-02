# Getting Started

This guide takes you from zero to a working Crystal program that queries in-memory data, reads a CSV file with the exact same SQL, and decodes results into typed Crystal structs.

## Prerequisites

- **Crystal `>= 1.22.0`**
- **Native libraries for `queryflow-engine`:** `libzstd`, `libssl` (OpenSSL), and `pkg-config`

<Tip title="macOS (Homebrew)">
```bash
brew install zstd openssl@3 pkg-config
```
</Tip>

<Tip title="Ubuntu / Debian">
```bash
sudo apt-get install -y libzstd-dev libssl-dev pkg-config
```
</Tip>

*(Optional extension shards may have additional native requirements—for example, SQLite federation requires `libsqlite3`. Those are listed on each extension's own page.)*

## Installation

Add `queryflow-engine` and `queryflow-functions` to your `shard.yml`:

```yaml
dependencies:
  queryflow-engine:
    github: queryflow-cr/engine
    branch: main
  queryflow-functions:
    github: queryflow-cr/functions
    branch: main
```

Then install dependencies:

```bash
shards install
```

<Info title="Why these two shards?">
`queryflow-engine` provides SQL, DataFrames, file readers, and streaming execution. `queryflow-functions` adds standard SQL scalar functions such as `UPPER`, `LOWER`, `DATE_TRUNC`, `SHA256`, and JSON helpers. If you want to explore the entire ecosystem in one install instead, see [Choosing Shards](/guide/choosing-shards).
</Info>

## Step 1: Your First Query

Create `app.cr`:

```crystal
require "queryflow-engine"
require "queryflow-functions"

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  # Register Crystal arrays as a SQL table (types are inferred automatically)
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  puts session.sql_df(<<-SQL).show
    SELECT
      UPPER(region) AS region,
      SUM(amount) AS revenue,
      COUNT(*) AS orders
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

Run it:

```bash
crystal run app.cr
```

```text title="Output"
+--------+---------+--------+
| region | revenue | orders |
+--------+---------+--------+
| NORTH  | 40.0    | 1      |
| EAST   | 25.0    | 2      |
| WEST   | 25.0    | 1      |
+--------+---------+--------+
```

What just happened:
1. **`Session.open`** creates a scoped query session and automatically releases its tables and buffers when the block exits.
2. **`register_builtin_functions`** loads standard SQL scalar functions like `UPPER` from `queryflow-functions`.
3. **`session.register`** turns named Crystal arrays into a columnar table named `"sales"`.
4. **`sql_df(...).show`** plans, optimizes, and executes the SQL query, then formats the result as an ASCII table.

<Tip title="Column names `name` or `schema`">
Because `session.register` itself takes `name` and optional `schema` parameters, pass columns as an explicit `NamedTuple` whenever your table has a column named `name` or `schema`:

```crystal skip
session.register("users", {name: ["Alice", "Bob"], score: [95, 88]})
```
</Tip>

## Step 2: Query a Local CSV File with the Same SQL

Now create a small `sales.csv` file in the same directory:

```text title="sales.csv"
region,amount
east,10.0
west,25.0
east,15.0
north,40.0
```

Replace the `session.register(...)` call with `session.register_csv(...)` and keep the SQL completely unchanged:

```crystal
require "queryflow-engine"
require "queryflow-functions"

QueryFlow::Session.open do |session|
  session.register_builtin_functions
  session.register_csv("sales", "sales.csv")

  puts session.sql_df(<<-SQL).show
    SELECT
      UPPER(region) AS region,
      SUM(amount) AS revenue,
      COUNT(*) AS orders
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

It produces the exact same output table. Swapping `register_csv` for `register_parquet("sales", "sales.parquet")` or `register_ndjson("sales", "sales.ndjson")` works the same way—your query stays identical regardless of where the data lives.

## Step 3: Decode into Typed Crystal Structs

Instead of printing a table, most applications want typed Crystal objects. Declare a row schema at **top-level (file) scope** with `QueryFlow.define_schema`, then iterate with `session.stream_typed`:

```crystal
require "queryflow-engine"
require "queryflow-functions"

# Must be declared at top level (Crystal forbids declaring types inside a block/method)
QueryFlow.define_schema RegionSummary, region: String, revenue: Float64, orders: Int64

QueryFlow::Session.open do |session|
  session.register_builtin_functions
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  plan = session.sql(<<-SQL)
    SELECT
      UPPER(region) AS region,
      SUM(amount) AS revenue,
      COUNT(*) AS orders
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
NORTH: $40.0 (1 orders)
EAST: $25.0 (2 orders)
WEST: $25.0 (1 orders)
```

## A Quick Note on Memory Cleanup

QueryFlow stores table data in off-GC columnar buffers so large datasets don't trigger Boehm GC pauses. Stick to `Session.open` and scoped result methods (`show`, `stream_typed`, `each_batch`, or block-form `collect { |batches| ... }`), and QueryFlow cleans up those buffers automatically when each block exits.

If you stream batches with `each_batch`, a yielded batch is valid only for the current iteration—copy any values you need to keep past the block. See [Memory & Resource Lifetimes](/guide/memory-and-lifetimes) when you need fine-grained memory limits or lower-level batch APIs.

## Next Steps

- Learn the full lifecycle of a query in [How Queries Work](/guide/how-it-works).
- Read Parquet, globs, and cloud storage in [Querying Files & Cloud Storage](/guide/querying-files).
- Compare SQL and the fluent DataFrame API in [SQL & DataFrames](/guide/sql-and-dataframes).
- Ready to process live events? Jump to [Your First Live Query](/streaming/).
