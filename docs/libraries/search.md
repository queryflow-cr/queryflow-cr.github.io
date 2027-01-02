# Full-Text Search & BM25 (`queryflow-search`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-search</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/search">queryflow-cr/search</a></div>
  <div class="qf-meta-item"><strong>Depends on:</strong> <code>queryflow-engine</code>, <a href="https://github.com/algo-cr/fulltext"><code>algo-cr/fulltext</code></a></div>
  <div class="qf-meta-item"><strong>Native deps:</strong> <code>libzstd</code>, <code>libssl</code>, <code>pkg-config</code></div>
  <div class="qf-meta-item"><strong>API:</strong> <a href="/api/queryflow-search/">Symbol Reference →</a></div>
</div>

**What this adds:** Pure-Crystal inverted-index full-text search with BM25 ranking, Lucene-style queries (`+required -excluded "exact phrase" prefix*`), highlighting, and four vectorized SQL full-text UDFs.

**When you don't need it:** If simple substring matching (`LIKE '%term%'`) or regex (`regexp_match`) is sufficient, core `queryflow-engine` + `queryflow-functions` already handles that without maintaining an inverted index.

## Installation

```yaml
dependencies:
  queryflow-search:
    github: queryflow-cr/search
    branch: main
```

```crystal
require "queryflow-search"
```

## Two Ways to Use It

1. **Indexed collection search (`InvertedIndex` + `FullTextSearchTable`):** Index documents once and query ranked `(doc_id, score)` results in SQL—fast across large corpora.
2. **Per-row SQL predicates (`fts_match`, `fts_query`, `bm25_score`):** Filter or rank arbitrary text columns on the fly without pre-building an index.

## First Working Example

```crystal
require "queryflow-search"

index = QueryFlow::Search::InvertedIndex.new
index.add_document(1_i64, "QueryFlow streaming SQL query engine in Crystal")
index.add_document(2_i64, "Apache Parquet columnar storage format")
index.add_document(3_i64, "Streaming SQL windows and materialized views")

QueryFlow::Session.open do |session|
  session.register_search_functions
  session.register_table(
    "search_hits",
    QueryFlow::Search::FullTextSearchTable.new(index, "streaming query", limit: 10),
  )

  puts session.sql_df("SELECT doc_id, score FROM search_hits ORDER BY score DESC").show
end
```

## SQL FTS UDFs

Call `session.register_search_functions` (with optional global `CorpusStats`) to register four vectorized SQL functions:
- `fts_match(text, query)` — boolean match against analyzed text
- `fts_match_any(text, query)` — matches if any analyzed query term occurs
- `fts_query(text, lucene_query)` — evaluates Lucene boolean/phrase/prefix syntax
- `bm25_score(text, query)` — computes BM25 relevance score per row

## Advanced Capabilities

- **Text analysis (`Analyzer`):** Tokenization, lowercasing, stop-word filtering, and stemming.
- **Inverted index & BM25 (`InvertedIndex`):** Term-frequency and positional postings with Block-Max/WAND pruning, `search`, `search_phrase`, `search_prefix`, `delete_document`, `TrigramIndex`, and immutable `InvertedIndexSegment`s.
- **Lucene query parser (`QueryParser`):** `TermQuery`, `PhraseQuery`, `PrefixQuery`, `WildcardQuery`, `FuzzyQuery`, and `BooleanQuery` (`Occur::Must`, `Should`, `MustNot`), plus `QueryFlow::Search.highlight` and `damerau_levenshtein`.
- **`FullTextSearchTable` modes:** `QueryMode::Standard`, `MatchAll`, `Phrase`, `Prefix`, and `Lucene`, with projection and limit pushdown.

## Related Documentation

- [Vector Search & HNSW (`queryflow-vector`)](/libraries/vector)
- [Tiered Storage (`queryflow-tiered-storage`)](/libraries/tiered-storage)
