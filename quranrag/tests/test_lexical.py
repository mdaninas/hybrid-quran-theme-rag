from module.lexical import search_themes, search_verses, tokens
from module.retrieval import format_candidates, merge_candidates, parse_selection, split_phrases


def named(path, score=0.8):
    return {"themes": path.split(" > "), "path": path, "score": score}


def test_word_forms_share_a_stem():
    assert tokens("BERSABARLAH") == tokens("kesabaran") == tokens("sabar")
    assert tokens("ketenteraman") == tokens("TENTRAM")


def test_theme_names_found_for_patience():
    paths = search_themes("SABAR", 8)
    assert len(paths) == 8
    assert all("SABAR" in path[-1] for path in paths)


def test_topic_without_theme_name_is_found_by_verse_text():
    assert search_themes("HATI TENTERAM", 8) == []
    assert "13:28" in dict(search_verses("HATI TENTERAM", 6))


def test_phrase_without_searchable_words_matches_nothing():
    assert search_themes("YANG DI", 8) == [] and search_verses("", 6) == []


def test_split_phrases_cleans_numbering_and_falls_back():
    assert split_phrases("1. SABAR  \n- TABAH\n\nSABAR", "x") == ["SABAR", "TABAH"]
    assert split_phrases(" \n", "pertanyaan") == ["pertanyaan"]


def test_text_only_paths_are_limited_to_matched_verses():
    merged = merge_candidates([[named("A > B")]], [[("A", "B"), ("C", "D")]],
                              [("1:1", ("A", "B")), ("1:2", ("E",)), ("1:2", ("E",))], 10)
    assert [(c["path"], c["score"], c["verse_ids"]) for c in merged] == [
        ("A > B", 0.8, None), ("C > D", None, None), ("E", None, ["1:2"])]
    listing = format_candidates(merged, {"1:1": "Satu", "1:2": "Dua"})
    assert listing == "1. A > B | ayat: Satu\n2. C > D\n3. E | ayat: Dua"


def test_selection_ignores_invalid_numbers_and_allows_none():
    candidates = [named("A"), named("B"), named("C")]
    assert parse_selection("3, 9, 1, 3", candidates, 5) == [candidates[2], candidates[0]]
    assert parse_selection("0", candidates, 5) == []
    assert parse_selection("tidak jelas", candidates, 2) == candidates[:2]


def test_only_matched_verses_are_requested(monkeypatch):
    import asyncio
    import pytest
    import module.skill.retriever_graph as graph
    monkeypatch.setattr(graph, "allowed_verse_ids", lambda themes: ["1:1", "1:2"])
    monkeypatch.setattr(graph, "get_driver", lambda: pytest.fail("No verse should be queried"))
    assert asyncio.run(graph.retrieve_from_graph(["A"], ["2:2"])) == []
