"""Bounded, parameterized reads; database credentials stay on the server."""
import os
from neo4j import AsyncGraphDatabase, READ_ACCESS, unit_of_work
from config import MAX_VERSES_PER_PATH
from module.catalog import allowed_verse_ids, verses

_driver = None


def get_driver():
    global _driver
    if _driver is None:
        _driver = AsyncGraphDatabase.driver(
            os.environ["NEO4J_LOKAL_URI"],
            auth=(os.environ["NEO4J_LOKAL_USER"], os.environ["NEO4J_LOKAL_PASSWORD"]),
            connection_timeout=10, connection_acquisition_timeout=10,
            max_transaction_retry_time=5, max_connection_pool_size=10,
            # Hosted databases drop idle connections; test one before reusing it.
            liveness_check_timeout=30,
        )
    return _driver


async def close_driver():
    global _driver
    if _driver is not None:
        await _driver.close()
        _driver = None


def graph_themes(themes):
    """Collapse consecutive repeats: ingestion merges same-named themes and skips self-links."""
    return [t for i, t in enumerate(themes) if i == 0 or t != themes[i - 1]]


def build_query(themes):
    if not themes or len(themes) > 16 or any(not isinstance(t, str) or not t for t in themes):
        raise ValueError("Invalid thematic path")
    # Only a validated integer enters the query; dataset strings are parameters.
    hops = len(themes) - 1
    return f"""
        MATCH p=(a:Tematik {{nama: $root}})-[:SUB_TEMA*{hops}]->(b:Tematik {{nama: $leaf}})
        WHERE [n IN nodes(p) | n.nama] = $themes
        WITH DISTINCT b
        MATCH (b)-[:TERKAIT_AYAT]->(c:Ayat)<-[:MEMILIKI_AYAT]-(d:Surah)
        WHERE c.id IN $verse_ids
        RETURN DISTINCT c.ayat AS id_ayat, d.id AS id_surah,
            c.id AS id_surah_ayat, c.ayat_arab AS ayat_arab,
            c.ayat_indonesia AS ayat_indonesia, d.nama_latin AS surah
        ORDER BY toInteger(id_surah), toInteger(id_ayat)
        LIMIT $limit
    """.strip()


def path_verse_ids(themes, only=None):
    """Verse IDs of a theme path; `only` narrows them to verses matched by their own text."""
    return [ref for ref in allowed_verse_ids(themes) if only is None or ref in only]


def retrieve_from_local(themes, only=None):
    """Same verses from the bundled dataset, for when the graph database is unavailable."""
    return [dict(verses()[ref]) for ref in path_verse_ids(themes, only)[:MAX_VERSES_PER_PATH]]


async def read(query, parameters=None):
    """Run a read query; the driver retries dropped connections and transient errors."""
    @unit_of_work(timeout=20)
    async def work(transaction):
        return await (await transaction.run(query, parameters)).data()
    async with get_driver().session(
        database=os.getenv("NEO4J_DATABASE") or "neo4j", default_access_mode=READ_ACCESS,
    ) as session:
        return await session.execute_read(work)


async def retrieve_from_graph(themes, only=None):
    verse_ids = path_verse_ids(themes, only)
    if not verse_ids:
        return []
    # Verse IDs come from the full source path; only graph matching uses the collapsed one.
    themes = graph_themes(themes)
    return await read(build_query(themes), {
        "root": themes[0], "leaf": themes[-1], "themes": themes,
        "limit": MAX_VERSES_PER_PATH, "verse_ids": verse_ids,
    })
