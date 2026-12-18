# ADR 0001: Closed RAG with an AI agent that calls database tools

Date: 18 Dec 2026 · Status: accepted

## Context
The brief asks for a chatbot that answers from our own O*NET data, not the internet, using OpenRouter.

## Decision
- One AI agent (Career Coach) with four tools: `search_careers`, `get_career`, `get_related_careers`, `filter_careers`.
- The AI call sits in a server-side service layer (`src/server/agent.ts`); data access in `src/server/onet.ts`.
- The tools read Supabase. The system prompt forbids answers from outside knowledge.
- Search is Postgres full-text search, not vector embeddings: O*NET is structured, titles and tasks match words well, and it needs no extra AI calls or cost.
- Default model `openai/gpt-oss-120b` (Barbara's choice: low cost, supports tool calling; tested with the evals). It can be changed with `OPENROUTER_MODEL`.
- AI calls run only on the server (`/api/chat`). The key stays in environment variables.

## Consequences
- Answers can be traced to O*NET careers, shown as source links.
- Very vague questions may need a few searches. The prompt tells the agent to try 2 or 3.
