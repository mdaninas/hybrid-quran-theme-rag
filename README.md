# Thematic Qur'an Hybrid RAG

Ask a question about the Qur'an in Indonesian and get an answer with cited verses, plus a map
of the themes behind it. Every citation opens the Arabic text and its Indonesian translation.

**Live site:** https://hybrid-rag-quran.nasution.online (the first visit may take a minute to load)

![Answer about patience with cited verses, a theme map, and the source verse](quranragfrontend/src/assets/preview-desktop.webp)

Undergraduate thesis project at Universitas Islam Riau.

## Features

- **Hybrid search** over 2,809 theme paths and 6,236 verses: embeddings, word search, and a theme graph.
- **Checked citations.** An answer that cites a verse outside its sources is not shown.
- **Theme map** linking the themes of an answer to their verses.
- **Live progress** over WebSocket, with cancellation and automatic reconnection.
- **Graceful fallback.** If Neo4j is down, verses come from the bundled dataset. If vector search is
  down, word search continues alone.

## How it works

```mermaid
flowchart LR
    Q[Question] --> R[LLM: search phrases]
    R --> V[Pinecone: embeddings]
    R --> W[Word search]
    V --> S[LLM: pick themes]
    W --> S
    S --> G[Neo4j: verses of each theme]
    G --> A[LLM: answer]
    A --> C[Citation check]
```

Citations are checked, interpretations are not. Always read the source verse before citing.

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS |
| Backend | Python 3.12, FastAPI, LangGraph, LangChain |
| Data | Neo4j Aura (theme graph), Pinecone (vectors) |
| Models | OpenAI `gpt-6-luna` and `text-embedding-ada-002` |
| Delivery | Docker, Render, GitHub Actions |

## Run locally

Requires Git, Python 3.12, Node 24, and OpenAI, Pinecone, and Neo4j accounts. The Pinecone index and
the Neo4j graph must already hold the data; the [technical guide](docs/GUIDE.md#dataset-and-ingestion)
explains how.

1. Get the code and install the dependencies (PowerShell):

   ```powershell
   git clone https://github.com/mdaninas/hybrid-quran-theme-rag.git
   cd hybrid-quran-theme-rag
   python -m venv .venv
   ./.venv/Scripts/python.exe -m pip install -r quranrag/requirements-dev.lock
   npm --prefix quranragfrontend ci
   ```

2. Create the settings file, then fill in the values marked as required:

   ```powershell
   Copy-Item quranrag/.env.example quranrag/.env
   ```

3. Start the backend:

   ```powershell
   ./.venv/Scripts/python.exe -m uvicorn websocketapi:api --app-dir quranrag --port 8000 --ws-max-size 16384
   ```

4. Start the frontend in a second terminal, then open http://127.0.0.1:5173:

   ```powershell
   npm --prefix quranragfrontend run dev
   ```

On Linux and macOS, use `.venv/bin/python` and `cp` instead.

## Tests

The tests need no API keys and make no paid calls.

```powershell
./.venv/Scripts/python.exe -m ruff check quranrag
./.venv/Scripts/python.exe -m pytest -q
npm --prefix quranragfrontend run lint
npm --prefix quranragfrontend test
```

## Project structure

```text
quranrag/            backend: pipeline, WebSocket API, dataset, tests
quranragfrontend/    frontend: chat, theme map, source verses
docs/                technical guide and data reports
Dockerfile           one image for the frontend and backend
render.yaml          deployment settings for Render
```

The [technical guide](docs/GUIDE.md) covers deployment, limits, data ingestion, and evaluation.
**Read it before running any ingestion script or notebook: some of them delete data.**

## Author

Muhammad Dani Nasution · [@mdaninas](https://github.com/mdaninas)
