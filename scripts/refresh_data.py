import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

CSV_PATH = Path("data/torvik.csv")
OUTPUT_PATH = Path("data/teams.json")

if not CSV_PATH.exists():
    sys.exit(f"CSV file not found: {CSV_PATH}")

with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as file:
    sample = file.read(4096)
    file.seek(0)

    # Torvik exports may be comma- or tab-delimited.
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",\t;")
    except csv.Error:
        dialect = csv.excel_tab if "\t" in sample.splitlines()[0] else csv.excel

    reader = csv.reader(file, dialect)
    headers = [header.strip() for header in next(reader)]

    required = ["rank", "team", "conf", "record", "adjoe", "adjde", "barthag", "adjt"]
    missing = [name for name in required if name not in headers]
    if missing:
        sys.exit("CSV is missing required columns: " + ", ".join(missing))

    # The export contains two columns named 'rank'; use the FIRST one.
    columns = {name: headers.index(name) for name in required}
    teams = []

    for line_number, row in enumerate(reader, start=2):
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
                "barthag": float(row[columns["barthag"]])
            })
        except (ValueError, IndexError):
            continue

if len(teams) < 100:
    sys.exit(f"Only {len(teams)} teams imported. Check CSV format; expected at least 100.")

teams.sort(key=lambda team: team["rank"])

output = {
    "source": "Bart Torvik (manual CSV upload)",
    "updated_at": datetime.now(timezone.utc).isoformat(),
    "team_count": len(teams),
    "teams": teams
}

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
with OUTPUT_PATH.open("w", encoding="utf-8") as file:
    json.dump(output, file, indent=2)

print(f"Successfully imported {len(teams)} teams from {CSV_PATH}.")
