# LSM Storage (`queryflow-lsm`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-lsm</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/lsm">queryflow-cr/lsm</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <a href="https://github.com/algo-cr/lsm"><code>algo-cr/lsm</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-lsm/">Symbol Reference →</a></div>
</div>

**What this adds:** An embedded pure-Crystal Write-Ahead Log (WAL) and Log-Structured Merge-Tree (LSM) storage engine integrated with QueryFlow SQL (`LsmTable`) and durable streaming operator checkpoints (`LsmStateStore`).

**When you don't need it:**
- If you are querying existing Parquet/CSV files without managing mutable local state, use core [`queryflow-engine`](/guide/querying-files).
- If you want analytical hot/cold time-series or log storage flushed to cold Parquet/Vortex files on object storage, use [`queryflow-tiered-storage`](/libraries/tiered-storage).

## Installation

```yaml
dependencies:
  queryflow-lsm:
    github: queryflow-cr/lsm
    branch: main
```

```crystal
require "queryflow-lsm"
```

## First Working Example: SQL-Queryable `LsmTable`

`LsmTable` encodes primary keys in sort-preserving byte order so equality (`WHERE id = 1`) and range (`WHERE id >= 10 AND id < 50`) predicates push directly into LSM point lookups and range scans:

```crystal
require "queryflow-lsm"

schema = Arrow::Schema.new([
  Arrow::Field.new("id", Arrow::DataType::Int64, nullable: false),
  Arrow::Field.new("name", Arrow::DataType::Utf8View, nullable: false),
])

QueryFlow::LSM::LsmTable.open("/tmp/queryflow-lsm-table", schema, primary_key: "id") do |table|
  table.upsert({1_i64, "alice"})
  table.upsert({2_i64, "bob"})
  table.flush

  QueryFlow::Session.open do |session|
    session.register_table("users", table)

    puts session.sql_df("SELECT id, name FROM users WHERE id = 1").show
  end
end
```

Expected output:

```text
+----+-------+
| id | name  |
+----+-------+
| 1  | alice |
+----+-------+
```

## Direct Key-Value Storage (`QueryFlow::LSM::Engine`)

For low-level key-value storage without SQL (WAL with CRC32 + optional `fsync`, MemTable, Zstd-compressed SSTables, Bloom filters, LRU `BlockCache`, MVCC `Snapshot`s, and range iterators):

```crystal
require "queryflow-lsm"

engine = QueryFlow::LSM::Engine.new("/tmp/queryflow-lsm-demo")
begin
  engine.put("user:1".to_slice, "alice".to_slice)
  engine.put("user:2".to_slice, "bob".to_slice)

  if value = engine.get("user:1".to_slice)
    puts String.new(value) # => "alice"
  end
ensure
  engine.close
end
```

## Durable Streaming Checkpoints (`LsmStateStore`)

Use `LsmStateStore` as `RuntimeEnv`'s `state_store:` to persist streaming operator checkpoints across restarts—always close it on shutdown:

```crystal
require "queryflow-lsm"

state_store = QueryFlow::LSM::LsmStateStore.new("/tmp/queryflow-checkpoints")
begin
  state_store.put(epoch: 1_u64, operator_id: "agg_0", partition: 0, payload: Bytes[1, 2, 3])
  state_store.commit_epoch(1_u64)
ensure
  state_store.close
end
```

## Related Documentation

- [Tiered Storage (`queryflow-tiered-storage`)](/libraries/tiered-storage)
- [Checkpointing & External Streams](/streaming/checkpointing)
