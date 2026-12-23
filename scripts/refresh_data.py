import csv
import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

CSV_PATH = Path("data/torvik.csv")
FACTORS_PATH = Path("data/torvik_four_factors.csv")
OUTPUT_PATH = Path("data/teams.json")


def read_table(path):
    with path.open("r", encoding="utf-8-sig", newline="") as file:
        sample = file.read(8192)
        file.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",\t;|")
        except csv.Error:
            first = sample.splitlines()[0] if sample else ""
            delimiter = "\t" if "\t" in first else ("|" if "|" in first else ",")
            dialect = csv.excel_tab if delimiter == "\t" else csv.excel
            dialect.delimiter = delimiter
        reader = csv.reader(file, dialect)
        headers = [header.strip() for header in next(reader)]
        return headers, list(reader)


def clean_name(value):
    value = unicodedata.normalize("NFKD", str(value or ""))
    value = "".join(ch for ch in value if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]", "", value.lower())


def number(value):
    try:
        value = str(value).strip().replace("%", "")
        if not value or value.lower() in {"nan", "null", "none", "-"}:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def column_index(headers, choices):
    normalized = {re.sub(r"[^a-z0-9]", "", h.lower()): i for i, h in enumerate(headers)}
    for choice in choices:
        key = re.sub(r"[^a-z0-9]", "", choice.lower())
        if key in normalized:
            return normalized[key]
    return None


if not CSV_PATH.exists():
    sys.exit(f"CSV file not found: {CSV_PATH}")

headers, rows = read_table(CSV_PATH)
required = ["rank", "team", "conf", "record", "adjoe", "adjde", "barthag", "adjt"]
missing = [name for name in required if name not in headers]
if missing:
    sys.exit("Ratings CSV is missing required columns: " + ", ".join(missing))

# The ratings export contains two columns named 'rank'; use the FIRST one.
columns = {name: headers.index(name) for name in required}
teams = []
for row in rows:
    try:
        team = row[columns["team"]].strip()
        if not team:
            continue
        adj_o = float(row[columns["adjoe"]])
        adj_d = float(row[columns["adjde"]])
        teams.append({
            "team": team,
            "conf": row[columns["conf"]].strip(),
            "record": row[columns["record"]].strip(),
            "rank": int(float(row[columns["rank"]])),
            "adj_o": adj_o,
            "adj_d": adj_d,
            "adj_t": float(row[columns["adjt"]]),
            "adj_em": round(adj_o - adj_d, 3),
            "barthag": float(row[columns["barthag"]]),
        })
    except (ValueError, IndexError):
        continue

if len(teams) < 100:
    sys.exit(f"Only {len(teams)} teams imported. Check CSV format; expected at least 100.")

# Four-factor fields are optional until Torvik publishes the current-season file.
factor_fields = {
    "orb_pct": ["or_percent", "oreb_pct", "orb_pct", "orb", "oreb", "or"],
    "drb_pct": ["dr_percent", "dreb_pct", "drb_pct", "drb", "dreb", "dr"],
    "tov_pct": ["to_percent", "tov_pct", "tor", "tov", "to"],
    "tov_pct_def": ["to_percent_def", "tov_pct_def", "tor_def", "tord", "to_def", "todef", "forced_tov_pct"],
    "ftr": ["ftr", "ft_rate", "ftr_pct", "free_throw_rate"],
    "ftr_def": ["ftr_def", "ft_rate_def", "ftrd", "free_throw_rate_allowed"],
}
factor_rows = {}
factor_status = "unavailable"
if FACTORS_PATH.exists():
    try:
        f_headers, f_rows = read_table(FACTORS_PATH)
        team_col = column_index(f_headers, ["team_name", "team", "school"])
        factor_cols = {field: column_index(f_headers, aliases) for field, aliases in factor_fields.items()}
        missing_factor_cols = [field for field, index in factor_cols.items() if index is None]
        if team_col is None:
            raise ValueError("No team-name column found in four-factors CSV.")
        if missing_factor_cols:
            raise ValueError("Missing four-factor columns: " + ", ".join(missing_factor_cols))
        for row in f_rows:
            if team_col >= len(row):
                continue
            name = clean_name(row[team_col])
            if not name:
                continue
            factor_rows[name] = {
                field: number(row[index]) if index < len(row) else None
                for field, index in factor_cols.items()
            }
        factor_status = "loaded" if factor_rows else "empty"
    except Exception as exc:
        print(f"WARNING: Four-factors CSV could not be parsed: {exc}")
        factor_rows = {}
        factor_status = "parse_error"

matched = 0
for team in teams:
    factors = factor_rows.get(clean_name(team["team"]))
    for field in factor_fields:
        team[field] = factors.get(field) if factors else None
    team["four_factors_available"] = bool(factors and all(factors.get(k) is not None for k in factor_fields))
    if team["four_factors_available"]:
        matched += 1

teams.sort(key=lambda team: team["rank"])
output = {
    "source": "Bart Torvik team results + four factors",
    "updated_at": datetime.now(timezone.utc).isoformat(),
    "team_count": len(teams),
    "four_factors_status": factor_status,
    "four_factors_team_count": matched,
    "teams": teams,
}
OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
with OUTPUT_PATH.open("w", encoding="utf-8") as file:
    json.dump(output, file, indent=2)

print(f"Imported {len(teams)} teams from {CSV_PATH}.")
print(f"Matched four-factor data for {matched}/{len(teams)} teams (status: {factor_status}).")
