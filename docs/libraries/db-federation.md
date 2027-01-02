# SQLite & PostgreSQL Federation (`queryflow-db-federation`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-db-federation</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/db-federation">queryflow-cr/db-federation</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>crystal-db</code>, <code>crystal-sqlite3</code>, <code>will/crystal-pg</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libsqlite3</code>, <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-db-federation/">Symbol Reference →</a></div>
</div>

**What this adds:** Mounts existing SQLite and PostgreSQL databases as QueryFlow tables, schemas, or catalogs with **whole-subplan SQL pushdown**—so you can join OLTP tables directly with Parquet files or in-memory tables.

**When you don't need it:**
- If you want external `psql` or BI clients to connect *to* QueryFlow, use [`queryflow-pg`](/libraries/pg) instead (server vs. client).
- If you want embedded QueryFlow-native storage on disk without SQLite, see [`queryflow-lsm`](/libraries/lsm).

## Installation

```yaml
dependencies:
  queryflow-db-federation:
    github: queryflow-cr/db-federation
    branch: main
```

```crystal
require "queryflow-db-federation"
```

## First Working Example

This self-contained example creates an in-memory SQLite database, enables federation pushdown, and runs a SQL aggregation across it:

```crystal
require "queryflow-db-federation"

DB.open("sqlite3://%3Amemory%3A?max_pool_size=1&initial_pool_size=1") do |db|
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, spend REAL)")
  db.exec("INSERT INTO users VALUES (1, 'alice', 42.5), (2, 'bob', 15.0)")

  QueryFlow::Session.open do |session|
    session.enable_federation_pushdown
    session.register_sqlite("users", db, "users")

    puts session.sql_df(<<-SQL).show
      SELECT name, SUM(spend) AS total
      FROM users
      GROUP BY name
      ORDER BY total DESC, name
    SQL
  end
end
```

Expected output:

```text
+-------+-------+
| name  | total |
+-------+-------+
| alice | 42.5  |
| bob   | 15.0  |
+-------+-------+
```

*(Note: setting `max_pool_size=1&initial_pool_size=1` ensures SQLite's `:memory:` database stays on a single connection.)*

## Session Registration Methods

| Method | Purpose |
|---|---|
| `session.register_sqlite(name, db, table_name)` | Register a single SQLite table (`SqliteTable`) |
| `session.register_postgres(name, db, table_name)` | Register a single PostgreSQL table (`PostgresTable`) |
| `session.register_sqlite_query(name, db, sql)` | Register a custom SQLite query as a table |
| `session.register_postgres_query(name, db, sql)` | Register a custom PostgreSQL query as a table |
| `session.register_sqlite_schema` / `register_sqlite_catalog` | Auto-discover all SQLite tables and views |
| `session.register_postgres_schema` / `register_postgres_catalog` | Auto-discover all PostgreSQL tables and views |
| `session.enable_federation_pushdown` | Enable `FederationOptimizerRule` for whole-subplan pushdown |

## What Gets Pushed Down

`FederationOptimizerRule` collapses eligible subplans targeting the same database into a single parameterized remote SQL query (`?` for SQLite, `$1..$n` for PostgreSQL):
- Projections and `WHERE` filters
- Aggregates (`GROUP BY`, `COUNT`, `SUM`, `MIN`, `MAX`, `AVG`, `HAVING`)
- Same-source joins (when tables share a `source_id`, such as tables from one registered catalog)
- `ORDER BY`, `DISTINCT`, and `LIMIT` / `OFFSET`

## Related Documentation

- [PostgreSQL Wire Server (`queryflow-pg`)](/libraries/pg)
- [ADBC 1.1.0 Driver & Federation](/core/adbc)
