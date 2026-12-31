# PostgreSQL Wire Protocol (`queryflow-pg`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-pg</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/pg">queryflow-cr/pg</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/Qard/pgwire.cr"><code>Qard/pgwire.cr</code></a>, <code>queryflow-metrics</code></div>
</div>

`queryflow-pg` implements a pure-Crystal **PostgreSQL Wire Protocol v3.0 server**, dynamic `pg_catalog` compatibility layer, and wire client—so `psql`, `libpq`, JDBC, Python `psycopg`, Crystal `crystal-pg`, and BI tools can query any `QueryFlow::Session` directly.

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

## Capabilities

- **PostgreSQL v3.0 Server (`QueryFlow::PG::Server`):**
  - Multi-fiber TCP/TLS server with SSL/TLS negotiation and hot-reloadable TLS contexts (`ReloadableTlsContext`)
  - Simple Query and Extended Query (`Parse`, `Bind`, `Describe`, `Execute`, `Sync`) protocols with SQL parameter binding (`$1..$n`) and portal pagination
  - Query cancellation and per-connection statement timeouts
  - Multi-tenant `SessionProvider` / `QueryExecutor` hooks plus `QueryFlow::Security::AuthProvider`, `QuotaEnforcer`, and `UsageMeter`
- **Dynamic `pg_catalog` & `information_schema` (`QueryFlow::PG::PgCatalog`):**
  - Virtual `pg_tables`, `pg_namespace`, `pg_class`, `pg_attribute`, `pg_type`, `pg_am`, `pg_roles`, `pg_collation`, `pg_database`, and `information_schema.*` tables so `psql` meta-commands (`\dt`, `\dn`, `\d`) and ORM/BI drivers introspect schemas cleanly.
- **Built-in Wire Client (`QueryFlow::PG::WireClient`):**
  - Pure-Crystal PostgreSQL v3 client for programmatic queries and integration testing.

## Quick Example

```crystal
require "queryflow-pg"

session = QueryFlow::Session.new
server = QueryFlow::PG::Server.new(session, host: "127.0.0.1", port: 5433)
server.start

# Connect with psql: psql -h 127.0.0.1 -p 5433
# Or use the built-in pure-Crystal WireClient:
client = QueryFlow::PG::WireClient.connect("127.0.0.1", server.port, ssl_negotiate: false)
cols, rows = client.simple_query("SELECT 1 + 1 AS two")
puts "#{cols} => #{rows}"

client.close
server.stop
```
