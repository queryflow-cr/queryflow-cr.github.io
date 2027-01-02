# ADBC 1.1.0 Driver & Federation

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Provided by:</strong> <code>queryflow</code> (umbrella)</div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/queryflow">queryflow-cr/queryflow</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>libsqlite3</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow/">Symbol Reference →</a></div>
</div>

**What this adds:** Exposes any `QueryFlow::Session` through the standard **Arrow Database Connectivity (ADBC) 1.1.0** driver interface, and lets QueryFlow federate queries against external ADBC drivers with SQL predicate pushdown.

**When you don't need it:** If you are querying QueryFlow directly from Crystal, use `QueryFlow::Session` from [`queryflow-engine`](/core/engine) directly.

## Installation

```yaml
dependencies:
  queryflow:
    github: queryflow-cr/queryflow
    branch: main
```

## Embedded ADBC 1.1.0 Driver

`QueryFlow::ADBC::LocalDriver` implements `Arrow::ADBC::Driver`, `Database`, `Connection`, and `Statement`. Under `-Dexecution_context`, queries run through `LocalDriver` automatically use parallel execution.

```crystal
require "queryflow"

driver = QueryFlow::ADBC::LocalDriver.new
db = driver.open
conn = db.connect
stmt = conn.new_statement

begin
  stmt.sql_query = "SELECT 1 + 2 AS answer"
  result = stmt.execute_query
  result.stream.each_leased_batch do |batch|
    col = batch["answer"].as(Arrow::Int64Array)
    puts "Answer: #{col[0]}"
  end
ensure
  stmt.close
  conn.close
  db.close
end
```

Expected output:

```text
Answer: 3
```

You can also bind an existing configured `QueryFlow::Session` to a URI so callers opening that URI share its registered tables and catalogs:

```crystal
QueryFlow::ADBC::LocalDriver.register_session("queryflow://main", session)
```

## Federating External ADBC Sources

In the reverse direction, `QueryFlow::ADBC::AdbcTableProvider`, `AdbcSchemaProvider`, and `AdbcCatalog` mount an external ADBC connection inside a `QueryFlow::Session` with SQL predicate pushdown (`AdbcSqlPushdown`):

```crystal
# Mount an external ADBC connection's catalog into QueryFlow
catalog = QueryFlow::ADBC::AdbcCatalog.new(external_conn)
session.register_catalog("ext", catalog)

# Join external ADBC tables with local Parquet files or in-memory tables
puts session.sql_df("SELECT * FROM ext.public.customers LIMIT 10").show
```

## Related Documentation

- [Full Distribution (`queryflow`)](/core/umbrella)
- [SQLite & PostgreSQL Federation (`queryflow-db-federation`)](/libraries/db-federation)
- [Arrow Flight & Flight SQL](/core/flight-sql)
