#!/usr/bin/env python3
"""Generate compact, VitePress-ready JSON API docs from `crystal docs --format=json`.

Supports both local monorepo checkouts and CI (`shards install` lib directories).
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import glob
import json
import os
import subprocess
import sys

# Canonical catalogue of all 56 shards across QueryFlow and its foundation orgs.
# Tuple fields: (shard_name, github_repo, group, subgroup, guide_link, summary)
SHARD_CATALOG = [
    # --- QueryFlow Core ---
    ("queryflow-engine", "queryflow-cr/engine", "QueryFlow Core", "Core", "/core/engine", "SQL planner, DataFrame API, file/lakehouse I/O, and streaming engine."),
    ("queryflow-functions", "queryflow-cr/functions", "QueryFlow Core", "Core", "/core/functions", "170+ vectorized SQL functions, binary Variant, JSON, and streaming sketches."),
    ("queryflow-common", "queryflow-cr/common", "QueryFlow Core", "Core", "/core/common", "Shared errors, ChangelogOp, ScalarValue, TableReference, and FlatGroupTable."),
    ("queryflow", "queryflow-cr/queryflow", "QueryFlow Core", "Core", "/core/umbrella", "All-in-one umbrella distribution with ADBC 1.1.0 and Arrow Flight SQL."),

    # --- QueryFlow Extensions: Storage & Indexing ---
    ("queryflow-lsm", "queryflow-cr/lsm", "QueryFlow Extensions", "Storage & Indexing", "/libraries/lsm", "Embedded WAL + LSM-Tree storage engine, LsmTable, and LsmStateStore."),
    ("queryflow-tiered-storage", "queryflow-cr/tiered-storage", "QueryFlow Extensions", "Storage & Indexing", "/libraries/tiered-storage", "Hot/cold tiered columnar storage with ObjectWal and companion skip indexes."),
    ("queryflow-bloom", "queryflow-cr/bloom", "QueryFlow Extensions", "Storage & Indexing", "/libraries/bloom", "Split-Block Bloom filters, dynamic join pushdown, and secondary indexes."),
    ("queryflow-vector", "queryflow-cr/vector", "QueryFlow Extensions", "Storage & Indexing", "/libraries/vector", "Vector similarity kernels, HNSW/SQ8/IVF ANN indexes, and SQL UDFs."),
    ("queryflow-search", "queryflow-cr/search", "QueryFlow Extensions", "Storage & Indexing", "/libraries/search", "Inverted index, BM25 full-text search, Lucene query parser, and FTS UDFs."),
    ("queryflow-geo", "queryflow-cr/geo", "QueryFlow Extensions", "Storage & Indexing", "/libraries/geo", "OGC geometries, WKT/WKB/GeoJSON, Geohash, R-Tree, and 33 ST_* UDFs."),

    # --- QueryFlow Extensions: Connectors & Federation ---
    ("queryflow-connectors", "queryflow-cr/connectors", "QueryFlow Extensions", "Connectors & Federation", "/libraries/connectors", "Compressed/tailing NDJSON, Hive ListingTable, Debezium CDC, SSE, and WebSockets."),
    ("queryflow-kafka", "queryflow-cr/kafka", "QueryFlow Extensions", "Connectors & Federation", "/libraries/kafka", "Pure-Crystal Kafka / Redpanda wire client, streaming source, and sink."),
    ("queryflow-nats", "queryflow-cr/nats", "QueryFlow Extensions", "Connectors & Federation", "/libraries/nats", "Core NATS and JetStream streaming sources and sinks."),
    ("queryflow-db-federation", "queryflow-cr/db-federation", "QueryFlow Extensions", "Connectors & Federation", "/libraries/db-federation", "SQLite and PostgreSQL federation with whole-subplan SQL pushdown."),
    ("queryflow-otel", "queryflow-cr/otel", "QueryFlow Extensions", "Connectors & Federation", "/libraries/otel", "OpenTelemetry OTLP receiver, PII redaction, tail sampling, and SQL tables."),

    # --- QueryFlow Extensions: Servers, Protocols & Languages ---
    ("queryflow-pg", "queryflow-cr/pg", "QueryFlow Extensions", "Servers, Protocols & Languages", "/libraries/pg", "PostgreSQL Wire Protocol v3 server, pg_catalog, and wire client."),
    ("queryflow-http-api", "queryflow-cr/http-api", "QueryFlow Extensions", "Servers, Protocols & Languages", "/libraries/http-api", "HTTP, SSE, and WebSocket SQL & PromQL API server."),
    ("queryflow-live-flight", "queryflow-cr/live-flight", "QueryFlow Extensions", "Servers, Protocols & Languages", "/libraries/live-flight", "Reactive LiveFrame streaming protocol over Arrow Flight with replay cursors."),
    ("queryflow-promql", "queryflow-cr/promql", "QueryFlow Extensions", "Servers, Protocols & Languages", "/libraries/promql", "PromQL parser, relational planner, sliding-window evaluator, and HTTP API."),
    ("queryflow-substrait", "queryflow-cr/substrait", "QueryFlow Extensions", "Servers, Protocols & Languages", "/libraries/substrait", "Substrait Protobuf v0.63.0 LogicalPlan serializer and deserializer."),

    # --- QueryFlow Extensions: Clustering & Distribution ---
    ("queryflow-cluster", "queryflow-cr/cluster", "QueryFlow Extensions", "Clustering & Distribution", "/libraries/cluster", "SWIM gossip membership, consistent-hash routing, and fencing leases."),
    ("queryflow-distributed", "queryflow-cr/distributed", "QueryFlow Extensions", "Clustering & Distribution", "/libraries/distributed", "Multi-node distributed SQL planning and Arrow Flight stage execution."),

    # --- QueryFlow Extensions: Observability & Tooling ---
    ("queryflow-metrics", "queryflow-cr/metrics", "QueryFlow Extensions", "Observability & Tooling", "/libraries/metrics", "EXPLAIN ANALYZE, system.* catalog, auth/TLS/quotas, and alerting rules."),
    ("queryflow-tracing", "queryflow-cr/tracing", "QueryFlow Extensions", "Observability & Tooling", "/libraries/tracing", "Per-operator OpenTelemetry spans, Graphviz DOT, Mermaid, Perfetto, and flamegraphs."),
    ("queryflow-cli", "queryflow-cr/cli", "QueryFlow Extensions", "Observability & Tooling", "/libraries/cli", "Interactive multiline SQL REPL, TableFormatter, and standalone queryflow binary."),

    # --- Foundation: Apache Arrow (arrow-cr) ---
    ("arrow", "arrow-cr/arrow", "Foundation: Apache Arrow", "Core & Buffers", "/libraries/foundation", "Apache Arrow umbrella re-exporting core buffers, schemas, arrays, and compute kernels."),
    ("arrow-buffer", "arrow-cr/arrow-buffer", "Foundation: Apache Arrow", "Core & Buffers", "/libraries/foundation", "64-byte aligned off-GC buffers, MemoryPool, slab caches, and bitmaps."),
    ("arrow-schema", "arrow-cr/arrow-schema", "Foundation: Apache Arrow", "Core & Buffers", "/libraries/foundation", "Arrow DataType hierarchy, Field, Schema, and TimeUnit metadata."),
    ("arrow-array", "arrow-cr/arrow-array", "Foundation: Apache Arrow", "Core & Buffers", "/libraries/foundation", "Columnar arrays, Utf8View, RecordBatch, BatchCursor, Arena, and ColumnArray.from."),
    ("arrow-arith", "arrow-cr/arrow-arith", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Vectorized arithmetic compute kernels over Arrow primitive arrays."),
    ("arrow-cast", "arrow-cr/arrow-cast", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Lossless and explicit type-casting kernels between Arrow DataTypes."),
    ("arrow-ord", "arrow-cr/arrow-ord", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Comparison, sorting, rank, and TopK ordering kernels."),
    ("arrow-select", "arrow-cr/arrow-select", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Take, filter, concat, zip, and SelectionVector materialization kernels."),
    ("arrow-predicate", "arrow-cr/arrow-predicate", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Predicate evaluation and null/boolean mask kernels."),
    ("arrow-row", "arrow-cr/arrow-row", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Order-preserving multi-column RowEncoder for fast hashing and sorting."),
    ("arrow-stats", "arrow-cr/arrow-stats", "Foundation: Apache Arrow", "Compute Kernels", "/libraries/foundation", "Vectorized aggregate and min/max/sum/statistics kernels."),
    ("arrow-ffi", "arrow-cr/arrow-ffi", "Foundation: Apache Arrow", "Interchange & Wire", "/libraries/foundation", "Zero-copy Apache Arrow C Data Interface and C Stream FFI."),
    ("arrow-ipc", "arrow-cr/arrow-ipc", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Apache Arrow IPC File (Feather v2) and IPC Stream readers/writers."),
    ("arrow-file", "arrow-cr/arrow-file", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Shared file I/O, compression, and columnar reader abstractions."),
    ("arrow-dataset", "arrow-cr/arrow-dataset", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Multi-file dataset discovery and partitioned scanning primitives."),
    ("arrow-parquet", "arrow-cr/arrow-parquet", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Native Apache Parquet reader/writer with Zstd/Snappy/Gzip/LZ4 and zone maps."),
    ("arrow-vortex", "arrow-cr/arrow-vortex", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Vortex (.vortex) columnar format reader/writer with zone-map pruning."),
    ("arrow-avro", "arrow-cr/arrow-avro", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Apache Avro binary container reader and writer."),
    ("arrow-orc", "arrow-cr/arrow-orc", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Apache ORC stripe reader/writer with statistics pruning."),
    ("arrow-variant", "arrow-cr/arrow-variant", "Foundation: Apache Arrow", "File Formats", "/libraries/foundation", "Binary semi-structured Variant encoding and zero-copy JSONPath navigation."),
    ("arrow-delta", "arrow-cr/arrow-delta", "Foundation: Apache Arrow", "Lakehouse Formats", "/libraries/foundation", "Delta Lake transaction log reader, checkpoints, and snapshot resolution."),
    ("arrow-iceberg", "arrow-cr/arrow-iceberg", "Foundation: Apache Arrow", "Lakehouse Formats", "/libraries/foundation", "Apache Iceberg v2 metadata, manifest lists, and REST Catalog client."),
    ("arrow-ducklake", "arrow-cr/arrow-ducklake", "Foundation: Apache Arrow", "Lakehouse Formats", "/libraries/foundation", "DuckLake catalog metadata and snapshot reader."),
    ("arrow-flight", "arrow-cr/arrow-flight", "Foundation: Apache Arrow", "Interchange & Wire", "/libraries/foundation", "Apache Arrow Flight gRPC streaming client and server."),
    ("arrow-flight-sql", "arrow-cr/arrow-flight-sql", "Foundation: Apache Arrow", "Interchange & Wire", "/libraries/foundation", "Arrow Flight SQL protocol commands, prepared statements, and metadata."),
    ("arrow-adbc", "arrow-cr/arrow-adbc", "Foundation: Apache Arrow", "Interchange & Wire", "/libraries/foundation", "Arrow Database Connectivity (ADBC) 1.1.0 driver, connection, and statement interfaces."),

    # --- Foundation: Cloud Object Storage (object-store-cr) ---
    ("object-store", "object-store-cr/object-store", "Foundation: Object Storage", "Object Storage", "/libraries/foundation", "Core ObjectStore interface, Registry, local filesystem, in-memory, and HTTP stores."),
    ("object-store-s3", "object-store-cr/object-store-s3", "Foundation: Object Storage", "Object Storage", "/libraries/foundation", "Amazon S3 and S3-compatible (MinIO, R2, Tigris) ObjectStore backend."),
    ("object-store-gcs", "object-store-cr/object-store-gcs", "Foundation: Object Storage", "Object Storage", "/libraries/foundation", "Google Cloud Storage (GCS) ObjectStore backend."),
    ("object-store-azure", "object-store-cr/object-store-azure", "Foundation: Object Storage", "Object Storage", "/libraries/foundation", "Azure Blob Storage ObjectStore backend."),

    # --- Foundation: SQL Parser (sql-parser-cr) ---
    ("sql-parser", "sql-parser-cr/sql-parser", "Foundation: SQL Parser", "SQL Parser", "/libraries/foundation", "Extensible SQL lexer, AST, and ANSI/PostgreSQL/Streaming dialect parser."),
]


def slim_location(loc: dict | None) -> dict | None:
    if not loc:
        return None
    out = {}
    if loc.get("filename"):
        out["f"] = loc["filename"]
    if loc.get("line_number"):
        out["l"] = loc["line_number"]
    if loc.get("url"):
        out["u"] = loc["url"]
    return out or None


def slim_method(m: dict) -> dict:
    out: dict = {
        "id": m.get("html_id", ""),
        "name": m.get("name", ""),
    }
    if m.get("args_string"):
        out["sig"] = m["args_string"]
    elif m.get("def") and m["def"].get("return_type"):
        out["sig"] = f" : {m['def']['return_type']}"
    if m.get("abstract"):
        out["abstract"] = True
    doc = (m.get("doc") or "").strip()
    if doc:
        out["doc"] = doc
    summary = (m.get("summary") or "").strip()
    if summary and not doc:
        out["summary"] = summary
    loc = slim_location(m.get("location"))
    if loc:
        out["loc"] = loc
    return out


def slim_const(c: dict) -> dict:
    out: dict = {
        "name": c.get("name", ""),
        "value": c.get("value", ""),
    }
    doc = (c.get("doc") or "").strip()
    if doc:
        out["doc"] = doc
    return out


def flatten_types(node: dict, out_list: list[dict], top_methods: dict) -> None:
    """Recursively flatten Crystal's nested type tree into a clean sorted list."""
    if node.get("program"):
        # Capture any top-level methods/macros/constants if present
        for key in ("class_methods", "instance_methods", "macros"):
            items = node.get(key) or []
            if items:
                top_methods[key] = [slim_method(m) for m in items]
        if node.get("constants"):
            top_methods["constants"] = [slim_const(c) for c in node["constants"]]
        for sub in node.get("types") or []:
            flatten_types(sub, out_list, top_methods)
        return

    full_name = node.get("full_name", "")
    entry: dict = {
        "id": full_name,
        "name": node.get("name", ""),
        "kind": node.get("kind", "class"),
    }
    ns = node.get("namespace")
    if ns and ns.get("full_name"):
        entry["ns"] = ns["full_name"]
    if node.get("abstract"):
        entry["abstract"] = True
    if node.get("alias"):
        entry["alias"] = True
        if node.get("aliased"):
            entry["aliased"] = node["aliased"]
    if node.get("enum"):
        entry["enum"] = True
    if node.get("superclass") and node["superclass"].get("full_name"):
        entry["super"] = node["superclass"]["full_name"]
    anc = [a["full_name"] for a in (node.get("ancestors") or []) if a.get("full_name")]
    if anc:
        entry["ancestors"] = anc
    inc = [m["full_name"] for m in (node.get("included_modules") or []) if m.get("full_name")]
    if inc:
        entry["includes"] = inc
    ext = [m["full_name"] for m in (node.get("extended_modules") or []) if m.get("full_name")]
    if ext:
        entry["extends"] = ext
    subs = [s["full_name"] for s in (node.get("subclasses") or []) if s.get("full_name")]
    if subs:
        entry["subclasses"] = subs
    inc_by = [s["full_name"] for s in (node.get("including_types") or []) if s.get("full_name")]
    if inc_by:
        entry["included_by"] = inc_by

    doc = (node.get("doc") or "").strip()
    if doc:
        entry["doc"] = doc
    locs = [x for x in (slim_location(l) for l in (node.get("locations") or [])) if x]
    if locs:
        entry["locs"] = locs[:3]

    consts = [slim_const(c) for c in (node.get("constants") or [])]
    if consts:
        entry["consts"] = consts

    ctors = [slim_method(m) for m in (node.get("constructors") or [])]
    if ctors:
        entry["ctors"] = ctors
    cm = [slim_method(m) for m in (node.get("class_methods") or [])]
    if cm:
        entry["cm"] = cm
    im = [slim_method(m) for m in (node.get("instance_methods") or [])]
    if im:
        entry["im"] = im
    macros = [slim_method(m) for m in (node.get("macros") or [])]
    if macros:
        entry["macros"] = macros

    children = [sub["full_name"] for sub in (node.get("types") or []) if sub.get("full_name")]
    if children:
        entry["children"] = children

    out_list.append(entry)
    for sub in node.get("types") or []:
        flatten_types(sub, out_list, top_methods)


def locate_shard_dir(shard: str, roots: list[str]) -> str | None:
    for root in roots:
        for candidate in (
            os.path.join(root, shard),
            os.path.join(root, "shards", shard),
            os.path.join(root, shard, shard),
        ):
            if os.path.isdir(os.path.join(candidate, "src")):
                return candidate
    return None


def build_crystal_path(roots: list[str], extra_libs: list[str], env: dict) -> str:
    paths: list[str] = []
    seen: set[str] = set()

    def add(p: str) -> None:
        ap = os.path.abspath(p)
        if ap not in seen and os.path.isdir(ap):
            seen.add(ap)
            paths.append(ap)

    for root in roots:
        for pattern in ("shards/*/src", "*/src", "*/*/src", "lib"):
            for match in sorted(glob.glob(os.path.join(root, pattern))):
                add(match)
        add(os.path.join(root, "shards", "queryflow", "lib"))

    for p in extra_libs:
        add(p)

    base_cp = subprocess.check_output(["crystal", "env", "CRYSTAL_PATH"], env=env, text=True).strip()
    for p in base_cp.split(":"):
        if p:
            add(p)

    return ":".join(paths)


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate per-shard Crystal API JSON docs.")
    parser.add_argument("--out", default="docs/public/api-data", help="Output directory")
    parser.add_argument(
        "--roots",
        nargs="+",
        default=[
            "/Users/stephenbelanger/Code/crystal/querious",
            "/Users/stephenbelanger/Code/crystal/arrow",
            "/Users/stephenbelanger/Code/crystal/object-store",
            "/Users/stephenbelanger/Code/crystal/sql-parser",
        ],
        help="Search roots for shard directories",
    )
    parser.add_argument("--extra-lib", action="append", default=[], help="Extra lib/CRYSTAL_PATH entries")
    parser.add_argument("--workers", type=int, default=4, help="Parallel crystal docs workers")
    parser.add_argument("--ref", default="main", help="Git refname for GitHub source links")
    args = parser.parse_args()

    out_dir = os.path.abspath(args.out)
    os.makedirs(out_dir, exist_ok=True)

    base_env = os.environ.copy()
    base_env["PATH"] = ":".join(p for p in base_env.get("PATH", "").split(":") if "swiftly" not in p)
    cp = build_crystal_path(args.roots, args.extra_lib, base_env)

    jobs = []
    missing = []
    for meta in SHARD_CATALOG:
        shard = meta[0]
        sdir = locate_shard_dir(shard, args.roots)
        if not sdir:
            missing.append(shard)
            continue
        entry_file = os.path.join(sdir, "src", f"{shard}.cr")
        if not os.path.isfile(entry_file):
            crs = sorted(glob.glob(os.path.join(sdir, "src", "*.cr")))
            if not crs:
                missing.append(shard)
                continue
            entry_file = crs[0]
        jobs.append((meta, sdir, entry_file))

    if missing:
        print(f"WARNING: Could not locate {len(missing)} shard(s): {', '.join(missing)}", file=sys.stderr)

    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    def run_one(item):
        meta, sdir, entry_file = item
        shard, repo, group, subgroup, guide, summary = meta
        env = base_env.copy()
        env["CRYSTAL_PATH"] = f"{os.path.join(sdir, 'src')}:{cp}"
        cmd = [
            "crystal",
            "docs",
            "--format=json",
            f"--project-name={shard}",
            f"--source-refname={args.ref}",
            f"--source-url-pattern=https://github.com/{repo}/blob/%{{refname}}/%{{path}}#L%{{line}}",
            os.path.relpath(entry_file, sdir),
        ]
        res = subprocess.run(cmd, cwd=sdir, env=env, capture_output=True, text=True)
        if res.returncode != 0:
            return (shard, False, res.stderr.strip()[:1200], None)

        # Strip any non-JSON warning lines before first '{'
        stdout = res.stdout
        brace = stdout.find("{")
        if brace < 0:
            return (shard, False, f"No JSON output. stderr={res.stderr[:400]}", None)
        raw = json.loads(stdout[brace:])

        types: list[dict] = []
        top_methods: dict = {}
        flatten_types(raw["program"], types, top_methods)
        types.sort(key=lambda t: t["id"].lower())

        method_count = sum(
            len(t.get("ctors", []))
            + len(t.get("cm", []))
            + len(t.get("im", []))
            + len(t.get("macros", []))
            for t in types
        ) + sum(len(top_methods.get(k, [])) for k in ("class_methods", "instance_methods", "macros"))
        const_count = sum(len(t.get("consts", [])) for t in types) + len(top_methods.get("constants", []))

        payload = {
            "shard": shard,
            "repo": repo,
            "group": group,
            "subgroup": subgroup,
            "guide": guide,
            "summary": summary,
            "ref": args.ref,
            "generated_at": generated_at,
            "stats": {
                "types": len(types),
                "methods": method_count,
                "constants": const_count,
            },
            "types": types,
        }
        if top_methods:
            payload["top_level"] = top_methods

        out_path = os.path.join(out_dir, f"{shard}.json")
        raw_str = json.dumps(payload, separators=(",", ":"), ensure_ascii=False)
        with open(out_path, "w", encoding="utf-8") as fh:
            fh.write(raw_str)

        manifest_entry = {
            "shard": shard,
            "repo": repo,
            "group": group,
            "subgroup": subgroup,
            "guide": guide,
            "summary": summary,
            "stats": payload["stats"],
            "bytes": len(raw_str.encode("utf-8")),
            "top_types": [t["id"] for t in types[:8]],
        }
        return (shard, True, "", manifest_entry)

    results = []
    failures = []
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        for shard, ok, err, mentry in pool.map(run_one, jobs):
            if ok:
                results.append(mentry)
                st = mentry["stats"]
                print(f"OK    {shard:28s} {st['types']:4d} types, {st['methods']:5d} methods, {mentry['bytes']/1024:6.1f} KB")
            else:
                failures.append((shard, err))
                print(f"FAIL  {shard:28s} {err.splitlines()[0] if err else 'unknown error'}", file=sys.stderr)

    # Preserve catalog ordering in manifest
    order = {m[0]: i for i, m in enumerate(SHARD_CATALOG)}
    results.sort(key=lambda r: order.get(r["shard"], 999))

    totals = {
        "shards": len(results),
        "types": sum(r["stats"]["types"] for r in results),
        "methods": sum(r["stats"]["methods"] for r in results),
        "constants": sum(r["stats"]["constants"] for r in results),
        "bytes": sum(r["bytes"] for r in results),
    }

    manifest = {
        "generated_at": generated_at,
        "ref": args.ref,
        "totals": totals,
        "shards": results,
    }
    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, indent=2, ensure_ascii=False)

    print(
        f"\nGenerated {totals['shards']} shards: {totals['types']} types, "
        f"{totals['methods']} methods/macros, {totals['constants']} constants "
        f"({totals['bytes'] / (1024 * 1024):.2f} MB uncompressed JSON)."
    )

    if failures or missing:
        for shard, err in failures:
            print(f"\n--- FAIL {shard} ---\n{err}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
