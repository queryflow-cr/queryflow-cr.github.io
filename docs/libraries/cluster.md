# SWIM Gossip Cluster (`queryflow-cluster`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-cluster</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/cluster">queryflow-cr/cluster</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-common</code>, <a href="https://github.com/Qard/swim.cr"><code>Qard/swim.cr</code></a>, <a href="https://github.com/algo-cr/consistent-hash"><code>algo-cr/consistent-hash</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code> (HMAC-SHA256 gossip auth)</div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-cluster/">Symbol Reference →</a></div>
</div>

**What this adds:** Pure-Crystal **SWIM/Scuttlebutt gossip membership**, virtual-node consistent-hash shard routing, pluggable seed discovery, and split-brain-safe distributed leases—without requiring the full SQL engine (`queryflow-cluster` depends only on `queryflow-common`).

**When you don't need it:** Single-node QueryFlow applications and static worker pools in [`queryflow-distributed`](/libraries/distributed) do not need gossip membership.

## Installation

```yaml
dependencies:
  queryflow-cluster:
    github: queryflow-cr/cluster
    branch: main
```

```crystal
require "queryflow-cluster"
```

## First Working Example (Two-Node Cluster Join & Routing)

This example joins two local nodes over UDP gossip on ephemeral ports and routes a shard key deterministically across them:

```crystal
require "queryflow-cluster"

seed_cfg = QueryFlow::Cluster::ClusterConfig.new(
  node_id: "node-1",
  cluster_id: "analytics",
  gossip_listen_addr: "127.0.0.1:0",
  query_addr: "127.0.0.1:4319",
  role: QueryFlow::Cluster::NodeRole::All,
  seeds: QueryFlow::Cluster::SeedSource.static([] of String),
)

node1 = QueryFlow::Cluster::ClusterMembership.join(seed_cfg)
node2 = nil
begin
  peer_cfg = QueryFlow::Cluster::ClusterConfig.new(
    node_id: "node-2",
    cluster_id: "analytics",
    gossip_listen_addr: "127.0.0.1:0",
    query_addr: "127.0.0.1:4320",
    role: QueryFlow::Cluster::NodeRole::All,
    seeds: QueryFlow::Cluster::SeedSource.static([node1.gossip_addr]),
  )
  node2 = QueryFlow::Cluster::ClusterMembership.join(peer_cfg)
  sleep 100.milliseconds

  puts "node-1 addr=#{node1.gossip_addr} live_peers=#{node1.live_peers.size}"
  owner = node1.route("tenant-a", "metrics", "shard-0")
  puts "Routed shard-0 to #{owner}"
ensure
  node2.try do |n|
    n.leave
    n.shutdown
  end
  node1.leave
  node1.shutdown
end
```

## Three Distinct Capabilities

1. **Membership & failure detection (`ClusterMembership`, `GossipNode`, `NodeRole`):** Direct `Ping` and indirect `PingReq` UDP probes, `Syn`/`SynAck`/`Ack` delta state exchange, suspicion/dead-node detection, optional HMAC-SHA256 signing (`SignedEnvelope`), role filtering (`All`, `Ingester`, `QueryWorker`, `Compactor`), graceful draining (`start_draining`, `leave`), and pluggable seeds (`SeedSource.static`, `.env`, `.dns`, `.from_env`).
2. **Consistent-hash routing (`ConsistentHashRing`):** Virtual-node MurmurHash64A ring for deterministic, low-churn routing (`route`, `route_replicas`, `route_ingesters`, `query_worker_for_split`).
3. **Distributed leases (`DistributedLease`, `CasLeaseManager`):** Optimistic compare-and-swap leases with strictly monotonic `UInt64` fencing tokens and background heartbeat renewal. *(Note: `InMemoryLeaseStore` is for single-process tests; multi-node split-brain protection requires a shared CAS backend via `CallbackLeaseBackend`—such as conditional object-store PUTs—and downstream writers must enforce the monotonic fencing token.)*

## Related Documentation

- [Distributed Execution (`queryflow-distributed`)](/libraries/distributed)
- [Live Flight (`queryflow-live-flight`)](/libraries/live-flight)
