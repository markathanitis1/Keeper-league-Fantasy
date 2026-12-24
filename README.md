# Howes It Going HQ

Draft and keeper helper for **The Sippy Cup**, a 12-team AFL Fantasy keeper league.

It works on a phone or a laptop and can be installed like an app (Share → Add to Home Screen on iPhone, or Install in Chrome). It also works offline on draft night.

## What it does

- **Draft room**: who's on the clock, the best picks for you right now, the full player board (search, filter, sort), a cross-check of the four ranking sources, and a draft log with undo.
- **Predictor**: a mock draft of every remaining pick, what each pick is worth, and how every team's haul compares.
- **My lineup**: your 22 on the ground, with emergencies, bench and a one-tap Optimise.
- **Trade lab**: build a trade and get a verdict, or let it find fair trades for you.
- **Scouting**: each team's strengths, weaknesses, likely draft targets and trade angles.
- **Buy & sell**: who to chase and who to move.
- **Settings & data**: strategy, ranking weights, your gut calls, weekly CSV imports, draft order, and backup and restore.

Everything you change is saved in your browser. Use **Settings → Download backup** to move it to another device.

## Updating the player data

The base data is `public/league.json`. Weekly updates can be dropped in from the app (Settings → Update the data) without touching the code.

## Running it locally

```
npm install
npm run dev
```

Every push to `main` builds and publishes the site to GitHub Pages (`.github/workflows/deploy.yml`).

## Notes

- `CLAUDE.md`: full project notes: league rules, preferences, gut calls, how the model works, and how to update data.
- `tools/`: the scripts used to build `public/league.json`.
- `archive/`: the first version of the app.
