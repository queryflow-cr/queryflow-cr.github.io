# SQLite & PostgreSQL Federation (`queryflow-db-federation`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-db-federation</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/db-federation">queryflow-cr/db-federation</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libsqlite3</code>, <code>libssl</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <code>crystal-db</code>, <code>crystal-sqlite3</code>, <code>will/crystal-pg</code></div>
</div>

`queryflow-db-federation` mounts external SQLite and PostgreSQL databases as QueryFlow tables, schemas, and catalogs with **whole-subplan SQL pushdown**—letting you join live OLTP tables with Parquet/Vortex data lakes or streaming connectors inside a single SQL query.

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

## Session Registration Methods

| Method | Purpose |
|---|---|
| `session.register_sqlite(name, db, table_name)` | Register a single SQLite table (`SqliteTable`) |
| `session.register_postgres(name, db, table_name)` | Register a single PostgreSQL table (`PostgresTable`) |
| `session.register_sqlite_query(name, db, sql)` | Register a custom SQLite SQL query as a table |
| `session.register_postgres_query(name, db, sql)` | Register a custom PostgreSQL SQL query as a table |
| `session.register_sqlite_schema` / `register_sqlite_catalog` | Auto-discover all SQLite tables/views (`SqliteSchemaProvider`, `DatabaseCatalogProvider`) |
| `session.register_postgres_schema` / `register_postgres_catalog` | Auto-discover all PostgreSQL tables/views (`PostgresSchemaProvider`, `DatabaseCatalogProvider`) |
| `session.enable_federation_pushdown` | Enable `FederationOptimizerRule` for whole-subplan pushdown |

## Whole-Subplan SQL Pushdown

`FederationOptimizerRule` and `FederationRewriter` inspect your logical plan and collapse entire subplans targeting the same database into a single parameterized remote SQL query (`?` placeholders for SQLite, `$1..$n` for PostgreSQL):

- Projections and `WHERE` filters
- Aggregates (`GROUP BY`, `COUNT`, `SUM`, `MIN`, `MAX`, `AVG`, `HAVING`)
- Same-source joins (when tables share a `source_id`, such as tables from the same registered catalog)
- `ORDER BY`, `DISTINCT`, and `LIMIT` / `OFFSET`

## Quick Example

```crystal
require "queryflow-db-federation"

DB.open("sqlite3://%3Amemory%3A") do |db|
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, spend REAL)")
  db.exec("INSERT INTO users VALUES (1, 'alice', 42.5), (2, 'bob', 15.0)")

  QueryFlow::Session.open do |session|
    session.enable_federation_pushdown
    session.register_sqlite("users", db, "users")

    plan = session.sql(<<-SQL)
      SELECT name, SUM(spend) AS total
      FROM users
      GROUP BY name
      ORDER BY total DESC
    SQL

    total = session.with_batches(plan) { |cursor| cursor.sum(&.row_count) }
    puts "Returned #{total} federated row(s)"
  end
end
```
