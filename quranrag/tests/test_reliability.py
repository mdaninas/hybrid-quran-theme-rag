"""Failures of external services must degrade the answer, not the whole question."""
import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import multi_agent
import pytest
import websocketapi as api
from fastapi.testclient import TestClient
from module.catalog import source_catalog
from module.lexical import keywords
from module.retrieval import validate_answer
from module.skill import retriever_graph as graph
from neo4j.exceptions import ServiceUnavailable

SOURCE = {"id_surah_ayat": "2:153", "surah": "Al-Baqarah", "ayat_indonesia": "Teks."}


def reply(content, finish_reason="stop"):
    message = SimpleNamespace(content=content, response_metadata={"finish_reason": finish_reason})
    return lambda: SimpleNamespace(ainvoke=AsyncMock(return_value=message))


def broken():
    return SimpleNamespace(ainvoke=AsyncMock(side_effect=RuntimeError("down")))


def path_of(themes):
    return {"themes": list(themes), "path": " > ".join(themes), "score": None, "verse_ids": None}


def test_local_verses_replace_an_unavailable_graph(monkeypatch):
    first, second = [path for path, refs in source_catalog().items() if refs][:2]
    query = AsyncMock(side_effect=ServiceUnavailable("paused"))
    monkeypatch.setattr(multi_agent, "retrieve_from_graph", query)
    result = asyncio.run(multi_agent.STEP_4({"paths": [path_of(first), path_of(second)]}))
    assert query.await_count == 1
    assert {s["id_surah_ayat"] for s in result["sources"]} <= source_catalog()[first] | source_catalog()[second]
    assert result["sources"][0]["ayat_arab"] and result["sources"][0]["surah"]
    assert result["graphs"][0]["nodes"] and "data lokal" in result["thought"]


def test_local_verses_have_the_fields_of_the_graph_query():
    themes = next(path for path, refs in source_catalog().items() if refs)
    query = graph.build_query(["A"])
    assert all(f"AS {field}" in query for field in graph.retrieve_from_local(themes)[0])


def test_an_empty_graph_result_is_not_treated_as_a_failure(monkeypatch):
    monkeypatch.setattr(multi_agent, "retrieve_from_graph", AsyncMock(return_value=[]))
    result = asyncio.run(multi_agent.STEP_4({"paths": [path_of(next(iter(source_catalog())))]}))
    assert result["sources"] == [] and "data lokal" not in result["thought"]


def test_word_search_continues_without_llm_and_vector_search(monkeypatch):
    monkeypatch.setattr(multi_agent, "get_extraction_chain", broken)
    monkeypatch.setattr(multi_agent, "get_selection_chain", broken)
    monkeypatch.setattr(multi_agent, "search_vectorstore", AsyncMock(side_effect=OSError("down")))
    question = {"pertanyaan": "Apa makna sabar dalam Al-Qur'an?"}
    rewritten = asyncio.run(multi_agent.STEP_1(question))
    assert rewritten["query_rewrite"] == "SABAR"
    paths = asyncio.run(multi_agent.STEP_2({**question, **rewritten}))["paths"]
    assert paths and all("SABAR" in path["path"] for path in paths)


def test_cancellation_is_not_swallowed():
    with pytest.raises(asyncio.CancelledError):
        asyncio.run(multi_agent.attempt("x", AsyncMock(side_effect=asyncio.CancelledError)(), None))


def test_keywords_keep_topic_words_only():
    assert keywords("Bagaimana Al-Qur'an menjelaskan keadilan?") == "KEADILAN"


def test_cut_answer_is_marked_and_loses_its_unfinished_citation(monkeypatch):
    text = "Sabar [QS. A 2:153](verse:2:153). Lalu [QS. A 2:15"
    monkeypatch.setattr(multi_agent, "get_reasoning_chain", reply(text, "length"))
    result = asyncio.run(multi_agent.STEP_5({"pertanyaan": "x", "sources": [SOURCE]}))
    assert result["citation_status"] == "validated"
    assert "terpotong" in result["jawaban_final"] and "2:15 " not in result["jawaban_final"]
    monkeypatch.setattr(multi_agent, "get_reasoning_chain", reply("[QS. A 2:153](verse:2:153)"))
    assert "terpotong" not in asyncio.run(
        multi_agent.STEP_5({"pertanyaan": "x", "sources": [SOURCE]}))["jawaban_final"]


@pytest.mark.parametrize(("tail", "status"), [
    ("dan 2:153-155", "fallback"), ("dan 2:153–2:155", "fallback"), ("dan 2:153-154", "validated")])
def test_ranges_must_be_fully_covered_by_sources(tail, status):
    sources = [SOURCE, {**SOURCE, "id_surah_ayat": "2:154"}]
    if "2:155" in tail:
        sources.append({**SOURCE, "id_surah_ayat": "2:155"})
        sources.pop(1)
    assert validate_answer(f"[QS. A 2:153](verse:2:153) {tail}", sources)[1] == status


def test_range_in_a_link_label_is_reduced_to_the_linked_verse():
    assert validate_answer("[QS. A 2:153-157](verse:2:153)", [SOURCE]) == (
        "[QS. Al-Baqarah 2:153](verse:2:153)", "validated")


def test_web_links_are_removed_from_answers():
    answer, status = validate_answer("[QS. A 2:153](verse:2:153) [situs](https://example.com)", [SOURCE])
    assert status == "validated" and answer.endswith(" situs")


def test_graph_reads_are_retried_by_the_driver(monkeypatch):
    session = AsyncMock()
    session.__aenter__.return_value = session
    session.execute_read.return_value = [{"ok": 1}]
    monkeypatch.setattr(graph, "get_driver", lambda: SimpleNamespace(session=lambda **kwargs: session))
    assert asyncio.run(graph.read("RETURN 1 AS ok")) == [{"ok": 1}]
    session.execute_read.assert_awaited_once()


def test_database_health_is_cached_and_separate(monkeypatch):
    monkeypatch.setattr(api, "missing_settings", lambda: [])
    check = AsyncMock(side_effect=ServiceUnavailable("paused"))
    monkeypatch.setattr(graph, "read", check)
    with TestClient(api.api) as client:
        assert [client.get("/health/database").status_code for _ in range(3)] == [503] * 3
        assert check.await_count == 1
        assert client.get("/health").status_code == 200


def test_security_headers_and_hidden_api_docs():
    with TestClient(api.api) as client:
        response = client.get("/health")
        assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
        assert "ws://localhost:5173" in response.headers["content-security-policy"]
        assert response.headers["x-content-type-options"] == "nosniff"
        assert client.get("/docs").status_code == client.get("/openapi.json").status_code == 404


def test_rate_limit_address_uses_the_proxy_header_only_when_configured(monkeypatch):
    ws = SimpleNamespace(headers={"CF-Connecting-IP": "203.0.113.5"}, client=SimpleNamespace(host="10.0.0.1"))
    monkeypatch.setattr(api, "CLIENT_IP_HEADER", "")
    assert api.client_address(ws) == "10.0.0.1"
    monkeypatch.setattr(api, "CLIENT_IP_HEADER", "CF-Connecting-IP")
    assert api.client_address(ws) == "203.0.113.5"
    ws.headers = {}
    assert api.client_address(ws) == "10.0.0.1"
