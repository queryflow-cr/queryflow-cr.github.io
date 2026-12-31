# Distributed Execution (`queryflow-distributed`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-distributed</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/distributed">queryflow-cr/distributed</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <code>arrow-flight</code>, <code>queryflow-substrait</code>, <code>queryflow-cluster</code></div>
</div>

`queryflow-distributed` scales QueryFlow SQL execution horizontally across multiple worker nodes—Crystal's counterpart to Apache DataFusion **Ballista**—using Arrow Flight for high-throughput columnar shuffles, Substrait Protobuf for stage plan shipping, and SWIM gossip for dynamic worker discovery.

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

## Components

- **Worker nodes (`FlightWorkerNode`, `FlightWorkerService`):** Wraps a `QueryFlow::Session` behind an Arrow Flight gRPC service with multi-stage execution, broadcast tables, hash-partitioned shuffle buffers, TTL-based stage reaping, disk spilling, and optional TLS/authentication.
- **Automatic multi-stage planning (`DistributedPlanner`, `DistributedPlan`, `PartialAggregateBuilder`):** Decomposes `LogicalPlan` trees into partial/final aggregates, local/global Top-N, broadcast & hash-partitioned joins, streaming k-way merge-sort (`KWayMergeSortExec`), distributed windows, set operations, and distinct stages.
- **Cluster-aware coordinator (`DistributedCoordinator`, `FlightExchangeExec`):** Ships SQL or Substrait Protobuf stages to static `WorkerEndpoint`s or live `queryflow-cluster` SWIM peers (`DistributedCoordinator.from_cluster`), shards cold storage splits (`assign_cold_splits`, `SplitFilterableTable`, `ShardedColdTable`), and handles health checks, retries, and `DistributedWarning` partial results.
- **Query frontend & result caching (`QueryFrontend`, `QueryResultCache`, `TimeRangeSplitter`):** Splits large time-range queries into interval-aligned `TimeWindow` subqueries, runs sub-windows in parallel, and caches immutable historical buckets in a byte-bounded LRU cache.

## Quick Example

```crystal
require "queryflow-distributed"

# Start a local Flight worker node
worker = QueryFlow::Distributed::FlightWorkerNode.new(
  "worker-1",
  QueryFlow::Session.new,
  host: "127.0.0.1",
  port: 0,
)
worker.start

# Execute distributed SQL through the coordinator
coordinator = QueryFlow::Distributed::DistributedCoordinator.new([worker.endpoint])
begin
  batches = coordinator.execute_distributed_sql("SELECT 1 + 2 AS total")
  puts "Received #{batches.sum(&.row_count)} distributed row(s)"
  batches.each(&.release)
ensure
  coordinator.close
  worker.stop
end
```
