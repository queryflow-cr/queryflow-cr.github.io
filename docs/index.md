---
layout: home

hero:
  name: QueryFlow
  text: Fast SQL & Streaming inside your Crystal app
  tagline: Run SQL and DataFrame queries over Crystal collections, files, and live data streams — without running a separate database server.
  image:
    src: /logo.svg
    alt: QueryFlow
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: What is QueryFlow?
      link: /guide/what-is-queryflow

features:
  - title: Query Data Where It Lives
    details: Register Crystal arrays, CSV, Parquet, NDJSON, or cloud storage buckets directly inside a Session and query them with standard SQL or a fluent DataFrame API.
  - title: Same SQL for Files and Live Streams
    details: Start with finite datasets, then switch to continuously arriving events with event-time windows, incremental updates, and in-memory materialized views.
  - title: Add Only What You Need
    details: Start with just queryflow-engine. When your app needs persistent storage, Kafka, vector search, or a PostgreSQL wire server, opt into individual extension shards in isolation.
---

<div class="qf-section">
  <h2>Your First Query in 15 Lines</h2>
  <p class="qf-lead">
    Add <code>queryflow-engine</code> to your <code>shard.yml</code>, register data, and run SQL directly in-process.
  </p>

```crystal
require "queryflow-engine"

QueryFlow::Session.open do |session|
  session.register("sales",
    region: ["east", "west", "east", "north"],
    amount: [10.0, 25.0, 15.0, 40.0],
  )

  puts session.sql_df(<<-SQL).show
    SELECT region, SUM(amount) AS revenue, COUNT(*) AS orders
    FROM sales
    GROUP BY region
    ORDER BY revenue DESC, region
  SQL
end
```

```text
+--------+---------+--------+
| region | revenue | orders |
+--------+---------+--------+
| north  | 40.0    | 1      |
| east   | 25.0    | 2      |
| west   | 25.0    | 1      |
+--------+---------+--------+
```
</div>

<div class="qf-section">
  <h2>Where to Go Next</h2>
  <div class="qf-grid">
    <a class="qf-card" href="/guide/getting-started">
      <div class="qf-card-title">Getting Started</div>
      <p class="qf-card-desc">Install the engine, run your first query, query a local CSV file, and decode typed Crystal rows in under 10 minutes.</p>
    </a>
    <a class="qf-card" href="/streaming/">
      <div class="qf-card-title">Streaming &amp; Live Queries</div>
      <p class="qf-card-desc">Learn how QueryFlow processes continuously arriving events, incremental retractions, windows, and live materialized views.</p>
    </a>
    <a class="qf-card" href="/libraries/">
      <div class="qf-card-title">Extensions Catalogue</div>
      <p class="qf-card-desc">Need Kafka, PostgreSQL clients, vector search, full-text search, or persistent storage? Browse optional add-on shards by use case.</p>
    </a>
  </div>
</div>
