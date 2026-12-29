<div align="center">

<a href="https://hybrid-rag-quran.nasution.online"><img src="docs/images/banner.webp" alt="Ruang Jelajah: ask the Qur'an and read the verses behind the answer" width="100%"></a>

<h1>Ruang Jelajah Al-Qur'an</h1>

**Ask a question in Indonesian. Get an answer you can trace back to the verse.**

[![Checks](https://github.com/mdaninas/hybrid-quran-theme-rag/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/mdaninas/hybrid-quran-theme-rag/actions/workflows/ci.yml)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3b5bfd)
![React 19](https://img.shields.io/badge/React-19-3b5bfd)
![Neo4j](https://img.shields.io/badge/Neo4j-theme_graph-ff7550)
![Pinecone](https://img.shields.io/badge/Pinecone-vectors-ff7550)

[**Try it live**](https://hybrid-rag-quran.nasution.online) · [How it works](#how-it-works) · [Run it locally](#run-locally) · [Technical guide](docs/GUIDE.md)

<sub>The site sleeps when idle, so the first visit may take a minute.</sub>

</div>

## Why it exists

Language models answer questions about scripture fluently, and sometimes cite verses that do not say
what they claim, or do not exist. A keyword search has the opposite problem: it only finds a verse if
you already know its words.

This project, an undergraduate thesis at Universitas Islam Riau, looks for a middle way. The model may
only write from verses the system has retrieved, every citation is checked before the answer is shown,
and each one opens the Arabic text with its Indonesian translation.

## What makes it different

| | |
| --- | --- |
| **Three searches, one answer** | Embeddings find meaning, word search finds exact terms, and a graph of 2,809 theme paths connects them to 6,236 verses. |
| **Citations that are checked** | If an answer cites a verse that was not retrieved, readers see the source verses instead of that answer. |
| **A map, not just a list** | Each answer comes with a map of its themes and verses, so readers can explore around the question. |
| **It keeps working** | If Neo4j is down, verses come from a bundled copy. If vector search is down, word search carries on. |

## How it works

```mermaid
flowchart LR
    Q([Question]) --> R[Rewrite into<br/>search phrases]
    R --> V[(Pinecone<br/>embeddings)]
    R --> W[(Word search<br/>themes and verses)]
    V --> S[Pick the<br/>relevant themes]
    W --> S
    S --> G[(Neo4j<br/>theme graph)]
    G --> A[Write the answer]
    A --> C{Citations<br/>valid?}
    C -->|yes| Y([Answer, map, verses])
    C -->|no| N([Source verses only])
```

Progress streams to the browser over WebSocket while each step runs.

> Checking a citation proves that the verse was retrieved, not that the interpretation is right.
> Always read the source verse before citing.

## Built with

| Part | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS, hand-drawn SVG theme map |
| Backend | Python 3.12, FastAPI, LangGraph, LangChain |
| Data | Neo4j Aura, Pinecone |
| Models | OpenAI `gpt-6-luna`, `text-embedding-ada-002` |
| Delivery | Docker, Render, GitHub Actions |

## Run locally

You need Git, Python 3.12, Node 24, and OpenAI, Pinecone, and Neo4j accounts. The Pinecone index and the
Neo4j graph must already hold the data; the [technical guide](docs/GUIDE.md#dataset-and-ingestion)
explains how.

```powershell
git clone https://github.com/mdaninas/hybrid-quran-theme-rag.git
cd hybrid-quran-theme-rag
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r quranrag/requirements-dev.lock
npm --prefix quranragfrontend ci
Copy-Item quranrag/.env.example quranrag/.env   # then fill in the required values
```

Start the backend and the frontend in two terminals, then open http://127.0.0.1:5173:

```powershell
./.venv/Scripts/python.exe -m uvicorn websocketapi:api --app-dir quranrag --port 8000 --ws-max-size 16384
```

```powershell
npm --prefix quranragfrontend run dev
```

On Linux and macOS, use `.venv/bin/python` and `cp` instead.

<details>
<summary><b>Run the tests</b> (no API keys, no paid calls)</summary>

```powershell
./.venv/Scripts/python.exe -m ruff check quranrag
./.venv/Scripts/python.exe -m pytest -q
npm --prefix quranragfrontend run lint
npm --prefix quranragfrontend test
```

</details>

<details>
<summary><b>Project structure</b></summary>

```text
quranrag/            backend: pipeline, WebSocket API, dataset, tests
quranragfrontend/    frontend: chat, theme map, source verses
docs/                technical guide and data reports
Dockerfile           one image for the frontend and backend
render.yaml          deployment settings for Render
```

</details>

> [!WARNING]
> Read the [technical guide](docs/GUIDE.md) before running any ingestion script or notebook. Some of them
> delete data.

## Author

**Muhammad Dani Nasution**, Informatics Engineering, Universitas Islam Riau · [@mdaninas](https://github.com/mdaninas)
