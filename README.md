# Enlyghten — Encyclopedia of Thought

A full-stack philosophy encyclopedia with a daily newspaper aesthetic. Extracts philosopher data via an ETL pipeline, stores it in PostgreSQL, serves it through a FastAPI backend, and presents it through a Next.js frontend with Google OAuth authentication.

**Live:** [philo-data-pipeline.vercel.app](https://philo-data-pipeline.vercel.app)

## Architecture

```
raw_data/  →  etl/  →  PostgreSQL  →  FastAPI (Render)  →  Next.js (Vercel)
```

| Layer     | Tech                                      | Hosting        |
|-----------|-------------------------------------------|----------------|
| ETL       | Python (extract / transform / load)       | GitHub Actions |
| Database  | PostgreSQL 16                             | Neon           |
| API       | FastAPI + Uvicorn                         | Render         |
| Frontend  | Next.js 16, TypeScript, custom CSS        | Vercel         |
| Auth      | NextAuth.js + Google OAuth                | —              |

## Project Structure

```
philo-data-pipeline/
├── api/                        # FastAPI backend
│   ├── main.py                 # App entry point, CORS config, startup migration
│   ├── models.py               # SQLAlchemy models (Philosopher, SavedPhilosopher)
│   ├── schemas.py              # Pydantic schemas
│   ├── database.py             # DB session setup
│   ├── routers/
│   │   ├── philosophers.py     # List, search, filter, random, daily endpoints
│   │   ├── saved.py            # Reading list (GET / POST / PATCH / DELETE)
│   │   └── categories.py      # Eras and schools
│   ├── requirements.txt
│   └── Dockerfile
├── etl/                        # Data pipeline
│   ├── philosophers.txt        # The thinkers the site always covers; edit to add one
│   ├── wiki.py                 # Rate-limited, batched Wikipedia and Wikidata access
│   ├── extract.py              # Text and portraits (Wikipedia), facts (Wikidata)
│   ├── transform.py            # Dates, eras, lists, slugs, quality checks
│   ├── load.py                 # Publishes in one transaction
│   └── pipeline.py
├── frontend/                   # Next.js app
│   ├── pages/
│   │   ├── index.tsx           # Front page, era/school filters, search results
│   │   ├── [slug].tsx          # Philosopher page: save, note, share, related thinkers
│   │   ├── archive.tsx         # Public A–Z index with a live filter
│   │   ├── profile.tsx         # Reading list (signed in)
│   │   └── api/saved/          # Reading list; takes the reader's email from the session
│   ├── components/             # Navbar, search box, cards, portraits
│   ├── hooks/useWaking.ts      # Retries while the API wakes from sleep
│   ├── lib/                    # API client, text clean-up, theme
│   └── styles/globals.css
├── .github/workflows/          # GitHub Actions — ETL runs every 2 days
├── raw_data/                   # Early data snapshots
└── docker-compose.yml          # Local dev: PostgreSQL + FastAPI
```

## Features

- **Philosopher of the day** leads the front page
- **Search** by name or idea, with suggestions and full keyboard control (press `/`)
- **Browse** by era, by school, or through an A–Z index
- **Reading list** with personal notes, after signing in with Google
- **Light and dark themes**, following the system setting by default
- **Handles a sleeping API**: pages are cached at the edge, and the browser retries until the API wakes

## API Endpoints

| Method | Endpoint                              | Description                        |
|--------|---------------------------------------|------------------------------------|
| GET    | `/philosophers`                       | List all philosophers (paginated)  |
| GET    | `/philosophers/{slug}`                | Get philosopher by slug            |
| GET    | `/philosophers/search?q=`             | Full-text search                   |
| GET    | `/philosophers/filter?era=`           | Filter by era / school             |
| GET    | `/philosophers/random`                | Random philosopher                 |
| GET    | `/philosophers/daily`                 | Philosopher of the Day             |
| GET    | `/saved/{email}` 🔒                      | Get user's saved list (with notes) |
| POST   | `/saved` 🔒                            | Save a philosopher                 |
| PATCH  | `/saved/{email}/{slug}/note` 🔒          | Update personal note               |
| DELETE | `/saved/{email}/{slug}` 🔒               | Remove from saved list             |

🔒 Requires the `X-Internal-Secret` header. Only the Next.js server calls these; it
identifies the reader from their session, never from the request.

## Getting Started (Local)

### Prerequisites

- Docker and Docker Compose
- Node.js 18+
- Python 3.10+

### 1. Start the database and API

```bash
docker-compose up --build
```

Starts PostgreSQL on port `5434` and FastAPI on port `8000`.
API docs: [http://localhost:8000/docs](http://localhost:8000/docs)

### 2. Run the ETL pipeline

```bash
cd etl
pip install -r ../requirements.txt
python pipeline.py
```

### 3. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

### `frontend/.env.local`

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your_secret_here
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
INTERNAL_API_SECRET=local-dev-secret   # must match the API
```

### Render (API)

```env
DATABASE_URL=postgresql://user:pass@host/dbname
INTERNAL_API_SECRET=a_long_random_string
```

`INTERNAL_API_SECRET` must have the same value on Vercel and Render. Generate one with
`openssl rand -hex 32`. Until it is set, reading lists are unavailable; the rest of the site works.

## Tests

```bash
pip install -r api/requirements-dev.txt -r etl/requirements-dev.txt
pytest api/tests
pytest etl/tests
```

## Data Pipeline

Runs every 2 days via GitHub Actions.

1. **Who:** the hand-picked list in `etl/philosophers.txt`, plus every page the site already has.
2. **Text and portraits** come from Wikipedia; **dates, schools and influences** from Wikidata.
3. **Eras** follow from when each thinker was at work, so they are consistent.
4. **Quality checks** stop the run before publishing if too many names, eras, portraits or schools are missing.
5. **Publishing** is a single transaction. Pages keep their addresses, and nothing is deleted.

## DB Migrations

Column additions run automatically on API startup via the lifespan handler in `main.py`. No manual migration step needed on deploy.

## License

MIT
