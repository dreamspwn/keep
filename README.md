# keep.

A local-first streak tracker with tasks, XP, levels, and a seven-tier ladder from Bronze to Grandmaster.

`keep` is a static front-end project. There is no backend, account server, or analytics. Accounts, profile photos, streaks, tasks, and XP all live in your browser's `localStorage`.

## Run it

From this folder:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

Opening `index.html` directly works too, but a local server gives more predictable browser behavior.

## Demo account

- Sign-in: <http://localhost:8000/signin.html?demo=1>
- Or choose **Open demo** on the sign-in page.
- Email: `ava@gmail.com`
- Username: `ava`
- Password: `demo1234`

The demo is rebuilt on demand and seeded with four streaks, tasks, XP history, and seven demo rivals.

## Pages

| File | Purpose |
| --- | --- |
| `index.html` | Landing page, system overview, activity charts, rank ladder, FAQ |
| `signup.html` | Create a local account with name, username, email, password, and optional photo |
| `signin.html` | Sign in or launch the demo |
| `app.html` | Dashboard: Overview, Streaks, Tasks, Rankings, Settings |

## The rules

- **Check-in XP:** `15 + 2 × min(streak length, 30)`
- **Milestones:** `+30 XP` every 7 days, `+120 XP` at day 30
- **Task XP:** `+5` when completed; reopening a task removes that XP
- **Level:** `floor(sqrt(total XP / 40)) + 1`
- **Ranks:** Bronze `0`, Silver `300`, Gold `900`, Platinum `1,800`, Diamond `3,200`, Master `5,200`, Grandmaster `8,000`
- Rest days never break a streak. Only a missed scheduled day does.

## Things to know

- Passwords are hashed with Web Crypto SHA-256 before being stored. This is a local demo, not production-grade authentication.
- Profile photos are compressed in-browser and saved as data URLs.
- Clearing site data for this origin deletes all accounts and history.
- The leaderboard includes generated demo rivals so the rankings page has someone to climb past. Your own data never leaves the browser.

## Structure

```
keep/
  index.html, signup.html, signin.html, app.html
  assets/
    css/   base, landing, auth, app, charts
    js/    store, ui, charts, landing, auth, app
    fonts/ PolySans woff2 files
    img/   keep wordmark, favicon, app icon
```

Design language inspired by the sparse, orbital interface of <https://hypernova.xyz/>. All product content, mechanics, and copy are original to `keep`.
