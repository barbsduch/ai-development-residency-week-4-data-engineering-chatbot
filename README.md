# AI Development Residency · Week 7 · Career Coaching Chatbot

**Career Coach** helps people explore careers. It answers **only** from official U.S. data: the Department of Labor's **O*NET 31.1** database, plus **Bureau of Labor Statistics (BLS)** tables for pay and job outlook. This is a *closed RAG* system (retrieval-augmented generation over our own data, never the internet).

- Live app: https://career-coaching-chatbot-six.vercel.app
- Requirements (PRD): Notion page "Week 7 · Career Coaching Chatbot (O*NET)"
- Dataset (the agent's brain): [dataset/](dataset/README.md)
- Database diagram: [docs/supabase-schema.svg](docs/supabase-schema.svg) (all 50 tables, drawn from the live Supabase database) and [docs/database-diagram.md](docs/database-diagram.md) (key links)
- AI evals: [evals/](evals/cases.json)
- Build log (plain-language steps): [docs/build-log.md](docs/build-log.md)
- Submission: [SUBMISSION.md](SUBMISSION.md)

## What it does

- Finds careers from what you enjoy, a job title or a skill.
- Explains a career: tasks, skills, knowledge, education, experience, pay and outlook.
- Cites every O*NET career it used, with links to O*NET OnLine.
- Coaches: asks a clarifying question when a request is vague and suggests related careers.
- Filters by preparation level (education), pay and growth, and matches interests to careers.
- Says "I don't have that in my O*NET data" when the data doesn't cover the question, and politely declines off-topic questions.
- Shows its progress while it works ("Searching O*NET for...", "Reading details for...").

## How it works

```mermaid
flowchart LR
  U[Person types a question] --> API[/api/chat: server only/]
  API --> AG[AI service: Career Coach agent]
  AG <--> OR[AI model via OpenRouter]
  AG -- tool calls --> RS[Retrieval service]
  RS --> DB[(Supabase: 47 O*NET tables + 2 BLS tables)]
  API -- progress steps, then the answer --> U
```

| Layer | File | Job |
| --- | --- | --- |
| Chat page | `src/components/Chat.tsx` | MUI chat, starter questions, progress steps, source links |
| API route | `src/app/api/chat/route.ts` | Checks the input, streams progress and the answer |
| AI service | `src/server/agent.ts` | Rules for the AI, the 4 tools, the tool loop. Holds the OpenRouter key |
| Retrieval service | `src/server/onet.ts` | Reads Supabase with the publishable key |

Tools the AI may call: `search_careers`, `get_career`, `get_related_careers`, `filter_careers`.

## Set up and run

You need Node.js 20+, a Supabase project and an OpenRouter key.

1. Install:
   ```bash
   npm install
   ```
2. Settings: copy `.env.example` to `.env.local` and fill in the values (Supabase URL and publishable key, OpenRouter key, database connection string).
   ```bash
   cp .env.example .env.local
   ```
3. Load the data into Supabase (one time, about 2 to 5 minutes):
   ```bash
   npm run data:download && npm run data:import
   ```
4. Run the app:
   ```bash
   npm run dev
   ```
   Open http://localhost:3000.
5. Run the AI evals (with the app running):
   ```bash
   npm run eval
   ```

On Vercel, add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `OPENROUTER_API_KEY` (and optionally `OPENROUTER_MODEL`) under Settings → Environment Variables. `DATABASE_URL` is only needed on your own computer for the import.

## Data engineering

| Command | What it does |
| --- | --- |
| `npm run data:download` | Unpacks `dataset/onet-31.1-csv.zip` into `data/` (not committed). |
| `npm run data:bls` | Turns the 2 BLS spreadsheets into clean CSV files. |
| `npm run data:schema` | Reads all 49 CSV files, works out types and keys, writes `supabase/migrations/0001_onet_tables.sql`. |
| `npm run data:import` | Creates the tables in Supabase, loads about 1.1 million rows with Postgres COPY, builds `career_search`. Safe to run again. |
| `npm run data:diagram` | Redraws `docs/database-diagram.md` from the schema. |

- All 47 O*NET tables are loaded, with 62 foreign keys (links between tables).
- `career_search` has one row per career: titles, tasks, job zone, BLS pay and outlook, interest scores, and a weighted full-text search index.
- Row-level security is on for every table: anyone can read, nobody can write through the app.

## Security

- The AI call runs only on the server. The OpenRouter key never reaches the browser.
- The app reads Supabase with the publishable key only, never the secret or service_role key.
- `.env*` files are ignored by git (only `.env.example` is committed).
- Questions are capped at 1,500 characters, and each answer at 6 rounds of tool calls.

## Credits

This app includes information from the [O*NET 31.1 Database](https://www.onetcenter.org/database.html) by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA). Used under the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) license. O*NET® is a trademark of USDOL/ETA. This app has modified some of this information. USDOL/ETA has not approved, endorsed or tested these modifications. Pay and outlook data: U.S. Bureau of Labor Statistics, [OEWS May 2025](https://www.bls.gov/oes/) and [Employment Projections 2025-35](https://www.bls.gov/emp/).
