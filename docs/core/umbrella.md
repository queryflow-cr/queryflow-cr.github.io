# Full Distribution (`queryflow`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/queryflow">queryflow-cr/queryflow</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>libsqlite3</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow/">Symbol Reference →</a></div>
</div>

The `queryflow` umbrella shard bundles all 25 QueryFlow shards, Arrow formats, cloud object stores, and SQL parser behind a single `require "queryflow"`.

## When to Use the Umbrella vs. Individual Shards

- **Start with [`queryflow-engine`](/guide/getting-started) (+ `queryflow-functions`)** for most applications—it compiles ~40% faster, produces a smaller binary, and avoids pulling in `libsqlite3` and unused protocol/connector shards.
- **Choose the `queryflow` umbrella** when you want:
  1. **Automatic SQL external format & `COPY TO` registration** (`CREATE EXTERNAL TABLE ... STORED AS PARQUET|VORTEX|AVRO|ORC` and `COPY ... TO ... STORED AS ...`) on every `Session`.
  2. **Embedded [ADBC 1.1.0 driver & federation](/core/adbc)** (`QueryFlow::ADBC::*`).
  3. **Session-backed [Arrow Flight & Flight SQL](/core/flight-sql)** (`QueryFlow::Flight::*`).
  4. **All-in-one prototyping** with every ecosystem shard available immediately.

## Installation

```yaml
dependencies:
  queryflow:
    github: queryflow-cr/queryflow
    branch: main
```

```crystal
require "queryflow"
```

## Auto-Registered SQL Formats & `COPY TO`

In core `queryflow-engine`, you register Parquet/Vortex/ORC/Avro files from Crystal (`session.register_parquet(...)`). When `require "queryflow"` is loaded, those formats are also wired automatically into SQL `CREATE EXTERNAL TABLE ... STORED AS ...` and `COPY ... TO ...`:

```crystal
require "queryflow"

QueryFlow::Session.open do |session|
  session.register_builtin_functions

  # Create a sample dataset and export it to Parquet via SQL COPY TO
  session.register("seed_sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )
  session.each_batch(<<-SQL) { }
    COPY (SELECT * FROM seed_sales)
    TO 'file:///tmp/queryflow_umbrella_sales.parquet'
    STORED AS PARQUET
  SQL

  # Register it back via SQL DDL
  session.each_batch(<<-SQL) { }
    CREATE EXTERNAL TABLE sales
    STORED AS PARQUET
    LOCATION 'file:///tmp/queryflow_umbrella_sales.parquet'
  SQL

  puts session.sql_df(<<-SQL).show
    SELECT region, SUM(amount) AS revenue
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

## Connectivity Shipped in the Umbrella

- **[ADBC 1.1.0 Driver & Federation](/core/adbc)** — expose a `QueryFlow::Session` over ADBC 1.1.0 or mount external ADBC catalogs with SQL predicate pushdown.
- **[Arrow Flight & Flight SQL](/core/flight-sql)** — serve zero-copy columnar gRPC queries for `pyarrow.flight`, JDBC/ODBC Flight SQL drivers, and BI tools.
