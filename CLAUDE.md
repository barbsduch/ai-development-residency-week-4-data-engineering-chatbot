# Career Coach (Week 7): rules for coding sessions

- The PRD in Notion ("Week 7 · Career Coaching Chatbot (O*NET)") decides what we build. If it is unclear, ask Barbara.
- Stack: Next.js + TypeScript, MUI for all UI, Supabase, OpenRouter, Vercel, GitHub. Must work at phone width. WCAG 2.2 AA.
- Never commit to `main`. Branch `feat/...` or `fix/...`, open a pull request, Barbara merges.
- Never commit `.env*` files or keys. Only the Supabase publishable key is used by the app. The OpenRouter key stays server-side.
- The chatbot must answer only from O*NET tool results (closed RAG).
- `SUBMISSION.md` "What I Did" and "What I Learned" are written by Barbara, never by AI.
- Plain, short language. Spell out abbreviations.
- After each build step, add an entry to `docs/build-log.md` (What, Why, How it works, New words, Where it lives) and copy it to the "How we built it" toggle on the Notion PRD page. Facts only.
