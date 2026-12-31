# Vector Search & HNSW (`queryflow-vector`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-vector</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/vector">queryflow-cr/vector</a></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <code>algo-cr/vector-distance</code>, <code>algo-cr/hnsw</code>, <code>algo-cr/ivf</code></div>
</div>

`queryflow-vector` adds vector similarity kernels, quantization utilities, pure-Crystal ANN & exact indexes (HNSW, Flat, SQ8, IVF-Flat, IVF-PQ), SQL-queryable `VectorSearchTable`, and 9 vectorized SQL UDFs to QueryFlow.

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

## Available Indexes

| Index | Description |
|---|---|
| `QueryFlow::Vector::HnswIndex` | Thread-safe multi-layer Hierarchical Navigable Small World graph with `add`, `delete`, `compact!`, predicate-filtered `search`, and binary `save` / `load` / `from_bytes`. |
| `QueryFlow::Vector::FlatIndex` | Exact brute-force nearest-neighbor search. |
| `QueryFlow::Vector::ScalarQuantizedIndex` (`Sq8Index`) | 8-bit scalar-quantized ANN index (~4× memory compression). |
| `QueryFlow::Vector::IvfFlatIndex` | Inverted File (k-means Voronoi) index with configurable `nlist` / `nprobe`. |
| `QueryFlow::Vector::IvfPqIndex` | Inverted File with Product Quantization (`ProductQuantizer`) for large compressed datasets. |

Supported distance metrics (`QueryFlow::Vector::Metric`): **Cosine**, **L2 (Euclidean)**, **Dot / Inner Product**, **L1 (Manhattan)**, **Hamming**, and **Chebyshev**, plus binary quantization (`quantize_binary`, `binary_hamming_distance`, `binary_cosine_distance`).

## HNSW & SQL `VectorSearchTable`

Expose top-K HNSW nearest-neighbor searches directly as a SQL table (`doc_id`, `distance`, plus optional metadata columns) and join them with any other table in your `Session`:

```crystal
require "queryflow-vector"

index = QueryFlow::Vector::HnswIndex.new(metric: QueryFlow::Vector::Metric::Cosine)
index.add(1_i64, [1.0_f32, 0.0_f32, 0.0_f32])
index.add(2_i64, [0.9_f32, 0.1_f32, 0.0_f32])
index.add(3_i64, [0.0_f32, 1.0_f32, 0.0_f32])

# Direct Crystal search
hits = index.search([1.0_f32, 0.05_f32, 0.0_f32], k: 2)
puts hits # => [{1_i64, ...}, {2_i64, ...}]

# Register top-K search as a SQL table
session = QueryFlow::Session.new
session.register_vector_functions
session.register_table(
  "nearest",
  QueryFlow::Vector::VectorSearchTable.new(index, [1.0_f32, 0.0_f32, 0.0_f32], k: 2)
)

session.each_batch("SELECT doc_id, distance FROM nearest ORDER BY distance") do |batch|
  puts "Neighbors: #{batch.row_count}"
end
```

## Vectorized SQL UDFs

Call `session.register_vector_functions` to register 9 vectorized UDFs operating over `Arrow::ListArray` or JSON-string vector columns (`VectorColumnReader`):

- `cosine_distance(a, b)`
- `l2_distance(a, b)`
- `dot_product(a, b)`
- `l1_distance(a, b)`
- `hamming_distance(a, b)`
- `chebyshev_distance(a, b)`
- `vector_normalize(v)`
- `vector_norm(v)`
- `vector_dims(v)`
