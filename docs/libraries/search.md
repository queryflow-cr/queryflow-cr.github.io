# Full-Text Search & BM25 (`queryflow-search`)

<div class="qf-meta">
  <div class="qf-meta-item"><strong>Shard:</strong> <code>queryflow-search</code></div>
  <div class="qf-meta-item"><strong>Repo:</strong> <a href="https://github.com/queryflow-cr/search">queryflow-cr/search</a></div>
  <div class="qf-meta-item"><strong>Built on:</strong> <a href="https://github.com/algo-cr/fulltext"><code>algo-cr/fulltext</code></a></div>
</div>

`queryflow-search` integrates a pure-Crystal full-text search engine (inverted index, WAND/Block-Max BM25 ranking, Lucene query parser, phrase/prefix/wildcard/fuzzy search, highlighting, and immutable segments) with QueryFlow SQL.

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

## Core Features

- **Text analysis (`Analyzer`):** Tokenization, lowercasing, stop-word filtering, and stemming.
- **Inverted index & BM25 (`InvertedIndex`):** Term-frequency and positional postings with Block-Max/WAND pruning, `search`, `search_phrase`, `search_prefix`, `delete_document`, `TrigramIndex`, and immutable `InvertedIndexSegment`s.
- **Lucene-style queries (`QueryParser`):** `TermQuery`, `PhraseQuery`, `PrefixQuery`, `WildcardQuery`, `FuzzyQuery`, and `BooleanQuery` (`Occur::Must`, `Should`, `MustNot`), plus `QueryFlow::Search.highlight` and `damerau_levenshtein`.
- **SQL integration:** `FullTextSearchTable` (`QueryMode::Standard`, `MatchAll`, `Phrase`, `Prefix`, `Lucene`) yielding Arrow `(doc_id: Int64, score: Float64)` batches with projection and limit pushdown.

## Quick Example

```crystal
require "queryflow-search"

index = QueryFlow::Search::InvertedIndex.new
index.add_document(1_i64, "QueryFlow streaming SQL query engine in Crystal")
index.add_document(2_i64, "Apache Parquet columnar storage format")

# Direct BM25 search
hits = index.search("streaming query engine", limit: 5)
puts hits # => [{1_i64, ...}]

# Expose search results as a SQL TableProvider (joinable with any other table)
session = QueryFlow::Session.new
session.register_search_functions
session.register_table(
  "search_hits",
  QueryFlow::Search::FullTextSearchTable.new(index, "streaming query", limit: 10)
)

session.each_batch("SELECT doc_id, score FROM search_hits ORDER BY score DESC") do |batch|
  puts "Hits: #{batch.row_count}"
end
```

## SQL FTS UDFs

Calling `session.register_search_functions` (with optional global `CorpusStats`) adds four vectorized SQL functions:

- `fts_match(text, query)` — boolean match against analyzed text
- `fts_match_any(text, query)` — matches if any analyzed query term occurs
- `fts_query(text, lucene_query)` — evaluates Lucene boolean/phrase/prefix syntax
- `bm25_score(text, query)` — computes BM25 relevance score per row
