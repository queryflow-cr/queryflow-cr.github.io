# Vector Search & HNSW (`queryflow-vector`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-vector</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/vector">queryflow-cr/vector</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <code>algo-cr/vector-distance</code>, <code>algo-cr/hnsw</code>, <code>algo-cr/ivf</code></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-vector/">Symbol Reference →</a></div>
</div>

**What this adds:** Pure-Crystal exact and approximate nearest-neighbor (ANN) vector indexes (HNSW, Flat, SQ8, IVF-Flat, IVF-PQ), SQL-queryable `VectorSearchTable`, and 9 vectorized SQL distance/normalization UDFs.

**When you don't need it:** If you are only doing standard relational filtering and aggregations, core `queryflow-engine` is all you need.

## Installation

```yaml
dependencies:
  queryflow-vector:
    github: queryflow-cr/vector
    branch: main
```

```crystal
require "queryflow-vector"
```

## First Working Example

Build an HNSW index, register a top-K nearest-neighbor search as a SQL table, and join it with metadata in the same `Session`:

```crystal
require "queryflow-vector"

index = QueryFlow::Vector::HnswIndex.new(metric: QueryFlow::Vector::Metric::Cosine)
index.add(1_i64, [1.0_f32, 0.0_f32, 0.0_f32])
index.add(2_i64, [0.9_f32, 0.1_f32, 0.0_f32])
index.add(3_i64, [0.0_f32, 1.0_f32, 0.0_f32])

QueryFlow::Session.open do |session|
  session.register_vector_functions
  session.register("docs", id: [1_i64, 2_i64, 3_i64], title: ["Arrow", "Parquet", "Kafka"])
  session.register_table(
    "nearest",
    QueryFlow::Vector::VectorSearchTable.new(index, [1.0_f32, 0.05_f32, 0.0_f32], k: 2),
  )

  puts session.sql_df(<<-SQL).show
    SELECT d.title, n.doc_id, n.distance
    FROM nearest n
    INNER JOIN docs d ON n.doc_id = d.id
    ORDER BY n.distance
  SQL
end
```

*(All vectors inserted into a single index must share the same dimensionality. Smaller `distance` values represent closer matches for Cosine, L2, L1, Hamming, and Chebyshev metrics.)*

## Choosing an Index (Exact vs. Approximate)

Start with **`FlatIndex`** for small collections (<10k vectors) where exact results are fast, or **`HnswIndex`** for low-latency approximate search at scale. Use quantized/IVF indexes when RAM is tight:

| Index | Search Type | Best For |
|---|---|---|
| `QueryFlow::Vector::FlatIndex` | Exact brute-force | Small collections, ground-truth benchmarks |
| `QueryFlow::Vector::HnswIndex` | Approximate (graph) | General-purpose fast top-K with `add`, `delete`, `compact!`, predicate-filtered `search`, and `save`/`load` |
| `QueryFlow::Vector::ScalarQuantizedIndex` (`Sq8Index`) | Approximate (8-bit quantized) | ~4× memory savings with high recall |
| `QueryFlow::Vector::IvfFlatIndex` | Approximate (k-means Voronoi) | Tunable recall/latency via `nlist` / `nprobe` |
| `QueryFlow::Vector::IvfPqIndex` | Approximate (Product Quantization) | Very large compressed vector collections |

Supported metrics (`QueryFlow::Vector::Metric`): **Cosine**, **L2 (Euclidean)**, **Dot / Inner Product**, **L1 (Manhattan)**, **Hamming**, and **Chebyshev**, plus binary quantization (`quantize_binary`, `binary_hamming_distance`, `binary_cosine_distance`).

## Vectorized SQL UDFs

Call `session.register_vector_functions` to register 9 UDFs over `Arrow::ListArray` or JSON-string vector columns:
- `cosine_distance(a, b)`, `l2_distance(a, b)`, `dot_product(a, b)`, `l1_distance(a, b)`, `hamming_distance(a, b)`, `chebyshev_distance(a, b)`
- `vector_normalize(v)`, `vector_norm(v)`, `vector_dims(v)`

## Related Documentation

- [Full-Text Search (`queryflow-search`)](/libraries/search)
- [Geospatial & R-Tree (`queryflow-geo`)](/libraries/geo)
