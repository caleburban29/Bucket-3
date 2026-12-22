# Bucket Bets

A GitHub-ready college basketball analytics site with a traditional sports-media layout.

## What is included
- Responsive dashboard for men's college basketball
- Team ratings table and searchable team profiles
- Matchup analyzer with projected spread, projected total, and moneyline lean
- Pick ledger and performance summary
- GitHub Actions workflow scheduled every 12 hours
- Python data-ingestion layer with a clearly isolated Bart Torvik adapter

## Important data-source note
The refresh script uses Bart Torvik’s published season team-results CSV pattern (`/{season}_team_results.csv`) and sends a browser-like User-Agent. The season ending year is selected automatically. You may override the source URL with the `TORVIK_CSV_URL` GitHub Actions secret if you have a different permitted export. Do not bypass access controls or republish data contrary to the source’s terms.

KenPom subscription status does not grant access to Torvik data, and is not used by this Torvik-first build. See the public data-format references in the [SportsDataverse Torvik documentation](https://js.sportsdataverse.org/docs/tutorials/college-basketball-torvik) and [Bart Torvik ratings reference](https://py.sportsdataverse.org/docs/0.2.0/mbb/reference/torvik).

## Quick start
1. Create a GitHub repository named `bucket-bets`.
2. Upload the contents of this folder to the repository root.
3. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. In **Settings → Secrets and variables → Actions**, add:
   - Optional: `TORVIK_CSV_URL` if you need to override the default published season CSV URL.
5. Run **Actions → Refresh ratings data → Run workflow** once.
6. The workflow also runs every 12 hours and commits refreshed `data/teams.json` when data is successfully retrieved.

## CSV format expected
The adapter expects a CSV with at least these columns (case-insensitive):
- `team`
- `adjoe` (adjusted offensive efficiency)
- `adjde` (adjusted defensive efficiency)
- `adjt` (adjusted tempo)

Optional columns:
- `barthag` (win probability / rating)
- `conf` (conference)
- `record`

If your permitted export uses different headers, update `scripts/refresh_data.py`'s `COLUMN_ALIASES`.

## Local preview
Run a static server from the repository root, e.g.:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Model disclaimer
The matchup calculations are transparent baseline estimates, not a validated betting model. Totals and spreads require a schedule/market-lines feed and calibration. Enter market spread/total in the matchup tool to calculate model edge. Moneyline probabilities are approximations derived from the projected margin.
