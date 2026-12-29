# Technical guide

A thematic question-answering system for the Qur'an. It combines Pinecone vector search, word
search over theme names and verse translations, a Neo4j theme graph, and LLM answers with
checked citations. The frontend shows the conversation, a relationship map, and the Arabic
text and Indonesian translation of every source verse. Questions and answers are in Indonesian.

**Live site:** https://hybrid-rag-quran.nasution.online

The site runs on a free plan and sleeps after about 15 minutes without visitors, so the first
visit after that can take around a minute.

This is an undergraduate thesis project at Universitas Islam Riau.

## How it works

1. **Rewrite.** An LLM turns the question into a few short search phrases: the core topic plus
   synonyms commonly used in Qur'an translations.
2. **Find themes.** Candidate theme paths come from three searches: Pinecone embeddings, theme
   names, and verse translations. An LLM then picks up to five relevant paths, or none.
   A path found only through a verse's text contributes just the matching verses.
3. **Prepare.** The selected paths are passed on for graph traversal.
4. **Fetch verses.** Neo4j is read with parameterized queries, the exact path depth, and the
   verse IDs listed in the local dataset. Consecutive repeated theme names (for example
   `QISAS > QISAS`) are collapsed to match the graph. Verses are deduplicated and taken in turn
   from each theme, within the context limit.
5. **Answer.** An LLM writes the answer and its citation IDs are checked against the sources.
   Without sources, the answering LLM is not called. If a citation is invalid, the answer is
   replaced by a fallback message.

The backend streams steps, verses, and graph data over WebSocket, and the browser draws the
map as SVG. **Neo4j credentials are never sent to the browser.** The map and the
answer use the same set of verses, and each answer keeps its own sources.

Citation validation checks verse IDs and link labels only. It does not check quoted text, prove
an interpretation, or prove that a verse supports every claim. Quotes may be partial.
Always check the source before citing.

## Services

| Service | Use |
| --- | --- |
| OpenAI | `text-embedding-ada-002` for embeddings; `gpt-6-luna` by default for the LLM steps |
| Pinecone | Index `quran-tematik` with one vector per theme path |
| Neo4j Aura | Graph of themes, verses, and surahs |
| Render | Hosts the frontend and backend as one Docker service |

## Requirements

- Python **3.12** for the provided lockfiles, and Node **24 LTS** for the frontend and tests.
- Neo4j, a populated Pinecone index, and an OpenAI API key for real searches.
- `quranrag/process/tematik_.json`, `READY/NODE_AYAT.json`, and `READY/NODE_SURAH.json` at runtime.
  They power the word search, keep branches with identical theme names apart, and replace Neo4j
  when it is unavailable.

## Installation

Run from the repository root. PowerShell example with uv:

```powershell
uv venv .venv --python 3.12
uv pip sync --python .venv/Scripts/python.exe quranrag/requirements-dev.lock
Copy-Item quranrag/.env.example quranrag/.env
npm --prefix quranragfrontend ci
```

Without uv, create a Python 3.12 virtual environment and run
`python -m pip install -r quranrag/requirements-dev.lock`. For a runtime without test tools, use
`quranrag/requirements.lock`. On Linux and macOS the interpreter is `.venv/bin/python`.
Do not overwrite an existing `.env` when repeating the installation.

Set the six required variables in `quranrag/.env`:

| Variable | Value |
| --- | --- |
| `NEO4J_LOKAL_URI` | Neo4j address. Despite the name, it can point to Aura (`neo4j+s://...`) |
| `NEO4J_LOKAL_USER`, `NEO4J_LOKAL_PASSWORD` | Neo4j account, preferably read-only |
| `OPENAI_API_KEY` | OpenAI key |
| `PINECONE_API_KEY` | Pinecone key |
| `INDEX_NAME1` | Pinecone index name, such as `quran-tematik` |

Set `NEO4J_DATABASE` too if the database is not named `neo4j`. `EMBEDDING_MODEL` must be the
model that built the index. A different model with the same dimensions raises no error but
returns meaningless results.

The frontend needs no `.env` for local development. Set `VITE_WS_URL` only if the WebSocket
endpoint is elsewhere. Every `VITE_*` value is public.

## Running locally

First terminal, from the repository root:

```powershell
./.venv/Scripts/python.exe -m uvicorn websocketapi:api --app-dir quranrag --host 127.0.0.1 --port 8000 --ws-max-size 16384
```

Second terminal:

```powershell
npm --prefix quranragfrontend run dev
```

Open http://127.0.0.1:5173. Vite uses the fixed port 5173 and proxies `/ws` to the backend.
Guest mode and nicknames are **local profiles, not authentication**. The browser keeps up to 30
conversations of 40 messages each. Guest history lasts until the tab is closed; the remember-me
option keeps the profile and history on the device until logout. Questions and context
are sent to external services for embedding and answering.

To ask one question in the terminal:

```powershell
./.venv/Scripts/python.exe quranrag/multi_agent.py
```

`GET /health` returns `configured`, or HTTP 503 `not_configured` with the names of the missing
variables. It **does not test the external services**. `GET /health/database` checks Neo4j at most once
a minute and returns `available`, or HTTP 503 `unavailable`; point an uptime monitor there. Do not use
it as the host's health check, because restarting the service cannot fix the database. The backend can run
without API keys to check the interface and error handling.

## Deployment

The `Dockerfile` builds one image with the frontend and backend. To try it locally:

```powershell
docker build -t quranrag .
docker run --rm -p 8000:8000 --env-file quranrag/.env -e ALLOWED_ORIGINS=http://localhost:8000 quranrag
```

The live site is deployed by Render from [`render.yaml`](../render.yaml). **Every commit to `main`
is deployed automatically.** Secrets are set in the Render dashboard, never in Git.

On any host, set the required variables and `ALLOWED_ORIGINS` to the full site address,
including `https://`. The port follows `PORT` (default 8000) and the health check is `/health`.
To run two services, use this image as the backend and build the frontend with
`VITE_WS_URL=wss://backend-address/ws/ask`; `ALLOWED_ORIGINS` stays the frontend address.

Security notes:

- **The site has no login.** Every visitor uses the owner's OpenAI balance, so set a usage limit
  on the OpenAI account.
- The origin check restricts browsers only; other clients can send their own Origin header.
- The rate limiter lives in memory per process. Behind a proxy, `CLIENT_IP_HEADER` names the header
  with the visitor address; without it all visitors share one limit. On Render it defaults to
  `CF-Connecting-IP`. Set it only if the proxy always overwrites that header.
- Responses carry a Content Security Policy and other security headers, and the FastAPI `/docs`
  pages are turned off. A new external script, font, or image host must be added to the policy in
  `websocketapi.py`.
- Use a read-only Neo4j account at runtime where possible. Parameterized queries and read
  routing do not replace database permissions.

## Limits and failure handling

| Default limit | Value |
| --- | --- |
| Question length | 2,000 characters |
| Application frame | 16 KiB; also use `--ws-max-size 16384` |
| Request duration | 120 seconds, can be lowered in `.env` |
| Active requests | 4 per process |
| Questions per IP | 12 per minute per process |
| Theme paths | 5 |
| Verses per path | 25, ordered by surah and verse |
| Final context | 60 unique verses / 30,000 JSON characters |

Stopping a request or losing the connection cancels the server task. The frontend reconnects
with a delay that grows to 15 seconds and resends an unanswered question once; after that, resending
needs the retry button. If a service fails, the pipeline continues where it can:

| Failure | Behaviour |
| --- | --- |
| Query rewriting | Uses the topic words of the question |
| Pinecone or embeddings | Word search only |
| Theme selection | Uses the best-ranked candidates |
| Neo4j | Verses come from the bundled dataset, and the progress text says so |
| Answering LLM | The question fails with an error and a retry button |

An answer cut off at the length limit says so. A 150-second frontend timeout is the
backstop if the server is silent.

## Dataset and ingestion

The corpus has 114 surahs, 6,236 verses, and 2,809 theme paths. Every theme reference points to an
existing verse, and 44 leaf theme names appear in several branches with different verse lists. See the
[data quality report](data-quality.json). The runtime limits verses to the full path in the catalog.

Eight references in the original dataset pointed to verses that do not exist. They were corrected in
December 2026 in the dataset and in the live graph:

| Original | Corrected | Basis |
| --- | --- | --- |
| 1:64 | 12:64 | Only gap in the sequence 12:63 to 12:92 |
| 103:6 | 102:6 | Only gap in the sequence 102:1 to 102:8 |
| 221:10 | 21:10 | Contains the word the theme is named after |
| 23:161 | 23:111 | The verse in that surah about the reward for patience |
| 61:15 | 61:14 | The other verse in that surah that mentions the Children of Israel |
| 8:128 | 8:12 | Likely: continues 8:5 to 8:11 on support at Badr |
| 48:57 | 48:11, 57:10 | Likely: two merged references with the closing phrase of the theme |
| 58:58 | 58:11, 58:13 | Likely: same closing phrase |

The rows marked "likely" fit their themes but were not checked against the dataset's original source.

Offline validation, without `.env` or Neo4j:

```powershell
python quranrag/process/validate_data.py --output output/data-quality.json
powershell.exe -NoProfile -ExecutionPolicy Bypass -File quranrag/process/ingest_neo4j_safe.ps1 -ValidateOnly
```

Add `--strict` to the Python validator to exit with code 1 on anomalies.

To fill a **new, empty** database, use an account with write access and the Neo4j HTTP API on
port 7474:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File quranrag/process/ingest_neo4j_safe.ps1
```

> [!WARNING]
> Do not run the full script against the existing graph. That graph uses different property
> names, so the script would create duplicate nodes. The notebooks are an archive of the data
> preparation, and some cells **delete all data** in the database or index set in `.env`.

Notebook dependencies are not part of the runtime lockfile.

## Tests and dependency audit

```powershell
python -m ruff check quranrag
python -m pytest -q
npm --prefix quranragfrontend run lint
npm --prefix quranragfrontend test
npm --prefix quranragfrontend run build
npm --prefix quranragfrontend audit --audit-level=moderate
python -m pip_audit --progress-spinner off
```

Tests replace the external services, so they need no keys and make no paid LLM calls. CI runs
tests, lint, build, dependency audits, the dataset report, and a Docker image check on every
push and pull request.

The lockfiles are compiled for Python 3.12. Update them deliberately, then rerun the tests:

```powershell
uv pip compile quranrag/requirements.txt --python-version 3.12 -o quranrag/requirements.lock --no-annotate
uv pip compile quranrag/requirements-dev.txt --python-version 3.12 -o quranrag/requirements-dev.lock --no-annotate
```

## Measuring retrieval quality

`quranrag/evaluate.py` compares saved predictions with a human-reviewed JSONL reference.
One case per line:

```json
{"id":"case-001","question":"A reviewed question","expected_verse_ids":["2:153"]}
```

One prediction per line, in retrieval order:

```json
{"id":"case-001","retrieved_verse_ids":["2:153","2:155"]}
```

These lines only show the format; they are not a validated benchmark. Use an empty expected list
for questions the corpus cannot answer. Case IDs must match exactly in both files.

```powershell
python quranrag/evaluate.py --cases output/cases.jsonl --predictions output/predictions.jsonl --k 5 --output output/evaluation.json
```

The results are recall@k, precision@k, MRR@k, and how often the system correctly retrieves
nothing for unanswerable cases. This measures retrieval, not the correctness of LLM answers.

## Project structure

```text
Dockerfile, render.yaml      single-service image and Render blueprint
quranrag/
  config.py                  settings and limits
  websocketapi.py            transport, validation, cancellation, rate limit
  multi_agent.py             five-step LangGraph pipeline
  module/catalog.py          theme path to valid verse IDs, verse texts
  module/lexical.py          word search over theme names and translations
  module/retrieval.py        candidates, context, graph data, citation validation
  module/skill/              rewriting, embedding search, path selection, Neo4j, answering
  process/                   source data, ingestion, offline validation
  tests/                     regression tests without external services
  evaluate.py                offline retrieval evaluation
quranragfrontend/src/
  components/                profile, chat, map, source verses
  session.js                 session validation and storage
docs/                        implementation audit and data quality report
```

## Author

Muhammad Dani Nasution · Informatics Engineering, Universitas Islam Riau ·
[@mdaninas](https://github.com/mdaninas)
