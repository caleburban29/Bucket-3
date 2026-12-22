
import csv
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = os.environ.get("TORVIK_CSV_URL")

if not URL:
    sys.exit("ERROR: TORVIK_CSV_URL secret is missing.")

if not URL.startswith("https://barttorvik.com/"):
    sys.exit("ERROR: Unexpected Torvik URL.")

request = urllib.request.Request(
    URL,
    headers={"User-Agent": "BucketBets-Personal-Analytics/1.0"}
)

try:
    with urllib.request.urlopen(request, timeout=45) as response:
        csv_text = response.read().decode("utf-8-sig")
except Exception as error:
    sys.exit(f"ERROR downloading Torvik data: {error}")

reader = csv.DictReader(csv_text.splitlines())

required = {"team", "adjoe", "adjde", "adjt"}

if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
    sys.exit(
        f"ERROR: Unexpected CSV headers: {reader.fieldnames}"
    )

teams = []

for row in reader:
    try:
        team = row["team"].strip()

        if not team:
            continue

        adj_o = float(row["adjoe"])
        adj_d = float(row["adjde"])
        adj_t = float(row["adjt"])

        team_data = {
            "team": team,
            "adj_o": adj_o,
            "adj_d": adj_d,
            "adj_t": adj_t,
            "adj_em": round(adj_o - adj_d, 3),
            "conf": row.get("conf", ""),
            "record": row.get("record", ""),
            "barthag": float(row.get("barthag") or 0),
            "rank": int(float(row.get("rank") or 0))
        }

        teams.append(team_data)

    except (ValueError, TypeError, KeyError):
        continue

if len(teams) < 100:
    sys.exit(
        f"ERROR: Only {len(teams)} valid teams found. "
        "Existing data will not be overwritten."
    )

output = {
    "source": "Bart Torvik",
    "updated_at": datetime.now(timezone.utc).isoformat(),
    "teams": teams
}

output_path = Path("data/teams.json")
output_path.parent.mkdir(parents=True, exist_ok=True)

with output_path.open("w", encoding="utf-8") as file:
    json.dump(output, file, indent=2)

print(f"Successfully imported {len(teams)} teams from Torvik.")
