# Build log: how we built Career Coach

Plain facts about each step, in order. Newest at the bottom.

---

## 1. Read the brief and chose the direction (18 Dec 2026)

- **What:** Read the brief (then labelled Week 4; an old version, see step 15). Barbara chose the O*NET career chatbot.
- **Why:** The brief says Premium builds the same thing as Standard: a career chatbot on O*NET data.
- **How it works:** The chatbot must use a "closed RAG" system. The app first looks up facts in our own database, then the AI writes the answer from those facts only.
- **New words:** RAG (retrieval-augmented generation: look things up first, then write the answer) · closed (no internet, only our own data) · O*NET (free US Department of Labor database about jobs).
- **Where it lives:** the Week 4 brief in Notion.

## 2. Wrote the PRD

- **What:** Wrote the product requirements: vision, scope and technical requirements only.
- **Why:** The brief asks for it, and the PRD decides what we build.
- **How it works:** Each section is a toggle heading. It lists the goals, what is in and out of scope, and the tools, data, AI design and security rules.
- **New words:** PRD (product requirements document) · scope (what we will and won't build).
- **Where it lives:** Notion: [Week 7 · Career Coaching Chatbot (O*NET)](https://app.notion.com/p/43a2851d587281198453cc59f684e5de), under 08 · Course Deliverables.

## 3. Added the Kanban ticket

- **What:** One ticket for the whole chatbot, set to Development.
- **Why:** The brief asks for the work to be on the Kanban board with the right status.
- **How it works:** The ticket links to the PRD and has a checklist of the build steps. It moves to Testing, then Done.
- **New words:** Kanban (a board where tasks move through columns by status).
- **Where it lives:** Notion: [W4 · Career Coach Chatbot ticket](https://app.notion.com/p/43a2851d58728103a414fa2663715323).

## 4. Created the GitHub repo

- **What:** A new public repo with the long name from the brief. Renamed later for Week 7 (see step 15).
- **Why:** The brief asks for a new repo, separate from Dance Tonight.
- **How it works:** The `main` branch holds only a README. All the work goes on a branch called `feat/onet-chatbot` and comes back to `main` through a pull request that Barbara merges.
- **New words:** repo (repository: the project's online folder with full history) · branch (a working copy) · pull request (a request to add a branch's changes to `main`).
- **Where it lives:** [github.com/barbsduch/ai-development-residency-week-7-career-coaching-chatbot](https://github.com/barbsduch/ai-development-residency-week-7-career-coaching-chatbot).

## 5. Downloaded the O*NET data

- **What:** Downloaded the O*NET 31.1 database as CSV files (16 MB zipped, about 170 MB unzipped).
- **Why:** The brief says to get all of the O*NET data into the app.
- **How it works:** A script downloads the zip from onetcenter.org and unpacks it into a `data/` folder. That folder is not uploaded to GitHub, because anyone can download the data again with one command.
- **New words:** CSV (a spreadsheet saved as plain text) · script (a small program that does one job).
- **Where it lives:** `scripts/download-onet.mjs` · command `npm run data:download`.

## 6. Designed the database from the data

- **What:** A script reads all 47 CSV files and writes the database design for them.
- **Why:** Writing 47 table designs by hand would be slow and error-prone. A script can also redo it when O*NET releases a new version.
- **How it works:** For each column, the script checks whether every value is a whole number, a decimal or text, and picks that type. It links tables to the four main reference tables (careers, content model, scales, job zones) where every value matches, which gives 62 links. It drops the job title repeated on every row, because the careers table already holds it once.
- **New words:** schema (the design of the database: tables, columns, types) · foreign key (a link from one table to another) · primary key (the column that names each row uniquely).
- **Where it lives:** `scripts/generate-schema.mjs` → `supabase/migrations/0001_onet_tables.sql` and `supabase/onet-tables.json`.

## 7. Made the data read-only and searchable

- **What:** Turned on security rules and built a search index.
- **Why:** The app should only read the data, never change it. The chatbot also needs to find careers from everyday words.
- **How it works:** Every table has a rule that anyone may read it and nobody may write through the app. A `career_search` table joins each career's title, other job titles, description and tasks into one search document. The `search_careers` function finds careers that match any of the words and puts title matches first.
- **New words:** RLS (row-level security: rules for who may read or change each row) · full-text search (searching words inside long text) · index (a lookup list that makes search fast).
- **Where it lives:** the end of `supabase/migrations/0001_onet_tables.sql`.

## 8. Wrote the importer

- **What:** A script that creates the tables in Supabase and loads all 1.1 million rows.
- **Why:** The data has to be in the online database for the app to use it.
- **How it works:** It connects with the database connection string kept only in `.env.local` on Barbara's computer. It empties the tables, then streams each file in with Postgres COPY (a fast bulk-load command), checks the row counts, and builds the search index. It is safe to run again.
- **New words:** Postgres (the database inside Supabase) · connection string (the address and password for the database) · `.env.local` (a private settings file that is never uploaded).
- **Where it lives:** `scripts/import-onet.mjs` · command `npm run data:import`. Not run yet: it needs the new Supabase project.

## 9. Tested the database design

- **What:** Ran the database design and the search on a practice database on the computer.
- **Why:** To catch mistakes before touching the real Supabase project.
- **How it works:** The test loaded 14 of the tables into an in-memory Postgres (PGlite). Every row count matched. Searches such as "animals outdoors", "software developer" and "nurse" returned sensible careers. Empty searches returned nothing, and a search with code-like text did no harm.
- **New words:** in-memory database (a throwaway database that lives only while the test runs).
- **Where it lives:** a temporary test, not in the repo.

## 10. Built the AI agent

- **What:** The Career Coach: an AI model that can call three tools.
- **Why:** The brief asks us to decide how AI agents work and connect them through OpenRouter.
- **How it works:** The AI can't answer from memory. It calls `search_careers`, `get_career` or `get_related_careers`, which read O*NET in Supabase, and it writes the answer only from what they return. If nothing is found, it says "I don't have that in my O*NET data". The default model is `openai/gpt-oss-120b` (Barbara's choice: low cost, can use tools), and it can be changed with a setting.
- **New words:** agent (an AI that can take steps, such as calling tools) · tool (a function the AI may ask the app to run) · OpenRouter (one service that connects to many AI models).
- **Where it lives:** `src/lib/agent.ts` (rules and tool loop) · `src/lib/onet.ts` (database lookups).

## 11. Kept the keys safe

- **What:** All AI calls run on the server, and the keys stay in settings.
- **Why:** If a key reached the browser, anyone could copy it and spend the credit.
- **How it works:** The browser sends the question to `/api/chat` on the server. The server holds the OpenRouter key and calls the AI. The app reads Supabase with the publishable key only, which the read-only rules keep safe. Questions are capped at 1,500 characters and answers at 6 rounds of tool calls.
- **New words:** server (the computer that runs the app, not the visitor's browser) · API route (a web address the app's own page calls) · publishable key (a public key that is safe because the database rules limit it).
- **Where it lives:** `src/app/api/chat/route.ts` · `.env.example` (setting names only, no values).

## 12. Built the chat page

- **What:** One chat page made with MUI.
- **Why:** People need a simple way to ask questions, and the course requires MUI and phone width.
- **How it works:** It has starter questions, a message list that screen readers announce, a text box (Enter sends, Shift+Enter adds a new line), and source links to O*NET OnLine for each career used. The O*NET credit required by its licence is at the bottom.
- **New words:** MUI (Material UI: ready-made screen parts) · screen reader (software that reads the screen aloud) · CC BY 4.0 (a licence: free to use if you credit the source).
- **Where it lives:** `src/components/Chat.tsx` · `src/components/Markdown.tsx` (formats the answers safely).

## 13. Checked the page

- **What:** A type check, a code check and a production build, plus a look in the browser.
- **Why:** To catch errors before anything goes live.
- **How it works:** All three checks pass. The page was viewed at desktop and phone width. Without keys it shows a friendly error. On phones the credit took too much space, so it was moved below the text box.
- **New words:** type check (checks the code's data types) · build (turns the code into the files Vercel runs).
- **Where it lives:** pull request #1.

## 14. Wrote the docs

- **What:** README, two decision records, a database diagram and the submission file.
- **Why:** The brief asks for a database diagram and a submission file in the repo. Decision records explain the choices.
- **How it works:** The diagram is generated from the database design and shown by GitHub. `SUBMISSION.md` has the links and empty "What I Did" and "What I Learned" sections for Barbara to write herself.
- **New words:** ADR (architecture decision record: one short note per technical decision) · Mermaid (text that GitHub draws as a diagram).
- **Where it lives:** `README.md` · `docs/adr/` · `docs/database-diagram.md` · `SUBMISSION.md`.

## 15. Switched to the Week 7 brief

- **What:** Moved the project from Week 4 to Week 7 and renamed the repo to "ai-development-residency-week-7-career-coaching-chatbot".
- **Why:** Barbara found the up-to-date curriculum: the chatbot is the Week 7 challenge, with extra requirements.
- **How it works:** GitHub keeps a redirect, so old links still work. The PRD, ticket and docs now say Week 7. New requirements: pay and outlook, cite careers, coach-like questions, progress while working, a dataset folder, AI evals.
- **New words:** redirect (an old address that sends you on to the new one).
- **Where it lives:** [github.com/barbsduch/ai-development-residency-week-7-career-coaching-chatbot](https://github.com/barbsduch/ai-development-residency-week-7-career-coaching-chatbot).

## 16. Added pay and job outlook from BLS

- **What:** Added 2 official U.S. Bureau of Labor Statistics (BLS) files: pay (May 2025) and job outlook (2025-35).
- **Why:** The brief asks for wage and outlook, and the O*NET download has neither. O*NET OnLine shows these same BLS figures. Barbara chose this option.
- **How it works:** The BLS website blocks download scripts, so the 2 spreadsheets were downloaded in Chrome. A script turns them into clean CSV files, and they load as 2 more tables. They join to O*NET careers by the first 7 characters of the career code: 956 of 1,016 careers have pay and 962 have outlook.
- **New words:** BLS (Bureau of Labor Statistics: the U.S. agency for job statistics) · median (the middle value: half earn more, half earn less) · SOC code (the standard U.S. job code).
- **Where it lives:** `dataset/bls/` · `scripts/convert-bls.mjs` · tables `bls_wages`, `bls_projections` · `docs/adr/0003-bls-pay-and-outlook.md`.

## 17. Built career facts and filters

- **What:** One row per career with its job zone, pay, growth and interest scores, plus a filter function.
- **Why:** The stretch goals: filter by education or pay, and match a person's interests to careers.
- **How it works:** `career_search` now also holds each career's preparation level, median pay, growth and its 6 interest scores. `filter_careers` keeps careers under a preparation level and above a pay or growth level, then ranks them by how well they match the chosen interests. Tested on a practice database: "artistic and social, little preparation, $50,000+" returned Choreographers first.
- **New words:** RIASEC (O*NET's 6 interest areas: realistic, investigative, artistic, social, enterprising, conventional) · job zone (how much preparation a career needs, 1 to 5).
- **Where it lives:** `supabase/migrations/0001_onet_tables.sql` (`career_search`, `filter_careers`) · `scripts/import-onet.mjs`.

## 18. Made the agent a coach

- **What:** New rules and a fourth tool for the AI.
- **Why:** The brief asks for a coach-like feel, cited careers and a clear "no match / out of scope" reply.
- **How it works:** The AI asks 1 or 2 clarifying questions when a request is vague, suggests related careers, names every career with its O*NET code, and says where each fact comes from (O*NET or BLS). It must say "I don't have that in my O*NET data" when nothing fits, and decline off-topic questions. The new `filter_careers` tool handles interests, education and pay.
- **New words:** system prompt (the standing rules the AI gets before every chat) · clarifying question (a question to understand what someone means).
- **Where it lives:** `src/server/agent.ts`.

## 19. Showed progress while it works

- **What:** The chat shows each step as it happens, for example "Searching O*NET for nurse".
- **Why:** The brief asks for progress, and answers take a few seconds.
- **How it works:** The server sends one short line per step while the agent works, then the answer, over a single connection. The page shows the current step with a spinner and ticks off the earlier ones. Screen readers announce the steps too.
- **New words:** streaming (sending a reply in pieces as it is ready) · NDJSON (one small JSON message per line).
- **Where it lives:** `src/app/api/chat/route.ts` · `src/components/Chat.tsx`.

## 20. Put the AI and data code in a service layer

- **What:** Moved the AI and database code into `src/server/`.
- **Why:** The brief asks for the AI call in a server-side service layer, so the key never reaches the browser.
- **How it works:** `agent.ts` (AI service) and `onet.ts` (retrieval service) are marked server-only, so the build fails if browser code tries to use them.
- **New words:** service layer (code that does one job for the app, kept apart from the screens).
- **Where it lives:** `src/server/agent.ts` · `src/server/onet.ts`.

## 21. Added the dataset folder

- **What:** The files the agent's answers come from, kept in the repo.
- **Why:** The brief lists "the dataset files for your agent's brain" as a deliverable.
- **How it works:** `dataset/` holds the O*NET zip (16 MB), the 2 original BLS spreadsheets and the 2 cleaned CSV files, with a README on what each is and how they join.
- **New words:** dataset (a set of data files used together).
- **Where it lives:** `dataset/README.md`.

## 22. Wrote the AI evals

- **What:** 10 test questions with expected results, and a script that runs them.
- **Why:** The brief lists AI evals as a tool. They show whether the bot follows its rules.
- **How it works:** The script asks each question to the running app and checks simple rules: does it cite the right O*NET career, mention pay, ask a question when vague, decline off-topic or made-up careers. It writes a report with every answer. Not run yet: it needs the keys.
- **New words:** eval (evaluation: a repeatable test of an AI's answers).
- **Where it lives:** `evals/cases.json` · `scripts/run-evals.mjs` · results in `evals/results.md`.

## 23. Rewrote the README

- **What:** A README with what the app does, how it works, and setup and run steps.
- **Why:** The brief asks for it.
- **How it works:** It covers install, settings, loading the data, running the app and the evals, plus the Vercel settings.
- **New words:** README (the first page people see in a repo).
- **Where it lives:** `README.md`.

## 24. Loaded the data into Supabase

- **What:** Loaded all 47 O*NET tables and the 2 BLS tables into the new Supabase project "career-coach".
- **Why:** The bot can only answer once the data is in the online database.
- **How it works:** Barbara created the project and put the keys in `.env.local`. The importer loaded 1,121,763 rows in about 2 minutes, and every table's row count matched its file. `career_search` has 1,016 careers: 956 with pay, 962 with outlook. The database uses 255 MB of the free plan's 500 MB.
- **New words:** session pooler (Supabase's shared door into the database that works on normal home internet) · percent-encode (writing special characters in a web address as codes like %40, so they don't break it).
- **Where it lives:** Supabase project `career-coach` · `scripts/import-onet.mjs`.

## 25. Ran the AI evals and fixed what failed

- **What:** Ran the 10 eval questions against the real bot. First run: 7 of 10 passed. After fixes: 10 of 10.
- **Why:** To prove the bot follows its rules before it goes live.
- **How it works:** 3 failures, 3 fixes. (1) The "dragon trainer" answer suggested 2 real-sounding careers with wrong, made-up codes. (2) The animals question used up all its lookups and gave an empty answer. (3) The pizza answer was a good refusal, but the check didn't recognise its wording. The eval now also checks every code in every answer against the real O*NET list.
- **New words:** hallucination (when an AI states something that isn't true, as if it were a fact).
- **Where it lives:** `evals/results.md` (every question, answer and check).

## 26. Added a guard against invented careers

- **What:** The server checks every O*NET code in an answer before showing it.
- **Why:** Fix (1) from the evals: the AI must never show a career code it didn't get from the data.
- **How it works:** The server remembers every code the tools returned. If the answer has a code that wasn't returned, it asks the AI once to rewrite using only the tool results. If it still does it, the code is replaced with "code not checked". The answer is also forced to finish when lookups run out, and stray citation marks are removed.
- **New words:** guard (an automatic check that stops a known mistake).
- **Where it lives:** `src/server/agent.ts`.

## 27. Showed tables in answers and set the model

- **What:** Answers can now show tables, and the default model is `openai/gpt-oss-120b`.
- **Why:** The bot sometimes answers with a comparison table. Barbara chose this model, and it is the one the evals tested.
- **How it works:** The chat page draws Markdown tables as MUI tables that scroll sideways on phones. The model can still be changed with the `OPENROUTER_MODEL` setting.
- **New words:** Markdown (simple text formatting, such as | for table columns).
- **Where it lives:** `src/components/Markdown.tsx` · `src/server/agent.ts`.

## 28. Put the app online with Vercel

- **What:** The app is live at https://career-coaching-chatbot-six.vercel.app.
- **Why:** The brief asks for a live Vercel link.
- **How it works:** Vercel was only allowed to see the Week 3 repo, so creating the project first failed. After the Week 7 repo was added to Vercel's GitHub access, the project "career-coaching-chatbot" was created with the 4 settings (no database password) and built from `main` in about 1 minute. Every merge to `main` now updates the live site. The 10 evals were run against the live site: 10 of 10 passed, after widening one check that didn't recognise a polite refusal ("I'm here to help with career-related questions").
- **New words:** deploy (put a version of the app online) · environment variables (private settings Vercel gives the app, such as keys).
- **Where it lives:** Vercel project `career-coaching-chatbot` · `README.md` and `SUBMISSION.md` (live link) · `evals/results.md`.

## 29. Added the Supabase database diagram

- **What:** A diagram of the whole Supabase database: all 50 tables, every column with its type, keys, row counts and the 63 links between them.
- **Why:** The brief lists "your database architecture diagram from Supabase" as a deliverable.
- **How it works:** Supabase's Schema Visualizer can only export what fits on the screen, so its SVG showed about 6 of the 50 tables. Instead, a script reads the table list, keys, links and row counts straight from the live Supabase database and draws them as one SVG. The 4 reference tables and `career_search` sit at the top, and coloured lines show which reference table each table points to.
- **New words:** SVG (a picture format that stays sharp at any zoom) · catalog (the database's own list of its tables, columns and keys).
- **Where it lives:** `docs/supabase-schema.svg` · `scripts/draw-supabase-diagram.mjs` (`npm run data:diagram-svg`).

---

## Next steps

| Step | Who |
| --- | --- |
| Write "What I Did" and "What I Learned" in SUBMISSION.md | Barbara only |
| Email Morgan the GitHub and Vercel links | Barbara |

## Pip redesign

- **What** — Added Pip, an illustrated career coach, suggested questions, sources, copy, stop and retry controls.
- **Why** — Make it easier to start a question, read the evidence and start over.
- **How it works** — The page keeps only the current conversation in memory. New chat and reload both clear it. The existing chat API still retrieves official U.S. career data.
- **New words** — In memory means the page keeps messages only while it is open.
- **Where it lives** — The artwork is in public. Chat, Conversation and useChat are in src/components.

## Guided questions and dictation

- **What** — Four quick actions now ask for interests, a field, a pay goal or experience. Each offers examples and an “I’m not sure” path.
- **Why** — People can use their own details and speak instead of typing.
- **How it works** — The microphone uses the browser’s local English speech recognition. The user can edit the text before sending. Unsupported browsers show a keyboard dictation tip.
- **New words** — A language pack lets the browser recognize speech on the device.
- **Where it lives** — Chat, starters and useDictation in src/components.

## Answer formatting

- **What** — Pip uses short sections, lists and compact comparison tables.
- **Why** — Readers can scan the key differences between careers on a phone.
- **How it works** — React Markdown formats replies and keeps navigation in the separate O*NET sources section.
- **New words** — Markdown uses plain text symbols to mark headings, lists and emphasis.
- **Where it lives** — src/components/Markdown.tsx, Markdown.module.css and src/server/agent.ts.

## Light and dark themes

- **What** — The sun and moon button switches the welcome screen, chat, tables and dialogs between two themes.
- **Why** — People can choose a comfortable reading background without leaving the conversation.
- **How it works** — Pip starts with the device setting. The browser remembers the chosen theme without saving chats.
- **New words** — A color scheme is a set of colors used together across the page.
- **Where it lives** — Providers, Chat, the component styles, app layout and public/night.svg.

## Reload welcome

- **What** — Pip floats above three loading dots when the page opens or reloads.
- **Why** — Give visitors a familiar welcome while the chat starts.
- **How it works** — The loading screen fades after the chat mounts, using the selected theme. Reduced motion skips the animation.
- **New words** — Mounting means React has placed a component on the page.
- **Where it lives** — WelcomeLoader.tsx and WelcomeLoader.module.css in src/components.

## Free AI model

- **What** — Pip now uses 4 free OpenRouter models, tried in order: `google/gemma-4-31b-it:free`, `z-ai/glm-5.3:free`, `nvidia/nemotron-3.5-super-vl:free`, `google/gemma-4-26b-a4b-it:free` (Barbara's choice).
- **Why** — The paid model (`openai/gpt-oss-120b`) cost about $0.0004 per call and the OpenRouter balance went below zero. Its free version is no longer offered.
- **How it works** — OpenRouter accepts at most 3 models per request, so Pip sends the first 3; OpenRouter moves down that list by itself when a model is busy. If all 3 fail, Pip tries the 4th. Free models allow 20 requests a minute and 50 a day (1,000 a day after buying $10 of credits). One question uses about 2 to 7 requests. The app now sends its web address, so OpenRouter Logs show "Career Coach (O*NET)" instead of "Unknown".
- **New words** — A rate limit is a cap on how many requests are allowed in a time window. A fallback is the next option used when the first one fails.
- **Where it lives** — src/server/agent.ts. The `OPENROUTER_MODEL` setting can replace the list (names separated by commas).
