# HTTP, SSE & WebSocket API (`queryflow-http-api`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-http-api</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/http-api">queryflow-cr/http-api</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code>, Rust (for Vortex)</div>
</div>

`queryflow-http-api` provides a production HTTP, Server-Sent Events (SSE), and WebSocket gateway over a `QueryFlow::Session`—supporting multi-format SQL responses, live `EMIT CHANGES` delta streaming, Prometheus `/metrics`, and PromQL / Remote-Write endpoints.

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

## Endpoints

| Endpoint | Description |
|---|---|
| `POST /v1/sql` | Execute SQL queries with content negotiation for **JSON**, **NDJSON**, **CSV**, and **Apache Arrow IPC Stream** (`arrow-ipc`), with bounded body/decompression limits and configurable timeouts. |
| `GET /v1/stream` | Stream continuous SQL queries and `EMIT CHANGES` changelog deltas (`+I`/`-U`/`+U`/`-D`) over **Server-Sent Events (SSE)** with cursor resume and automatic keepalives. |
| `GET /v1/ws` | Bidirectional **WebSocket** streaming SQL endpoint with clean cancellation on client disconnect. |
| `GET /v1/tables` | Inspect registered tables and schemas. |
| `GET /health` & `GET /metrics` | Health checks and Prometheus metrics exposition via `QueryFlow::Metrics::QueryRegistry`. |
| `/api/v1/{query,query_range,labels,series,write}` | PromQL query endpoints and Prometheus Remote-Write ingestion (via `queryflow-otel`). |

## Security & Governance

`QueryFlow::HttpApi::Server` supports:
- Built-in Bearer token authentication (`auth_token:`) or pluggable `QueryFlow::Security::AuthProvider`
- Per-tenant `QuotaEnforcer` and `UsageMeter`
- Optional TLS (`OpenSSL::SSL::Context::Server`)

## Quick Example

```crystal
require "queryflow-http-api"

session = QueryFlow::Session.new
server = QueryFlow::HttpApi::Server.new(
  session,
  host: "127.0.0.1",
  port: 8080,
  auth_token: ENV["QUERYFLOW_API_TOKEN"]?,
)

bound_port = server.start
puts "QueryFlow HTTP/SSE/WS API listening on http://127.0.0.1:#{bound_port}"

# Query via curl:
# curl -X POST http://127.0.0.1:8080/v1/sql -d 'SELECT 1 + 1 AS answer'

server.stop
```
