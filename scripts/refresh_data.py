
import csv
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

url = os.environ["TORVIK_CSV_URL"]

request = urllib.request.Request(
    url,
    headers={"User-Agent": "BucketBets/1.0"}
)

with urllib.request.urlopen(request, timeout=45) as response:
    lines = response.read().decode("utf-8-sig").splitlines()

reader = csv.DictReader(lines)
teams = []

for row in reader:
    try:
        teams.append({
            "team": row["team"].strip(),
            "adj_o": float(row["adjoe"]),
            "adj_d": float(row["adjde"]),
            "adj_t": 65.0,
            "adj_em": round(
                float(row["adjoe"]) - float(row["adjde"]), 3
            ),
            "conf": row.get("conf", ""),
            "record": row.get("record", ""),
            "barthag": float(row.get("barthag") or 0),
            "rank": int(float(row["rank"]))
        })
    except (ValueError, TypeError, KeyError):
        continue

if len(teams) < 100:
    sys.exit(f"Only {len(teams)} teams imported. Aborting.")

output = {
    "source": "Bart Torvik",
    "updated_at": datetime.now(timezone.utc).isoformat(),
    "teams": teams
}

Path("data").mkdir(exist_ok=True)

with open("data/teams.json", "w") as file:
    json.dump(output, file, indent=2)

print(f"Imported {len(teams)} teams.")
