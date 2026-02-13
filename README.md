# Pulseboard (Multi-Page)

The app is now split into multiple pages with shared data/storage.

## Entry flow (`index.html`)

1. Top charts and aggregations in line-chart format:
- Weekly line trend (selected tracker)
- Monthly line aggregation (all trackers)
- Quarterly line aggregation (all trackers)
- Yearly line aggregation (all trackers)

2. Add new event section (timestamp + optional note)

3. Separate navigation buttons for:
- Create Tracker
- Detailed Aggregations
- Deep Down
- Customize Trophies
- Cloud Sync

## Pages

- `index.html` - home dashboard (your requested order)
- `trackers.html` - create/delete trackers and custom goals
- `aggregations.html` - detailed monthly/quarterly/yearly analysis + table
- `drilldown.html` - tracker deep down view + event history
- `trophies.html` - customize trophy rules per tracker + status
- `sync.html` - optional free cloud sync (GitHub Gist) + CSV export

## Data persistence

- Stored in browser `localStorage` under key `pulseboard.v3`
- App starts with fresh storage and does not auto-import legacy keys

## Optional cloud sync

- If configured: GitHub Gist push/pull
- If not configured: app remains fully local

## Run

Open `/Users/kkarmakar/Documents/New project/index.html` in your browser.
