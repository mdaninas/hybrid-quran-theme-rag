# Thematic Qur'an Hybrid RAG

Ask a question about the Qur'an in Indonesian and get an answer with cited verses, plus a map
of the themes behind it. Undergraduate thesis project at Universitas Islam Riau.

**Live site:** https://hybrid-rag-quran.nasution.online (the first visit may take a minute to load)

## How it works

1. An LLM turns the question into short search phrases.
2. Pinecone and a word search find matching themes, and the LLM picks the relevant ones.
3. Neo4j returns the verses under those themes.
4. The LLM writes the answer, and its verse citations are checked against the sources.

Citations are checked, interpretations are not. Always read the source verse before citing.

## Run locally

Requires Python 3.12, Node 24, and OpenAI, Pinecone, and Neo4j accounts with the data loaded.

```powershell
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r quranrag/requirements.lock
npm --prefix quranragfrontend ci
Copy-Item quranrag/env.example quranrag/.env   # then fill in the required values
```

Start the backend and the frontend in two terminals, then open http://127.0.0.1:5173:

```powershell
./.venv/Scripts/python.exe -m uvicorn websocketapi:api --app-dir quranrag --port 8000 --ws-max-size 16384
npm --prefix quranragfrontend run dev
```

See the [technical guide](docs/GUIDE.md) for deployment, limits, data ingestion, and tests.
**Read it before running any ingestion script or notebook: some of them delete data.**

## Author

Muhammad Dani Nasution · [@mdaninas](https://github.com/mdaninas)
