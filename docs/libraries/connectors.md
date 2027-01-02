# NDJSON, Globs & CDC (`queryflow-connectors`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-connectors</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/connectors">queryflow-cr/connectors</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>compress-cr/zstd</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-connectors/">Symbol Reference →</a></div>
</div>

**What this adds:** Compressed and tailing NDJSON ingestion, multi-file directory/glob scanning with Hive `key=value/` partition pruning (`ListingTable`), Debezium CDC changelog decoding, and HTTP SSE / WebSocket streaming sources.

**When you don't need it:** If you only need to read a single uncompressed local CSV or NDJSON file, core [`queryflow-engine`](/guide/querying-files) already provides `session.register_csv` and `session.register_ndjson`.

## Installation

```yaml
dependencies:
  queryflow-connectors:
    github: queryflow-cr/connectors
    branch: main
```

```crystal
require "queryflow-connectors"
```

## First Working Example

Register an object store under a bare scheme name (`"mem"`, **without** `://`), load an NDJSON file, and query it with SQL:

```crystal
require "queryflow-connectors"

QueryFlow::Session.open do |session|
  store = QueryFlow::IOStore::InMemoryObjectStore.new
  store.put(
    "events.ndjson",
    %({"id":1,"kind":"click"}\n{"id":2,"kind":"view"}\n{"id":3,"kind":"click"}\n).to_slice,
  )
  session.register_object_store("mem", store)

  session.register_ndjson("events", "mem://events.ndjson")

  puts session.sql_df(<<-SQL).show
    SELECT kind, COUNT(*) AS total
    FROM events
    GROUP BY kind
    ORDER BY total DESC, kind
  SQL
end
```

Expected output:

```text
+-------+-------+
| kind  | total |
+-------+-------+
| click | 2     |
| view  | 1     |
+-------+-------+
```

## Capabilities

### 1. Enhanced NDJSON & JSONL (`register_ndjson`, `NdjsonTable`, `NdjsonSink`)
- Schema inference with automatic numeric widening
- Malformed-row handling (`on_error: :fail | :skip`, `max_errors:`)
- Transparent Gzip & Zstd decompression (`FileCompression::Auto`, `ZstdReaderIO` / `ZstdWriterIO`)
- Live file tailing (`tail: true`) and streaming NDJSON output (`NdjsonSink`)

### 2. Hive-Partitioned Multi-File Tables (`register_listing`, `ListingTable`)
Discovers directories, prefixes, and globs (`*`, `**`, `?`) over any `ObjectStore`, extracts Hive `key=value/` partition columns automatically (`hive_partitioning: true`), prunes non-matching partitions from SQL `WHERE` predicates, and scans matching files in parallel:

```crystal
require "queryflow-connectors"

QueryFlow::Session.open do |session|
  store = QueryFlow::IOStore::InMemoryObjectStore.new
  store.put("logs/region=us/part-0.ndjson", %({"status":200}\n{"status":500}\n).to_slice)
  store.put("logs/region=eu/part-0.ndjson", %({"status":200}\n).to_slice)
  session.register_object_store("mem", store)

  session.register_listing("logs", "mem://logs/", hive_partitioning: true)

  puts session.sql_df("SELECT region, COUNT(*) AS hits FROM logs WHERE region = 'us' GROUP BY region").show
end
```

### 3. Debezium CDC to Streaming Changelogs (`DebeziumCdcDecoder`, `CdcStreamTable`)
Decodes Debezium JSON envelopes (`"op": "c" | "u" | "d" | "r"`) directly into `Arrow::RecordBatch`es carrying `QueryFlow::ChangelogOp` (`+I`, `-U`, `+U`, `-D`) sidecars for `EMIT CHANGES` queries and `MaterializedView`s.

### 4. HTTP SSE & WebSocket Streaming Sources
- **`SseSourceTable`** — connects to HTTP Server-Sent Events endpoints with automatic reconnect and `Last-Event-ID` tracking.
- **`WebSocketSourceTable`** — consumes WebSocket message streams supporting plain JSON and Debezium CDC payloads.

### 5. Fast Zero-Allocation Decoders
`FastCsvBatchStream` (RFC 4180 multiline quoted fields) and `FastNdjsonBatchBuilder` / `FastNdjsonBatchStream` decode byte slices directly into off-GC Arrow builders.

## Related Documentation

- [Querying Files & Cloud Storage](/guide/querying-files)
- [Changes, Retractions & Views](/streaming/changes-and-views)
- [Kafka & Redpanda (`queryflow-kafka`)](/libraries/kafka)
