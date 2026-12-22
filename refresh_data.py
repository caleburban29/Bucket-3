#!/usr/bin/env python3
"""Refresh team ratings from a permitted Bart Torvik CSV export.

Set TORVIK_CSV_URL to an export URL that you are authorized to access.
No login bypass, cookie replay, or undocumented scraping is performed.
"""
import csv, io, json, os, sys
from datetime import datetime, timezone
from urllib.request import Request, urlopen

COLUMN_ALIASES = {
    "team": ["team", "team_name", "school"],
    "adj_o": ["adj_o", "adjo", "adjoe", "adj offense", "adj_offense"],
    "adj_d": ["adj_d", "adjd", "adjde", "adj defense", "adj_defense"],
    "adj_t": ["adj_t", "adjt", "adj_tempo", "adj tempo", "tempo"],
    "barthag": ["barthag", "bar thag", "win_pct", "win probability"],
    "conf": ["conf", "conference"],
    "record": ["record", "w-l", "wl"]
}

def normalize_header(value):
    return str(value or "").strip().lower().replace("-", "_")

def pick(row, aliases):
    normalized = {normalize_header(k): v for k, v in row.items()}
    for alias in aliases:
        key = normalize_header(alias)
        if key in normalized and normalized[key] not in (None, ""):
            return normalized[key]
    return None

def number(value, default=None):
    if value is None or str(value).strip() == "":
        return default
    try:
        return float(str(value).replace("%", "").strip()) / (100 if "%" in str(value) else 1)
    except ValueError:
        return default

def main():
    # Torvik labels seasons by ending year (e.g. 2027 for 2026-27).
    now = datetime.now(timezone.utc)
    season_year = now.year + (1 if now.month >= 7 else 0)
    url = os.environ.get("TORVIK_CSV_URL", f"https://barttorvik.com/{season_year}_team_results.csv").strip()
    if not url.startswith("https://"):
        print("Refusing non-HTTPS data URL.", file=sys.stderr)
        return 2
    req = Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; BucketBetsDataRefresh/1.0; +https://github.com/)"})
    try:
        with urlopen(req, timeout=30) as response:
            raw = response.read().decode("utf-8-sig")
    except Exception as exc:
        print(f"Torvik export retrieval failed: {exc}", file=sys.stderr)
        return 1
    reader = csv.DictReader(io.StringIO(raw))
    if not reader.fieldnames:
        print("CSV has no header row.", file=sys.stderr)
        return 1
    teams = []
    for row in reader:
        team = pick(row, COLUMN_ALIASES["team"])
        off = number(pick(row, COLUMN_ALIASES["adj_o"]))
        defense = number(pick(row, COLUMN_ALIASES["adj_d"]))
        tempo = number(pick(row, COLUMN_ALIASES["adj_t"]))
        if not team or None in (off, defense, tempo):
            continue
        teams.append({
            "team": team.strip(),
            "conf": pick(row, COLUMN_ALIASES["conf"]) or "",
            "record": pick(row, COLUMN_ALIASES["record"]) or "",
            "adj_o": off, "adj_d": defense, "adj_t": tempo,
            "barthag": number(pick(row, COLUMN_ALIASES["barthag"]), 0)
        })
    if len(teams) < 100:
        print(f"Only {len(teams)} valid teams parsed; refusing to overwrite data.", file=sys.stderr)
        return 1
    output = {
        "updated_at": datetime.now(timezone.utc).isoformat(timespec="minutes"),
        "source": "Bart Torvik permitted CSV export",
        "teams": teams
    }
    os.makedirs("data", exist_ok=True)
    with open("data/teams.json", "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2)
        f.write("\\n")
    print(f"Saved {len(teams)} teams.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
