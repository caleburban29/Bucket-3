#!/usr/bin/env python3
"""Download Bart Torvik's current-season four-factors CSV.

Torvik occasionally returns HTTP 403 to automated clients. In that case, retain
any existing CSV and let the main importer continue with the last available data.
"""
import os
import sys
import tempfile
import urllib.error
import urllib.request
from datetime import date
from pathlib import Path

OUT = Path("data/torvik_four_factors.csv")
USER_AGENT = "Mozilla/5.0 (hoopR; +https://hoopR.sportsdataverse.org)"


def current_season_end_year():
    today = date.today()
    return today.year + 1 if today.month >= 7 else today.year


def main():
    season = int(os.environ.get("TORVIK_SEASON", current_season_end_year()))
    url = f"https://barttorvik.com/{season}_fffinal.csv"
    request = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/csv,text/plain,*/*",
            "Referer": "https://barttorvik.com/",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            content = response.read()
        if len(content) < 1000 or b"<html" in content[:500].lower():
            raise RuntimeError("Torvik response did not look like a CSV file.")
        OUT.parent.mkdir(parents=True, exist_ok=True)
        fd, temp_name = tempfile.mkstemp(prefix="torvik_ff_", suffix=".csv", dir=OUT.parent)
        try:
            with os.fdopen(fd, "wb") as file:
                file.write(content)
            os.replace(temp_name, OUT)
        finally:
            if os.path.exists(temp_name):
                os.unlink(temp_name)
        print(f"Downloaded Torvik {season} four factors ({len(content):,} bytes).")
    except (urllib.error.URLError, TimeoutError, RuntimeError) as exc:
        print(f"WARNING: Could not refresh Torvik four factors from {url}: {exc}")
        if OUT.exists():
            print("Keeping the previously downloaded four-factors CSV.")
        else:
            print("No four-factors file exists yet; team importer will mark those fields unavailable.")
    except Exception as exc:
        print(f"WARNING: Unexpected four-factors download error: {exc}")
        if OUT.exists():
            print("Keeping the previously downloaded four-factors CSV.")

if __name__ == "__main__":
    main()
