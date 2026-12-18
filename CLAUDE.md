# Career Coach (Week 4): rules for coding sessions

- The PRD in Notion ("Week 4 · Career Coach Chatbot (O*NET)") decides what we build. If it is unclear, ask Barbara.
- Stack: Next.js + TypeScript, MUI for all UI, Supabase, OpenRouter, Vercel, GitHub. Must work at phone width. WCAG 2.2 AA.
- Never commit to `main`. Branch `feat/...` or `fix/...`, open a pull request, Barbara merges.
- Never commit `.env*` files or keys. Only the Supabase publishable key is used by the app. The OpenRouter key stays server-side.
- The chatbot must answer only from O*NET tool results (closed RAG).
- `SUBMISSION.md` "What I Did" and "What I Learned" are written by Barbara, never by AI.
- Plain, short language. Spell out abbreviations.
