# Distributed Execution (`queryflow-distributed`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-distributed</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/distributed">queryflow-cr/distributed</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>arrow-flight</code>, <code>queryflow-substrait</code>, <code>queryflow-cluster</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-distributed/">Symbol Reference →</a></div>
</div>

**What this adds:** Multi-node horizontal SQL execution across worker processes—shipping query stages via Substrait Protobuf, shuffling columnar batches over Arrow Flight, and discovering workers statically or through SWIM gossip.

**When you don't need it:** Before adding network distribution, enable single-node multi-core parallelism with `-Dexecution_context` and `QueryFlow::RuntimeEnv.default_parallel` (see [Configuration & Parallelism](/guide/configuration)). Most single-machine analytical workloads run fastest in-process without network serialization.

## Installation

```yaml
dependencies:
  queryflow-distributed:
    github: queryflow-cr/distributed
    branch: main
```

```crystal
require "queryflow-distributed"
```

## First Working Example

This starts a local Arrow Flight worker node on an ephemeral port, sends a distributed SQL query through `DistributedCoordinator`, reads the result, and shuts down cleanly:

```crystal
require "queryflow-distributed"

QueryFlow::Session.open do |worker_session|
  worker_session.register("sales", region: ["east", "west"], amount: [10.0, 25.0])

  worker = QueryFlow::Distributed::FlightWorkerNode.new(
    "worker-1",
    worker_session,
    host: "127.0.0.1",
    port: 0,
  )
  worker.start

  coordinator = QueryFlow::Distributed::DistributedCoordinator.new([worker.endpoint])
  begin
    coordinator.execute_distributed_sql("SELECT SUM(amount) AS total FROM sales") do |batches|
      batches.each do |batch|
        col = batch["total"].as(Arrow::Float64Array)
        puts "Distributed total: #{col[0]}"
      end
    end
  ensure
    coordinator.close
    worker.stop
  end
end
```

Expected output:

```text
Distributed total: 35.0
```

## Static Workers vs. Cluster Discovery

- **Static worker list:** Pass an explicit `Array(WorkerEndpoint)` to `DistributedCoordinator.new([...])` when your worker addresses are fixed (no SWIM cluster required).
- **Dynamic SWIM discovery:** Use `DistributedCoordinator.from_cluster(membership)` when workers join and leave dynamically via [`queryflow-cluster`](/libraries/cluster).

## Components

- **Worker nodes (`FlightWorkerNode`, `FlightWorkerService`):** Wraps a `QueryFlow::Session` behind an Arrow Flight gRPC service with multi-stage execution, broadcast tables, hash-partitioned shuffle buffers, stage reaping, disk spilling, and optional TLS/auth.
- **Multi-stage planner (`DistributedPlanner`, `PartialAggregateBuilder`):** Decomposes `LogicalPlan` trees into partial/final aggregates, local/global Top-N, broadcast & hash-partitioned joins, streaming k-way merge-sort (`KWayMergeSortExec`), distributed windows, set ops, and distinct stages.
- **Coordinator & cold split assignment (`DistributedCoordinator`, `FlightExchangeExec`):** Ships SQL or Substrait stages, shards cold storage splits (`assign_cold_splits`, `SplitFilterableTable`, `ShardedColdTable`), and handles health checks, retries, and partial-failure warnings (`DistributedWarning`).
- **Query frontend & result caching (`QueryFrontend`, `QueryResultCache`, `TimeRangeSplitter`):** Splits large time-range queries into interval-aligned `TimeWindow` subqueries and caches historical buckets in a byte-bounded LRU cache.

## Related Documentation

- [SWIM Cluster (`queryflow-cluster`)](/libraries/cluster)
- [Substrait Plan Interchange (`queryflow-substrait`)](/libraries/substrait)
- [Arrow Flight & Flight SQL](/core/flight-sql)
