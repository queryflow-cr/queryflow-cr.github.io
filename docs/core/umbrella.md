# Umbrella Distribution (`queryflow`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/queryflow">queryflow-cr/queryflow</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>libsqlite3</code>, <code>pkg-config</code>, Rust (for Vortex)</div>
</div>

The `queryflow` umbrella shard is the batteries-included distribution of the entire QueryFlow ecosystem. A single `require "queryflow"` pulls in all 25 `queryflow-*` shards, the `arrow-cr/*` columnar/format/protocol libraries, `object-store-cr/*` cloud backends, and `sql-parser-cr/sql-parser`, plus provides:

1. **Automatic external format & `COPY TO` registration** on every `QueryFlow::Session` (`PARQUET`, `VORTEX`, `AVRO`, `ORC`)
2. **Embedded ADBC 1.1.0 driver & federated ADBC catalog/table providers** (`QueryFlow::ADBC::*`)
3. **Session-backed Arrow Flight & Arrow Flight SQL services** (`QueryFlow::Flight::*`)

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

## Auto-Registered Formats & `COPY TO`

When `queryflow` is required, `QueryFlow::Session` automatically wires `CREATE EXTERNAL TABLE ... STORED AS ...` and `COPY ... TO` writers for Parquet, Vortex, Avro, and ORC alongside CSV, NDJSON, and Arrow IPC:

```crystal
require "queryflow"

pool = Arrow::MemoryPool.new
session = QueryFlow::Session.new(QueryFlow::RuntimeEnv.new(memory_pool: pool))
session.register_builtin_functions

session.collect(session.sql(<<-SQL)).each(&.release)
  CREATE EXTERNAL TABLE sales
  STORED AS PARQUET
  LOCATION 'file:///data/sales.parquet'
SQL

batches = session.collect(session.sql(<<-SQL))
  SELECT region, SUM(amount) AS revenue
  FROM sales
  GROUP BY region
  ORDER BY revenue DESC
SQL
puts QueryFlow::CLI::TableFormatter.format(batches.first.schema, batches) unless batches.empty?
batches.each(&.release)
```

## Embedded ADBC 1.1.0

`QueryFlow::ADBC::LocalDriver` exposes a `QueryFlow::Session` through the standard **Arrow Database Connectivity (ADBC) 1.1.0** interface (`Arrow::ADBC::Driver`, `Database`, `Connection`, `Statement`). Under `-Dexecution_context`, queries executed through `LocalDriver` automatically use all CPU cores.

```crystal
require "queryflow"

driver = QueryFlow::ADBC::LocalDriver.new
db = driver.open
conn = db.connect

stmt = conn.new_statement
stmt.sql_query = "SELECT 1 + 2 AS answer"
result = stmt.execute_query
result.each_batch do |batch|
  puts "Rows: #{batch.row_count}"
  batch.release
end

stmt.close
conn.close
db.close
```

You can also bind an existing configured session to a URI using `LocalDriver.register_session("queryflow://main", session)` so callers opening that URI share the same catalogs and tables.

### Federating External ADBC Sources

In the opposite direction, `QueryFlow::ADBC::AdbcTableProvider`, `AdbcSchemaProvider`, and `AdbcCatalog` mount **any external ADBC driver** inside a `QueryFlow::Session` with SQL predicate pushdown (`AdbcSqlPushdown`):

```crystal
# Mount a single external ADBC table or an entire ADBC catalog into QueryFlow
catalog = QueryFlow::ADBC::AdbcCatalog.new(external_conn)
session.register_catalog("ext", catalog)

# Join external ADBC tables with local Parquet files or live streams!
plan = session.sql("SELECT * FROM ext.public.customers LIMIT 10")
```

## Arrow Flight & Flight SQL

Expose any `QueryFlow::Session` over gRPC using Apache Arrow Flight or Arrow Flight SQL (zero-copy columnar streaming over the wire, compatible with Python `pyarrow.flight`, DuckDB, JDBC/ODBC Flight SQL drivers, and BI tools):

- **`QueryFlow::Flight::QueryFlowFlightService`** — general Arrow Flight service (`get_flight_info`, `list_flights`, `do_get`, `do_put`, `do_action`, custom `register_action`).
- **`QueryFlow::Flight::FlightSqlService`** — full Flight SQL server supporting ad-hoc SQL queries, prepared statements (with parameter binding & expiration), catalog/schema/table metadata commands, and `CommandGetSqlInfo` with Flight SQL dense-union types.

```crystal
require "queryflow"

session = QueryFlow::Session.new
session.register_builtin_functions

flight_sql = QueryFlow::Flight::FlightSqlService.new(
  session,
  location_uri: "grpc://127.0.0.1:8815"
)
```

For reactive UI/streaming delta subscriptions over Flight, see [`queryflow-live-flight`](/libraries/live-flight).
