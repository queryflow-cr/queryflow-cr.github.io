# PostgreSQL Wire Server (`queryflow-pg`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-pg</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/pg">queryflow-cr/pg</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>queryflow-metrics</code>, <a href="https://github.com/Qard/pgwire.cr"><code>Qard/pgwire.cr</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-pg/">Symbol Reference →</a></div>
</div>

**What this adds:** Exposes any `QueryFlow::Session` over **PostgreSQL Wire Protocol v3.0** so `psql`, `libpq`, JDBC, Python `psycopg`, Crystal `crystal-pg`, and BI tools can query your Crystal application directly.

**When you don't need it:**
- If you want QueryFlow to *query an existing PostgreSQL database*, use [`queryflow-db-federation`](/libraries/db-federation) instead (client vs. server).
- If you only need JSON/CSV/SSE over HTTP, use [`queryflow-http-api`](/libraries/http-api).

## Installation

```yaml
dependencies:
  queryflow-pg:
    github: queryflow-cr/pg
    branch: main
```

```crystal
require "queryflow-pg"
```

## First Working Example (In-Process Smoke Test)

This starts a PostgreSQL wire server on an ephemeral port and queries it with the built-in `WireClient`:

```crystal
require "queryflow-pg"

QueryFlow::Session.open do |session|
  session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  server = QueryFlow::PG::Server.new(session, host: "127.0.0.1", port: 0)
  server.start
  begin
    client = QueryFlow::PG::WireClient.connect("127.0.0.1", server.port, ssl_negotiate: false)
    begin
      cols, rows = client.simple_query("SELECT region, amount FROM sales ORDER BY amount DESC")
      puts "Columns: #{cols}"
      puts "Rows: #{rows}"
    ensure
      client.close
    end
  ensure
    server.stop
  end
end
```

Expected output:

```text
Columns: ["region", "amount"]
Rows: [["west", "25.0"], ["east", "10.0"]]
```

## Serving `psql` & External Clients

To connect with `psql -h 127.0.0.1 -p 5433`, bind a fixed port and keep the server running until shutdown (for example, with `sleep` or a signal handler):

```crystal
server = QueryFlow::PG::Server.new(session, host: "127.0.0.1", port: 5433)
server.start
puts "Connect with: psql -h 127.0.0.1 -p #{server.port}"
sleep
```

## Capabilities

- **PostgreSQL v3.0 Server (`QueryFlow::PG::Server`):**
  - Multi-fiber TCP/TLS server with SSL/TLS negotiation and hot-reloadable TLS contexts (`ReloadableTlsContext`)
  - Simple Query and Extended Query (`Parse`, `Bind`, `Describe`, `Execute`, `Sync`) protocols with `$1..$n` parameter binding and portal pagination
  - Query cancellation, per-connection statement timeouts, and multi-tenant `SessionProvider` / `AuthProvider` / `QuotaEnforcer` hooks
- **Dynamic `pg_catalog` & `information_schema` (`QueryFlow::PG::PgCatalog`):** Virtual `pg_tables`, `pg_namespace`, `pg_class`, `pg_attribute`, `pg_type`, `pg_am`, `pg_roles`, `pg_collation`, `pg_database`, and `information_schema.*` tables for `psql` (`\dt`, `\dn`, `\d`) and BI tool introspection.
- **Built-in Wire Client (`QueryFlow::PG::WireClient`):** Pure-Crystal PostgreSQL v3 client for programmatic queries and tests.

## Related Documentation

- [SQLite & PostgreSQL Federation (`queryflow-db-federation`)](/libraries/db-federation)
- [HTTP / SSE / WebSocket API (`queryflow-http-api`)](/libraries/http-api)
- [Arrow Flight & Flight SQL](/core/flight-sql)
