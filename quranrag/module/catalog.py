"""Local source catalog prevents identically named graph themes mixing verse lists."""
import json
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[1] / "process"


def index_theme_paths(data):
    paths = defaultdict(set)

    def visit(node, path=()):
        if isinstance(node, dict):
            if "surah" in node and "ayat" in node:
                paths[path].add(f"{node['surah']}:{node['ayat']}")
            else:
                for name, value in node.items():
                    visit(value, (*path, name))
        elif isinstance(node, list):
            for value in node:
                visit(value, path)
    visit(data)
    return dict(paths)


@lru_cache(maxsize=1)
def verses():
    """Every verse by ID, in the shape the graph query returns."""
    surahs = json.loads((DATA_DIR / "READY" / "NODE_SURAH.json").read_text(encoding="utf-8"))
    names = {str(s["id"]): s["nama_latin"] for s in surahs}
    rows = json.loads((DATA_DIR / "READY" / "NODE_AYAT.json").read_text(encoding="utf-8"))
    return {v["surah:ayat"]: {
        "id_ayat": v["ayat"], "id_surah": v["id_surah"], "id_surah_ayat": v["surah:ayat"],
        "ayat_arab": v["ayat_arab"], "ayat_indonesia": v["ayat_bahasa_indonesia"] or "",
        "surah": names[str(v["id_surah"])]} for v in rows}


@lru_cache(maxsize=1)
def verse_texts():
    return {ref: verse["ayat_indonesia"] for ref, verse in verses().items()}


@lru_cache(maxsize=1)
def source_catalog():
    themes = json.loads((DATA_DIR / "tematik_.json").read_text(encoding="utf-8"))
    valid_ids = verse_texts().keys()
    return {path: refs & valid_ids for path, refs in index_theme_paths(themes).items()}


def allowed_verse_ids(themes):
    return sorted(source_catalog().get(tuple(themes), set()),
                  key=lambda ref: tuple(map(int, ref.split(":"))))
