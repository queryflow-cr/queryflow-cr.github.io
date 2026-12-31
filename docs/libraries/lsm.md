# LSM Storage (`queryflow-lsm`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-lsm</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/lsm">queryflow-cr/lsm</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/algo-cr/lsm"><code>algo-cr/lsm</code></a></div>
</div>

`queryflow-lsm` provides an embedded pure-Crystal Write-Ahead Log (WAL) and Log-Structured Merge-Tree (LSM) storage engine integrated with QueryFlow SQL (`LsmTable`) and streaming operator checkpointing (`LsmStateStore`).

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

## Key Components

| Type | Role |
|---|---|
| `QueryFlow::LSM::Engine` | Direct embedded key-value LSM engine with WAL (CRC32 + optional `fsync`), MemTable, leveled SSTables (Zstd compression, Bloom filters, LRU `BlockCache`), atomic `Manifest`, MVCC `Snapshot`s, and range `Iterator`s. |
| `QueryFlow::LSM::LsmTable` | Durable SQL `TableProvider` with order-preserving primary-key encoding (`KeyCodec`), `RowCodec`, point/range filter pushdown (`LsmScanExec`), `upsert`, `insert_batch`, `delete_key`, `get_row`, `flush`, and `compact`. |
| `QueryFlow::LSM::LsmStateStore` | Disk-backed `QueryFlow::StateStore` for durable Chandy-Lamport checkpointing of stateful streaming aggregations and joins (`put`, `get`, `commit_epoch`). |

## Direct Key-Value Storage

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

## SQL-Queryable `LsmTable`

`LsmTable` encodes primary keys with order-preserving `KeyCodec` bytes so equality (`WHERE id = 1`) and range (`WHERE id >= 10 AND id < 50`) predicates push down directly into LSM point lookups and range scans:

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

    session.each_batch("SELECT id, name FROM users WHERE id = 1") do |batch|
      puts "Matched #{batch.row_count} row(s)"
    end
  end
end
```

## Durable Streaming State (`LsmStateStore`)

Use `LsmStateStore` to persist stateful streaming operator checkpoints across restarts:

```crystal
state_store = QueryFlow::LSM::LsmStateStore.new("/tmp/queryflow-checkpoints")
state_store.put(epoch: 1_u64, operator_id: "agg_0", partition: 0, payload: Bytes[1, 2, 3])
state_store.commit_epoch(1_u64)
```
