"""Five-step hybrid retrieval pipeline; no service connections at import time."""
import asyncio
import json
import logging
from config import MAX_CONTEXT_CHARS, MAX_CONTEXT_VERSES, MAX_QUESTION_LENGTH, RETRIEVAL_TOP_K
from langgraph.graph import END, START, StateGraph
from module.catalog import verse_texts
from module.lexical import keywords, search_themes, search_verses
from module.retrieval import (NO_SOURCES, collect_sources, format_candidates, graph_from_group,
                              merge_candidates, parse_selection, select_paths, split_phrases,
                              validate_answer)
from module.skill.path_selection import get_selection_chain
from module.skill.query_rewriting import get_extraction_chain
from module.skill.reasoning import get_reasoning_chain
from module.skill.retriever_embedding import search_vectorstore
from module.skill.retriever_graph import close_driver, retrieve_from_graph, retrieve_from_local
from module.state.state import GraphState

logger = logging.getLogger(__name__)
RESULTS_PER_PHRASE = 8
MAX_THEME_CANDIDATES = 45
VERSES_PER_PHRASE = 6
TRUNCATED = "\n\n*Jawaban ini terpotong karena terlalu panjang. Coba pertanyaan yang lebih spesifik.*"


def text_of(response):
    """LLM reply text; non-text content counts as an empty reply."""
    return response.content if isinstance(response.content, str) else ""


def was_cut(response):
    return (getattr(response, "response_metadata", None) or {}).get("finish_reason") == "length"


async def attempt(name, call, fallback):
    """Optional steps must not fail the question; only the exception type is logged."""
    try:
        return await call
    except Exception as exc:
        logger.warning("%s unavailable, continuing without it exception=%s", name, type(exc).__name__)
        return fallback


async def rewrite(question):
    return text_of(await get_extraction_chain().ainvoke({"pertanyaan": question})).strip()[:500]


async def select(question, candidates):
    return text_of(await get_selection_chain().ainvoke({
        "pertanyaan": question, "limit": RETRIEVAL_TOP_K,
        "kandidat": format_candidates(candidates, verse_texts())}))


async def STEP_1(state):
    question = state["pertanyaan"]
    phrases = await attempt("query rewriting", rewrite(question), "")
    return {"query_rewrite": phrases or keywords(question) or question,
            "thought": "Mencari jalur tema yang sesuai dengan pertanyaan."}


async def STEP_2(state):
    phrases = split_phrases(state["query_rewrite"], state["pertanyaan"])
    results = await attempt("vector search", search_vectorstore(phrases, RESULTS_PER_PHRASE), [])
    candidates = merge_candidates(
        [select_paths(result) for result in results],
        [search_themes(phrase, RESULTS_PER_PHRASE) for phrase in phrases],
        [match for phrase in phrases for match in search_verses(phrase, VERSES_PER_PHRASE)],
        MAX_THEME_CANDIDATES)
    paths = []
    if candidates:
        reply = await attempt("path selection", select(state["pertanyaan"], candidates), "")
        paths = parse_selection(reply, candidates, RETRIEVAL_TOP_K)
    return {"paths": paths, "thought": f"Ditemukan {len(paths)} jalur tema untuk ditelusuri."}


async def STEP_3(state):
    return {"thought": f"Memeriksa hubungan tema dan ayat pada {len(state['paths'])} jalur."}


async def STEP_4(state):
    groups, graph_available = [], True
    for path in state["paths"]:
        wanted = path["themes"], path["verse_ids"]
        verses = None
        if graph_available:
            verses = await attempt("graph database", retrieve_from_graph(*wanted), None)
        if verses is None:
            # Do not wait for the same connection failure again on every path.
            graph_available = False
            verses = retrieve_from_local(*wanted)
        groups.append({**path, "full_path": path["path"], "ayat_collection": verses})
    sources = collect_sources(groups, MAX_CONTEXT_VERSES, MAX_CONTEXT_CHARS)
    allowed = {source["id_surah_ayat"] for source in sources}
    graphs = [graph_from_group(group, allowed) for group in groups]
    thought = f"Menggunakan {len(sources)} ayat unik sebagai sumber jawaban."
    if not graph_available:
        thought += " Database graf sedang tidak tersedia, jadi ayat diambil dari data lokal."
    return {"sources": sources, "graphs": graphs, "thought": thought}


async def STEP_5(state):
    sources = state["sources"]
    if not sources:
        return {"jawaban_final": NO_SOURCES, "citation_status": "no_sources", "thought": "Pencarian selesai."}
    result = await get_reasoning_chain().ainvoke({
        "pertanyaan": state["pertanyaan"], "retrieval": json.dumps(sources, ensure_ascii=False),
    })
    cut = was_cut(result)
    answer, status = validate_answer(text_of(result), sources, cut)
    if cut and status == "validated":
        answer += TRUNCATED
    if status == "fallback":
        logger.warning("Generated answer failed source citation validation")
    return {"jawaban_final": answer, "citation_status": status, "thought": "Jawaban selesai."}


workflow = StateGraph(GraphState)
for number, step in enumerate((STEP_1, STEP_2, STEP_3, STEP_4, STEP_5), start=1):
    workflow.add_node(f"STEP{number}", step)
workflow.add_edge(START, "STEP1")
for number in range(1, 5):
    workflow.add_edge(f"STEP{number}", f"STEP{number + 1}")
workflow.add_edge("STEP5", END)
app = workflow.compile()


async def main():
    question = input("Apa yang ingin Anda ketahui?\n").strip()
    if not 1 <= len(question) <= MAX_QUESTION_LENGTH:
        raise SystemExit(f"Pertanyaan harus berisi 1–{MAX_QUESTION_LENGTH} karakter.")
    try:
        result = await app.ainvoke({"pertanyaan": question})
        print(result["jawaban_final"])
    finally:
        await close_driver()


if __name__ == "__main__":
    asyncio.run(main())
