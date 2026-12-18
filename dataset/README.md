# Dataset: the agent's brain

These are the only facts the Career Coach may use. They are loaded into Supabase by `npm run data:import`.

| File | What it is | Source | Licence |
| --- | --- | --- | --- |
| `onet-31.1-csv.zip` | O*NET 31.1 database, December 2026 release: 47 tables, about 1.1 million rows (careers, tasks, skills, knowledge, abilities, education, experience, interests, technology, related careers) | [onetcenter.org](https://www.onetcenter.org/database.html) | CC BY 4.0, USDOL/ETA |
| `bls/bls-oews-national-may-2025.xlsx` | Pay for every occupation, whole U.S., May 2025 (original file) | [BLS OEWS](https://www.bls.gov/oes/tables.htm) | Public domain |
| `bls/bls-employment-projections-2025-35.xlsx` | Job outlook 2025-35 and typical entry requirements (original file) | [BLS Employment Projections](https://www.bls.gov/emp/tables/occupational-projections-and-characteristics.htm) | Public domain |
| `bls/bls_wages.csv` | Pay, cleaned: 830 detailed occupations | made by `npm run data:bls` | |
| `bls/bls_projections.csv` | Outlook, cleaned: 831 occupations (Table 1.2 line items) | made by `npm run data:bls` | |

## How the files join

- O*NET careers use codes like `29-1141.00`. BLS uses the first 7 characters (`29-1141`, the SOC code).
- `career_search` joins them: 1,016 careers, 956 with pay, 962 with outlook. Careers with no BLS match get no pay or outlook, and the bot says so.

## Rebuild

```bash
npm run data:download   # unpack O*NET into data/
npm run data:bls        # BLS spreadsheets -> CSV
npm run data:schema     # write the database design
npm run data:import     # load everything into Supabase (needs DATABASE_URL in .env.local)
```
