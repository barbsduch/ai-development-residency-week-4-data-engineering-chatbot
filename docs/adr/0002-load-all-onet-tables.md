# ADR 0002: Load all 47 O*NET tables into their own Supabase project

Date: 18 Dec 2026 · Status: accepted (Barbara chose a new Supabase project)

## Decision
- A new Supabase project, separate from Dance Tonight.
- Schema generated from the CSV files by a script, so it can be rebuilt for a new O*NET release.
- All tables loaded with Postgres COPY through a direct database connection. The database password is used only on Barbara's computer, from `.env.local`.
- Repeated `Title` column dropped from child tables (kept in `occupation_data`).
- Read-only row-level security on every table.

## Consequences
- About 1.1 million rows. Fits the Supabase free plan (500 MB).
- The app never needs a secret key: it reads with the publishable key.
