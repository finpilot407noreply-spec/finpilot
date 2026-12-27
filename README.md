# FinPilot (test build)

A mobile-first personal money tracker: income and expenses, receipt reading, budget, goals,
savings dashboard, weekly AI summary and profile.

## Run it
1. Install Node.js 18 or newer.
2. In this folder, run `npm install`.
3. Optional, for receipt reading and the weekly summary: set your key in the same terminal.
   - Mac/Linux: `export ANTHROPIC_API_KEY=your-key`
   - Windows PowerShell: `$env:ANTHROPIC_API_KEY="your-key"`
4. Run `npm start`, then open http://localhost:3000 (use phone width in dev tools for the mobile view).

Data is stored in Postgres. Set `DATABASE_URL` first (see `sql/README.md` for the local Docker command). The tables are created automatically on start.

## Structure
```
server/                  Express API (CommonJS)
  index.js               starts the server
  app.js                 middleware, routes, error handling
  store.js               in-memory data
  lib/                   constants, dates, money, validation, error type
  middleware/auth.js     login check
  services/              Claude API client, receipts, weekly summary, analytics, passwords
  routes/                one file per API area

public/                  Browser app (ES modules, no build step)
  index.html             shell only
  css/                   tokens.css (colours, type), base.css, components.css, screens.css
  js/main.js             registers screens and starts the app
  js/core/               router, API client, session, formatting, DOM helper, image scaling
  js/components/         reusable pieces: buttons, cards, bars, rows, tab bar, uploader...
  js/screens/            one file per screen
```

To change the look, edit `public/css/tokens.css` first. To change a screen, edit its file in
`public/js/screens/`.

## Settings (environment variables)
Copy `.env.example` to `.env` for local use. On Vercel, add the same names in
Project Settings > Environment Variables.

| Name | Used for |
| --- | --- |
| `ANTHROPIC_API_KEY` | Receipt reading and weekly summaries (kept on the server only) |
| `SENDGRID_API_KEY`, `MAIL_FROM` | Emailing reports (SendGrid, sender `finpilot-noreply@finpilot.com`) |
| `ENABLE_TEST_PLAN_SWITCH` | Test build only: switch plans without payment. Keep `false` in production |

## Deploy on Vercel
1. Push the project to a GitHub repository (the `.gitignore` keeps `.env` and `node_modules` out).
2. In Vercel, choose **Add New > Project**, import the repository, and deploy. `vercel.json` routes `/api` to the server.
3. Add the environment variables above, then redeploy.

Note: data is still kept in memory, which Vercel does not preserve between requests. Use a database before testers rely on their data.

## Install on an iPhone (Chrome)
1. Open the FinPilot address in **Google Chrome**.
2. Tap the **Share** button (square with an arrow) at the bottom or top of Chrome.
3. Scroll and tap **Add to Home Screen**, then tap **Add**.

## Run with Docker (local)
1. Install Docker Desktop.
2. Copy `.env.example` to `.env`, and set `POSTGRES_PASSWORD` and the API keys.
3. From this folder run `docker compose up --build`.
4. Open http://localhost:3000. Postgres runs in its own container on port 5432, and the tables are created at startup.

Stop with `docker compose down`. Delete the database too with `docker compose down -v`.

## Vercel
Vercel does not run Docker images or a Postgres container. Deploy to Vercel with `vercel.json`
and use a hosted Postgres (Neon, Supabase or Vercel Postgres). Set `DATABASE_URL`, `DATABASE_SSL_VERIFY`
and the API keys in Vercel's Environment Variables. The Dockerfile is for local use and for container hosts.
