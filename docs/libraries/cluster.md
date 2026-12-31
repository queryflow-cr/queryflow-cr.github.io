# SWIM Gossip Cluster (`queryflow-cluster`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-cluster</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/cluster">queryflow-cr/cluster</a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libssl</code> (HMAC-SHA256 gossip auth)</div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/Qard/swim.cr"><code>Qard/swim.cr</code></a>, <a href="https://github.com/algo-cr/consistent-hash"><code>algo-cr/consistent-hash</code></a></div>
</div>

`queryflow-cluster` provides pure-Crystal **SWIM/Scuttlebutt gossip membership**, failure detection, versioned peer KV metadata, virtual-node consistent hashing, pluggable seed discovery, and split-brain-safe distributed leases—similar to Quickwit's `chitchat` or HashiCorp Memberlist.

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

## Capabilities

- **SWIM/Scuttlebutt gossip over UDP (`GossipNode`):** Direct `Ping` and indirect `PingReq` health probes, `Syn`/`SynAck`/`Ack` delta state exchange, incarnation numbers, suspicion/dead-node detection, and optional HMAC-SHA256 packet authentication (`SignedEnvelope`).
- **Roles & peer metadata (`ClusterMembership`, `NodeRole`):** Replicates monotonically versioned per-node metadata (`All`, `Ingester`, `QueryWorker`, `Compactor`), query endpoints, and shard assignments with epoch-cached topology lookups (`topology_epoch`, `ingester_peers`, `query_worker_peers`, `compactor_peers`) and graceful draining (`start_draining`, `leave`).
- **Pluggable seed discovery (`SeedSource`):**
  - `SeedSource.static(addrs)` — fixed list of seed addresses
  - `SeedSource.env` — environment-variable seed list
  - `SeedSource.dns(host_port)` — Kubernetes headless-service DNS discovery with periodic refresh
  - `SeedSource.from_env` — automatic selection
- **Consistent hashing (`ConsistentHashRing`):** Virtual-node MurmurHash64A ring for deterministic, low-churn routing (`route`, `route_replicas`, `route_ingesters`, `query_worker_for_split`).
- **Split-brain-safe distributed leases (`DistributedLease`, `CasLeaseManager`):** Optimistic compare-and-swap leases with strictly monotonic `UInt64` fencing tokens, background heartbeat renewal, and pluggable storage (`InMemoryLeaseStore`, `CallbackLeaseBackend`).

## Quick Example

```crystal
require "queryflow-cluster"

config = QueryFlow::Cluster::ClusterConfig.new(
  node_id: "node-1",
  cluster_id: "analytics",
  gossip_listen_addr: "127.0.0.1:0",
  query_addr: "127.0.0.1:4319",
  role: QueryFlow::Cluster::NodeRole::All,
  seeds: QueryFlow::Cluster::SeedSource.static([] of String),
)

membership = QueryFlow::Cluster::ClusterMembership.join(config)
begin
  puts "Joined cluster at #{membership.gossip_addr} (peers: #{membership.live_peers.size})"
  owner = membership.route("tenant-a", "metrics", "shard-0")
  puts "Routed shard-0 to #{owner}"
ensure
  membership.leave
  membership.shutdown
end
```
