# EnerTender — AI Energy Tender Eligibility & Bid-Prep Copilot

EnerTender is an AI eligibility engine and bid-preparation copilot tailored for India's energy sector. It automatically scrapes energy tenders from various government portals (SECI, NTPC, TSSPDCL, GeM), processes them using LLMs, and presents them in a high-density, Bloomberg-terminal-inspired dashboard.

---

## Technical Stack
- **Framework**: Next.js 14+ (App Router, TypeScript)
- **Styling**: Tailwind CSS (Dark professional theme)
- **Database & Auth**: Supabase (PostgreSQL + Row Level Security + Auth)
- **AI Engine**: Anthropic Claude API (using `claude-3-5-haiku-20241022` for summarization)
- **Scraping**: Native `fetch()` + `cheerio` HTML parsers

---

## Local Development Setup

### 1. Prerequisites
- Node.js (v18+)
- Supabase Project (url, anon key, service role key)
- Anthropic API Key

### 2. Configure Environment Variables
Create a `.env.local` file at the project root:
```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-never-share
ANTHROPIC_API_KEY=your-anthropic-key
CRON_SECRET=your-cron-secret-token
ADMIN_PASSWORD=your-custom-admin-password
```

### 3. Initialize Database Migrations
Apply the migrations in `/supabase/migrations` to your Supabase PostgreSQL instance via the Supabase Dashboard SQL Editor or Supabase CLI.

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the console.

---

## GitHub to Vercel Deploy Guide

Follow these steps to deploy EnerTender to Vercel with automatic CD on push to your main branch:

### Step 1: Push Project to GitHub
1. Create a new, private repository on GitHub named `enertender`.
2. Initialize git and push the project files:
   ```bash
   git init
   git add .
   git commit -m "Initialize EnerTender Stage 1"
   git branch -M main
   git remote add origin https://github.com/yourusername/enertender.git
   git push -u origin main
   ```

### Step 2: Import Project to Vercel
1. Log in to your [Vercel Dashboard](https://vercel.com).
2. Click **Add New** -> **Project**.
3. Import your `enertender` repository from GitHub.

### Step 3: Configure Build & Environment Variables
In the Vercel project configuration window:
1. Ensure the **Framework Preset** is set to **Next.js**.
2. Expand the **Environment Variables** section and add the following keys matching your Supabase and Anthropic configuration:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (Important: Only accessed on Vercel backend routes)
   - `ANTHROPIC_API_KEY`
   - `CRON_SECRET` (Define a long random string. Vercel Crons will send this in the headers)
   - `ADMIN_PASSWORD` (Your desired password for `/admin` access)
3. Click **Deploy**. Vercel will build the project and deploy it.

### Step 4: Verify Cron Configuration
Vercel will automatically parse the `vercel.json` file at the root. Go to your Vercel Project settings -> **Git** or **Crons** tab to verify that the 5 cron jobs are registered:
- `/api/cron/scrape/seci` (Daily 06:00 IST / 00:30 UTC)
- `/api/cron/scrape/gem` (Daily 06:05 IST / 00:35 UTC)
- `/api/cron/scrape/ntpc` (Daily 06:10 IST / 00:40 UTC)
- `/api/cron/scrape/tsspdcl` (Daily 06:15 IST / 00:45 UTC)
- `/api/cron/summarize` (Daily 06:30 IST / 01:00 UTC)

---

## Stage 1 Features Summary
- **Scrapers**: 4 independent scrapers running under Vercel Cron daily limits, logging telemetry to `scraper_runs`.
- **AI Summarization**: Clean 2-3 sentence summaries, categorizations, value bucketing, and eligibility bullet lists.
- **Tender Feed**: Filters for work type, value, dates, and search with bookmarking state saved per-user.
- **Admin Command Terminal**: Live cost auditing in INR, manual tender injections, and single-click reprocessing for failed AI items.
- **Data Seeding**: Dashboard can be immediately populated with 15 realistic Indian tenders by logging into `/admin` and clicking **[ Seed 15 Tenders ]**.
