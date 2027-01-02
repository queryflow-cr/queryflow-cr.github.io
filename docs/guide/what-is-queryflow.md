# What is QueryFlow?

**QueryFlow** is an embedded SQL and streaming query engine written in Crystal. It lets your Crystal application query in-memory collections, local or cloud files, and continuously arriving event streams—all inside your own process, with no external database daemon to deploy or manage.

## The Core Mental Model

You only need six concepts to be productive with QueryFlow:

1. **In-process execution:** QueryFlow runs as a normal Crystal shard inside your application.
2. **Sessions:** A `QueryFlow::Session` holds named tables, functions, and configuration.
3. **Tables from anywhere:** Register Crystal arrays, CSV/Parquet files, or live event streams under a table name.
4. **Lazy queries:** Write standard SQL (`session.sql` / `session.sql_df`) or compose a fluent `DataFrame`—nothing runs until you request results.
5. **Typed or batched results:** Display formatted tables (`show`), iterate columnar batches (`each_batch`), or decode directly into typed Crystal structs (`stream_typed`).
6. **Same engine for batch and streaming:** Finite files and continuous event streams run on the exact same query engine.

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  puts session.sql_df(<<-SQL).show
    SELECT region, SUM(amount) AS revenue
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

## Good Fit vs. Not a Fit

### QueryFlow is a great fit when you want to…
- **Run analytical SQL inside a Crystal app** over Crystal arrays, CSV, Parquet, NDJSON, or cloud object storage without standing up a separate server.
- **Process live event streams** (running totals, windowed metrics, continuously updated views) alongside historical files.
- **Embed a custom query layer** with your own Crystal functions (`ScalarUDF`) or data sources (`TableProvider`).
- **Assemble a specialized database or observability backend** by opting into only the storage, index, or wire-protocol shards you need.

### QueryFlow is probably *not* the right tool if you want…
- **A traditional OLTP transactional database** with multi-row ACID row-level locking and foreign-key constraints—use PostgreSQL or SQLite instead (you can still federate queries against them later if needed).
- **A turnkey hosted database cluster out of the box**—QueryFlow is a modular framework and library ecosystem you embed in Crystal programs.

<Details title="Coming from other data engines?">
If you have used other analytical or streaming engines, QueryFlow sits in the same design space as **[Apache DataFusion](https://datafusion.apache.org/)** (extensible columnar SQL & DataFrame engine built on Apache Arrow), combined with continuous streaming queries (`EMIT CHANGES`, event-time windows, and live materialized views) inspired by **Arroyo** and **Materialize**.
</Details>

## Start Small, Extend Only If Needed

Most applications only need **`queryflow-engine`** (and optionally **`queryflow-functions`** for the standard SQL string, date, JSON, and math function pack).

When your project outgrows embedded queries, optional extension shards plug into the same `Session`:

| I want to… | Start with |
|---|---|
| Query Crystal arrays, CSV, Parquet, or NDJSON | [`queryflow-engine`](/guide/getting-started) (core) |
| Use SQL string, date, math, JSON, or Variant functions | [`queryflow-functions`](/core/functions) (core) |
| Run continuous SQL over in-process event streams | [`queryflow-engine`](/streaming/) (core) |
| Store tables persistently on disk or cloud object storage | [Storage extensions](/libraries/#storage-indexing) |
| Ingest from Kafka, NATS, CDC, SQLite, or PostgreSQL | [Connectors & federation](/libraries/#connectors-federation) |
| Let `psql`, HTTP clients, or BI tools query my app | [Servers & protocols](/libraries/#servers-protocols-languages) |

## Stability Note

QueryFlow is under active development and currently tracks `branch: main` across the `queryflow-cr` repositories. Public APIs are stabilizing around the block-scoped lifetime model shown throughout these guides.

## Next Steps

- Ready to run your first query? Continue to [Getting Started](/guide/getting-started).
- Want to see how sessions, plans, and execution fit together? Read [How Queries Work](/guide/how-it-works).
- Not sure which shards to install? See [Choosing Shards](/guide/choosing-shards).
