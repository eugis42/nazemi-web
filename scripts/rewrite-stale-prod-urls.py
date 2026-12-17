#!/usr/bin/env python3
"""
Rewrite stale cutover URLs in LIVE Payload tables only (skip _…_v).

Usage (on VPS, from ~/nazemi, DATABASE_URL in env):
  python3 scripts/rewrite-stale-prod-urls.py --dry-run
  python3 scripts/rewrite-stale-prod-urls.py --apply

Rules (confirmed):
  - ?site=flowmakers → https://flowmakers.nazemi.cz/<path> (drop site, keep other qs)
  - ?site=nanebi → https://nanebi.nazemi.cz/<path>
  - other novy.nazemi.cz → https://nazemi.cz/<path>
  - novy …/api/media/file/… → /api/media/file/…
  - flowmakers.cz apex → https://flowmakers.nazemi.cz
  - /admin/collections/… hrefs → stripped to empty string
  - live tables only (never *_v / _*_v*)
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import psycopg2
from psycopg2.extras import RealDictCursor

NOVY_HOSTS = {"novy.nazemi.cz", "www.novy.nazemi.cz"}
FLOWMAKERS_APEX = {"flowmakers.cz", "www.flowmakers.cz"}

# Absolute URL-ish tokens we may rewrite inside text/json.
URL_RE = re.compile(
    r"""(?:https?://(?:www\.)?(?:novy\.nazemi\.cz|flowmakers\.cz)|(?<![\w.-])flowmakers\.cz)[^\s"'<>\\]*""",
    re.IGNORECASE,
)

ADMIN_RE = re.compile(
    r"""https?://(?:www\.)?novy\.nazemi\.cz/admin/collections/[^\s"'<>\\]*""",
    re.IGNORECASE,
)


def rewrite_url(raw: str) -> str | None:
    """Return new URL, or '' to strip, or None if unchanged."""
    s = raw.strip()
    if not s:
        return None

    # Bare apex without scheme (broken relative) — only exact-ish host forms.
    bare = s.lower().rstrip("/")
    if bare in ("flowmakers.cz", "www.flowmakers.cz"):
        return "https://flowmakers.nazemi.cz"

    # Admin leaks → strip
    if ADMIN_RE.fullmatch(s) or "/admin/collections/" in s.lower() and "novy.nazemi.cz" in s.lower():
        return ""

    # Ensure parseable
    candidate = s
    if candidate.lower().startswith("flowmakers.cz") or candidate.lower().startswith("www.flowmakers.cz"):
        candidate = "https://" + candidate

    try:
        parts = urlsplit(candidate)
    except Exception:
        return None

    host = (parts.hostname or "").lower()
    if host not in NOVY_HOSTS and host not in FLOWMAKERS_APEX:
        return None

    # Media on novy → relative
    if host in NOVY_HOSTS and parts.path.startswith("/api/media/"):
        q = f"?{parts.query}" if parts.query else ""
        frag = f"#{parts.fragment}" if parts.fragment else ""
        return f"{parts.path}{q}{frag}"

    if host in FLOWMAKERS_APEX:
        return urlunsplit(("https", "flowmakers.nazemi.cz", parts.path or "/", parts.query, parts.fragment))

    # novy host
    qs = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)]
    site = None
    kept = []
    for k, v in qs:
        if k == "site":
            site = v
        else:
            kept.append((k, v))

    if site == "flowmakers":
        new_host = "flowmakers.nazemi.cz"
    elif site == "nanebi":
        new_host = "nanebi.nazemi.cz"
    else:
        new_host = "nazemi.cz"

    path = parts.path or "/"
    new_query = urlencode(kept, doseq=True)
    return urlunsplit(("https", new_host, path, new_query, parts.fragment))


def rewrite_text(value: str) -> tuple[str, list[tuple[str, str]]]:
    changes: list[tuple[str, str]] = []

    def repl(m: re.Match[str]) -> str:
        old = m.group(0)
        # Trim trailing punctuation often captured from prose
        trail = ""
        core = old
        while core and core[-1] in ".,);]":
            trail = core[-1] + trail
            core = core[:-1]
        new = rewrite_url(core)
        if new is None:
            return old
        changes.append((core, new))
        return new + trail

    # First strip admin URLs explicitly (may overlap URL_RE)
    def admin_repl(m: re.Match[str]) -> str:
        old = m.group(0)
        changes.append((old, ""))
        return ""

    out = ADMIN_RE.sub(admin_repl, value)
    out = URL_RE.sub(repl, out)
    return out, changes


def rewrite_json_value(val, changes: list[tuple[str, str]]):
    if isinstance(val, str):
        new, ch = rewrite_text(val)
        changes.extend(ch)
        return new
    if isinstance(val, list):
        return [rewrite_json_value(x, changes) for x in val]
    if isinstance(val, dict):
        return {k: rewrite_json_value(v, changes) for k, v in val.items()}
    return val


def is_version_table(name: str) -> bool:
    # Payload versions: _stranky_v, stranky_v, _publikace_v_blocks_…
    if name.startswith("_") and "_v" in name:
        return True
    if name.endswith("_v"):
        return True
    return False


def main() -> int:
    ap = argparse.ArgumentParser()
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--dry-run", action="store_true")
    g.add_argument("--apply", action="store_true")
    args = ap.parse_args()

    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        print("error: DATABASE_URL missing", file=sys.stderr)
        return 2

    conn = psycopg2.connect(database_url)
    conn.autocommit = False
    cur = conn.cursor(cursor_factory=RealDictCursor)

    cur.execute(
        """
        SELECT c.table_name, c.column_name, c.data_type
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
        WHERE c.table_schema = 'public'
          AND t.table_type = 'BASE TABLE'
          AND c.data_type IN ('text', 'character varying', 'json', 'jsonb')
        ORDER BY c.table_name, c.column_name
        """
    )
    columns = [r for r in cur.fetchall() if not is_version_table(r["table_name"])]

    # Only touch columns that currently contain stale hosts (live tables).
    stale_pat = r"(novy\.nazemi\.cz|flowmakers\.cz)"
    plan: list[dict] = []

    for col in columns:
        table, column, dtype = col["table_name"], col["column_name"], col["data_type"]
        # Skip pure id-ish / system if somehow matched — still OK to scan.
        cur.execute(
            f'SELECT COUNT(*) AS n FROM "{table}" WHERE "{column}"::text ~ %s',
            (stale_pat,),
        )
        n = cur.fetchone()["n"]
        if n == 0:
            continue

        cur.execute(
            f'SELECT ctid::text AS ctid, "{column}" AS val FROM "{table}" WHERE "{column}"::text ~ %s',
            (stale_pat,),
        )
        rows = cur.fetchall()
        for row in rows:
            changes: list[tuple[str, str]] = []
            val = row["val"]
            if dtype in ("json", "jsonb"):
                if isinstance(val, str):
                    try:
                        parsed = json.loads(val)
                    except Exception:
                        new_text, changes = rewrite_text(val)
                        new_val = new_text
                    else:
                        new_val = rewrite_json_value(parsed, changes)
                else:
                    new_val = rewrite_json_value(val, changes)
                # Serialize compare via json
                old_dump = json.dumps(val, sort_keys=True, ensure_ascii=False) if not isinstance(val, str) else val
                new_dump = json.dumps(new_val, sort_keys=True, ensure_ascii=False)
                if not changes and old_dump == new_dump:
                    # fallback: text replace on dump if regex missed structure
                    new_text, changes = rewrite_text(old_dump if isinstance(val, str) else json.dumps(val, ensure_ascii=False))
                    if not changes:
                        continue
                    new_val = json.loads(new_text) if dtype in ("json", "jsonb") else new_text
            else:
                if not isinstance(val, str):
                    val = str(val)
                new_val, changes = rewrite_text(val)
                if not changes:
                    continue

            plan.append(
                {
                    "table": table,
                    "column": column,
                    "dtype": dtype,
                    "ctid": row["ctid"],
                    "changes": changes,
                    "new_val": new_val,
                }
            )

    # Summary
    pair_counts: dict[tuple[str, str], int] = {}
    for item in plan:
        for old, new in item["changes"]:
            pair_counts[(old, new)] = pair_counts.get((old, new), 0) + 1

    print(f"LIVE rows to update: {len(plan)}")
    print(f"Distinct old→new pairs: {len(pair_counts)}")
    print("--- pairs ---")
    for (old, new), cnt in sorted(pair_counts.items(), key=lambda x: (-x[1], x[0][0])):
        print(f"{cnt:4d}  {old!r}  →  {new!r}")
    print("--- by table.column ---")
    tc: dict[str, int] = {}
    for item in plan:
        k = f"{item['table']}.{item['column']}"
        tc[k] = tc.get(k, 0) + 1
    for k, cnt in sorted(tc.items(), key=lambda x: -x[1]):
        print(f"{cnt:4d}  {k}")

    if args.dry_run:
        conn.rollback()
        print("DRY-RUN complete — no writes.")
        return 0

    # APPLY
    for item in plan:
        table, column, dtype = item["table"], item["column"], item["dtype"]
        if dtype in ("json", "jsonb"):
            cur.execute(
                f'UPDATE "{table}" SET "{column}" = %s::jsonb WHERE ctid = %s::tid',
                (json.dumps(item["new_val"], ensure_ascii=False), item["ctid"]),
            )
        else:
            cur.execute(
                f'UPDATE "{table}" SET "{column}" = %s WHERE ctid = %s::tid',
                (item["new_val"], item["ctid"]),
            )

    # Post-check live stale counts (exclude version tables in Python)
    cur.execute(
        """
        SELECT c.table_name, c.column_name
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
        WHERE c.table_schema = 'public'
          AND t.table_type = 'BASE TABLE'
          AND c.data_type IN ('text', 'character varying', 'json', 'jsonb')
        """
    )
    remain = 0
    remain_detail = []
    for r in cur.fetchall():
        if is_version_table(r["table_name"]):
            continue
        cur.execute(
            f'SELECT COUNT(*) AS n FROM "{r["table_name"]}" WHERE "{r["column_name"]}"::text ~ %s',
            (stale_pat,),
        )
        n = cur.fetchone()["n"]
        if n:
            remain += n
            remain_detail.append(f'{r["table_name"]}.{r["column_name"]}={n}')

    if remain:
        conn.rollback()
        print("ERROR: live stale hits remain after rewrite; rolled back:", remain_detail, file=sys.stderr)
        return 1

    conn.commit()
    print(f"APPLY OK — updated {len(plan)} live rows; live stale count 0.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
