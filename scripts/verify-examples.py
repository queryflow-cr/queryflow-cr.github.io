#!/usr/bin/env python3
"""Extract and type-check standalone Crystal examples from docs/**/*.md."""

from concurrent.futures import ThreadPoolExecutor
import glob
import os
import re
import subprocess
import sys
import tempfile

FENCE_RE = re.compile(r"```crystal\n(.*?)\n```", re.DOTALL)


def main() -> int:
    docs_dir = os.path.abspath("docs")
    md_files = sorted(glob.glob(os.path.join(docs_dir, "**", "*.md"), recursive=True))

    snippets = []
    for path in md_files:
        rel = os.path.relpath(path, docs_dir)
        text = open(path, encoding="utf-8").read()
        for idx, match in enumerate(FENCE_RE.finditer(text), 1):
            code = match.group(1)
            if 'require "' in code:
                snippets.append((rel, idx, code))

    print(f"Found {len(snippets)} standalone Crystal examples across {len(md_files)} markdown files.")
    workers = int(os.environ.get("DOCS_CHECK_WORKERS", "2"))

    def check_one(item):
        i, (rel, idx, code) = item
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, f"example_{idx}.cr")
            with open(src, "w", encoding="utf-8") as fh:
                fh.write(code)
            env = os.environ.copy()
            env["CRYSTAL_CACHE_DIR"] = os.path.join(
                tempfile.gettempdir(), f"crystal-cache-docs-ci-{i % workers}"
            )
            res = subprocess.run(
                ["crystal", "build", "--no-codegen", src],
                env=env,
                capture_output=True,
                text=True,
            )
            return rel, idx, res.returncode, res.stderr.strip()

    failures = []
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for rel, idx, rc, err in pool.map(check_one, enumerate(snippets)):
            if rc != 0:
                failures.append((rel, idx, err))
                print(f"FAIL  {rel} #{idx}")
            else:
                print(f"PASS  {rel} #{idx}")

    print(f"\nVerified {len(snippets) - len(failures)}/{len(snippets)} examples.")
    if failures:
        for rel, idx, err in failures:
            print(f"\n--- {rel} #{idx} ---\n{err[:1200]}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
