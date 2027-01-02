# HTTP, SSE & WebSocket API (`queryflow-http-api`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-http-api</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/http-api">queryflow-cr/http-api</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-metrics</code>, <code>queryflow-connectors</code>, <code>queryflow-otel</code>, <code>arrow-ipc</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-http-api/">Symbol Reference →</a></div>
</div>

**What this adds:** Exposes a `QueryFlow::Session` over HTTP, Server-Sent Events (SSE), and WebSockets with content negotiation for JSON, NDJSON, CSV, and Arrow IPC—plus `/metrics` and PromQL endpoints.

**When you don't need it:**
- If you want `psql` or JDBC/ODBC Postgres clients to connect, use [`queryflow-pg`](/libraries/pg).
- If you want zero-copy gRPC columnar streaming for Python/BI tools, use [Arrow Flight SQL](/core/flight-sql) or [`queryflow-live-flight`](/libraries/live-flight).

## Installation

```yaml
dependencies:
  queryflow-http-api:
    github: queryflow-cr/http-api
    branch: main
```

```crystal
require "queryflow-http-api"
```

## First Working Example

This starts the HTTP server on an ephemeral port, sends an in-process `HTTP::Client.post` request to `/v1/sql`, prints the JSON response, and shuts down cleanly:

```crystal
require "http/client"
require "queryflow-http-api"

QueryFlow::Session.open do |session|
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  server = QueryFlow::HttpApi::Server.new(
    session,
    host: "127.0.0.1",
    port: 0,
  )

  bound_port = server.start
  begin
    resp = HTTP::Client.post(
      "http://127.0.0.1:#{bound_port}/v1/sql",
      body: "SELECT region, amount FROM sales ORDER BY amount DESC",
    )
    puts "HTTP #{resp.status_code}: #{resp.body}"
  ensure
    server.stop
  end
end
```

For a long-running service you query with `curl`, bind a fixed port (e.g. `port: 8080`) and keep the process alive (`sleep` or signal handler). If you configure `auth_token:`, include `-H "Authorization: Bearer $QUERYFLOW_API_TOKEN"` on requests.

## Endpoints

| Endpoint | Description |
|---|---|
| `POST /v1/sql` | Execute SQL with content negotiation for **JSON**, **NDJSON**, **CSV**, and **Apache Arrow IPC Stream** (`arrow-ipc`), bounded body/decompression limits, and timeouts. |
| `GET /v1/stream` | Stream continuous SQL and `EMIT CHANGES` changelog deltas (`+I`/`-U`/`+U`/`-D`) over **Server-Sent Events (SSE)** with cursor resume and keepalives. |
| `GET /v1/ws` | Bidirectional **WebSocket** streaming SQL endpoint with cancellation on client disconnect. |
| `GET /v1/tables` | Inspect registered tables and schemas. |
| `GET /health` & `GET /metrics` | Health checks and Prometheus metrics via `QueryFlow::Metrics::QueryRegistry`. |
| `/api/v1/{query,query_range,labels,series,write}` | PromQL query endpoints and Prometheus Remote-Write ingestion. |

::: note Optional Remote-Write prerequisite
`POST /api/v1/write` returns **HTTP 503** unless the server is constructed with an `OtelIngestHub` (from [`queryflow-otel`](/libraries/otel)).
:::

## Security & Governance

`QueryFlow::HttpApi::Server` integrates with [`queryflow-metrics`](/libraries/metrics) governance primitives:
- Built-in Bearer token auth (`auth_token:`) or custom `QueryFlow::Security::AuthProvider`
- Per-tenant `QuotaEnforcer` and `UsageMeter`
- Optional TLS (`OpenSSL::SSL::Context::Server`)

## Related Documentation

- [PostgreSQL Wire Server (`queryflow-pg`)](/libraries/pg)
- [OpenTelemetry OTLP (`queryflow-otel`)](/libraries/otel)
- [Metrics, Catalog & Governance (`queryflow-metrics`)](/libraries/metrics)
