# Arrow Flight & Flight SQL

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Provided by:</strong> <code>queryflow</code> (umbrella)</div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/queryflow">queryflow-cr/queryflow</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>libsqlite3</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow/">Symbol Reference →</a></div>
</div>

**What this adds:** Exposes a `QueryFlow::Session` over gRPC using Apache Arrow Flight and Arrow Flight SQL for zero-copy columnar streaming to Python (`pyarrow.flight`), DuckDB, JDBC/ODBC Flight SQL drivers, and BI tools.

**When you don't need it:**
- For PostgreSQL clients (`psql`, `psycopg`, `pg`), use [`queryflow-pg`](/libraries/pg).
- For JSON/CSV/SSE over standard HTTP, use [`queryflow-http-api`](/libraries/http-api).
- For reactive live-delta UI subscriptions over Flight, use [`queryflow-live-flight`](/libraries/live-flight).

## Installation

```yaml
dependencies:
  queryflow:
    github: queryflow-cr/queryflow
    branch: main
```

## Flight & Flight SQL Services

The umbrella provides two session-backed service implementations:

- **`QueryFlow::Flight::QueryFlowFlightService`** — general Arrow Flight service (`get_flight_info`, `list_flights`, `do_get`, `do_put`, `do_action`, plus custom `register_action`).
- **`QueryFlow::Flight::FlightSqlService`** — Flight SQL server supporting ad-hoc SQL queries, prepared statements (with parameter binding and expiration), catalog/schema/table metadata commands, and `CommandGetSqlInfo`.

### Constructing a Flight SQL Service

```crystal
require "queryflow"

QueryFlow::Session.open do |session|
  session.register_builtin_functions
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  flight_sql = QueryFlow::Flight::FlightSqlService.new(
    session,
    location_uri: "grpc://127.0.0.1:8815",
  )

  puts "Configured Flight SQL service (#{flight_sql.class})"
end
```

::: note Service construction vs. network listener
`FlightSqlService.new` constructs the Flight SQL request handler backed by `session`. Attach it to an `Arrow::Flight::Server` (from `arrow-flight`) and keep the server running in a long-lived process when accepting remote gRPC clients.
:::

## Related Documentation

- [Full Distribution (`queryflow`)](/core/umbrella)
- [Live Flight (`queryflow-live-flight`)](/libraries/live-flight)
- [Distributed Execution (`queryflow-distributed`)](/libraries/distributed)
