# AI Development Residency · Week 4 · Data Engineering Chatbot

**Career Coach**: a chatbot that helps people explore careers. It answers **only** from the U.S. Department of Labor's **O*NET 31.1** database. This is a *closed RAG* system (retrieval-augmented generation over our own data, never the internet).

- Live app: _added after the first Vercel deploy_
- PRD (requirements): Notion page "Week 4 · Career Coach Chatbot (O*NET)"
- Database diagram: [docs/database-diagram.md](docs/database-diagram.md)
- Build log (plain-language steps): [docs/build-log.md](docs/build-log.md)
- Submission: [SUBMISSION.md](SUBMISSION.md)

## How it works

```mermaid
flowchart LR
  U[Person types a question] --> API[/api/chat on Vercel, server only/]
  API --> AI[AI model via OpenRouter]
  AI -- calls a tool --> T[search_careers · get_career · get_related_careers]
  T --> DB[(Supabase: 47 O*NET tables)]
  DB --> T --> AI
  AI -- answer from tool results only --> U
```

1. The question goes to a server route. The browser never sees any keys.
2. The AI agent (Career Coach) can't answer from memory. It must call tools that read O*NET in Supabase.
3. It answers only from what the tools return, names the O*NET careers it used, and says "I don't have that in my O*NET data" when nothing is found.
4. The app shows the careers it used as links to O*NET OnLine.

## Stack

Next.js 15 + TypeScript · MUI (Material UI) · Supabase (Postgres) · OpenRouter · Vercel · GitHub.

## Data engineering

| Step | Command | What it does |
| --- | --- | --- |
| 1 | `npm run data:download` | Downloads the O*NET 31.1 CSV files (16 MB zip) into `data/` (not committed). |
| 2 | `npm run data:schema` | Reads all 47 CSV files, works out column types and keys, writes `supabase/migrations/0001_onet_tables.sql`. |
| 3 | `npm run data:import` | Creates the tables in Supabase and loads all 1.1 million rows with Postgres COPY, then builds the search index. Safe to run again. |
| 4 | `npm run data:diagram` | Redraws `docs/database-diagram.md` from the schema. |

Design choices:
- **All 47 tables** are loaded, with their real links (62 foreign keys) to `occupation_data`, `content_model_reference`, `scales_reference` and `job_zone_reference`.
- The job title repeated on every row of child tables is kept only once, in `occupation_data`.
- `career_search` joins each career's title, other job titles and tasks into one weighted full-text search document (GIN index). `search_careers()` matches any of the words and ranks title matches first.
- Row-level security is on for every table: anyone can read, nobody can write through the app.

## Run it on your computer

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

## Security

- The app uses only the Supabase **publishable** key. Never the secret or service_role key.
- The OpenRouter key lives only in `.env.local` and Vercel environment variables. Never in code.
- `.env*` files are ignored by git (only `.env.example` is committed).

## Credits

This app includes information from the [O*NET 31.1 Database](https://www.onetcenter.org/database.html) by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. O*NET® is a trademark of USDOL/ETA. This app has modified some of this information. USDOL/ETA has not approved, endorsed or tested these modifications.
