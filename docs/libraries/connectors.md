# Streaming & CDC Connectors (`queryflow-connectors`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-connectors</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/connectors">queryflow-cr/connectors</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>pkg-config</code></div>
</div>

`queryflow-connectors` provides high-throughput CSV/NDJSON parsers, Hive-partitioned multi-file `ListingTable` discovery, Debezium CDC changelog decoding, and built-in HTTP SSE / WebSocket streaming table sources.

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

## Features & Components

### 1. NDJSON & JSONL (`register_ndjson`, `NdjsonTable`, `NdjsonSink`)
- Schema inference with automatic numeric widening
- Malformed-row handling (`on_error: :fail | :skip`)
- Transparent Gzip & Zstd decompression (`ZstdReaderIO` / `ZstdWriterIO`, `FileCompression::Auto`)
- Live file tailing (`tail: true`) and streaming NDJSON output (`NdjsonSink`)

```crystal
require "queryflow-connectors"

QueryFlow::Session.open do |session|
  store = QueryFlow::IOStore::InMemoryObjectStore.new
  store.put("events.ndjson", %({"id":1,"kind":"click"}\n{"id":2,"kind":"view"}\n).to_slice)
  session.register_object_store("mem://", store)

  session.register_ndjson("events", "mem://events.ndjson")
  session.each_batch("SELECT kind, COUNT(*) FROM events GROUP BY kind") do |batch|
    puts "Rows: #{batch.row_count}"
  end
end
```

### 2. Hive-Partitioned Multi-File Tables (`register_listing`, `ListingTable`)
Discovers directories, prefixes, and globs (`*`, `**`, `?`) over any `IOStore::ObjectStore`, extracts Hive `key=value/` partition columns automatically (`ListingDiscovery.extract_hive_partitions`), prunes partitions from SQL predicates, and scans matching files in parallel across partitions.

### 3. Debezium CDC to Streaming Changelogs (`DebeziumCdcDecoder`, `CdcStreamTable`)
Decodes Debezium JSON envelopes (`c`, `u`, `d`, `r`) directly into `Arrow::RecordBatch`es carrying `QueryFlow::ChangelogOp` (`+I`, `-U`, `+U`, `-D`) sidecars for continuous `EMIT CHANGES` queries and `MaterializedView`s.

### 4. HTTP SSE & WebSocket Streaming Sources
- **`SseSourceTable`** — connects to HTTP Server-Sent Events endpoints with automatic reconnect and `Last-Event-ID` tracking.
- **`WebSocketSourceTable`** — consumes WebSocket message streams supporting both plain JSON and Debezium CDC payloads.

### 5. Fast Zero-Allocation Decoders
`FastCsvBatchStream` (RFC 4180 multiline quoted fields) and `FastNdjsonBatchBuilder` / `FastNdjsonBatchStream` decode byte slices directly into off-GC Arrow builders with zero intermediate object allocations.
