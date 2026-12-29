"""Word search over local theme names and verse translations.

Embeddings miss short Indonesian topics, and some topics are not theme names at all.
"""
import re
from collections import defaultdict
from functools import lru_cache
from module.catalog import source_catalog, verse_texts

STOPWORDS = frozenset(
    "ada adalah agar akan apa atau bagi bagaimana dalam dan dari dengan di ini itu "
    "juga kepada ke oleh pada para saat sebagai seperti tentang untuk yang".split())
QUESTION_WORDS = frozenset(
    "al alquran apakah artinya arti ayat berapa jelaskan kata kapan makna mana maksud mengapa "
    "menjelaskan menurut qur quran quraan siapa tema".split())
PREFIX = re.compile(r"^(?:ber|ter|per|meng|mem|men|me|pe|ke|di|se)(?=\w{4})")
SUFFIX = re.compile(r"(?<=\w{4})(?:kan|an|i)$")
PARTICLE = re.compile(r"(?<=\w{4})(?:lah|kah|nya|mu|ku)$")


def stem(word):
    """Rough stem; index and query share it, so it only needs to be consistent."""
    word = PARTICLE.sub("", word)
    word = SUFFIX.sub("", PREFIX.sub("", word))
    return word.replace("tentram", "tenteram")


def tokens(text):
    words = re.findall(r"[^\W\d_]+", re.sub(r"['’`]", "", text.lower()))
    return {stem(word) for word in words if len(word) > 1 and word not in STOPWORDS}


def keywords(question, limit=6):
    """Topic words of a question, one per line, for when the LLM cannot rewrite it."""
    words = re.findall(r"[^\W\d_]+", re.sub(r"['’`]", "", question.lower()))
    skipped = STOPWORDS | QUESTION_WORDS
    return "\n".join(list(dict.fromkeys(
        word.upper() for word in words if len(word) > 2 and word not in skipped))[:limit])


@lru_cache(maxsize=1)
def indexes():
    themes, verses, verse_paths = defaultdict(set), defaultdict(set), defaultdict(list)
    for path, refs in source_catalog().items():
        for token in tokens(" ".join(path)):
            themes[token].add(path)
        for ref in refs:
            verse_paths[ref].append(path)
    for ref, text in verse_texts().items():
        if ref in verse_paths:
            for token in tokens(text):
                verses[token].add(ref)
    return dict(themes), dict(verses), dict(verse_paths)


def matching(index, phrase):
    """Entries holding every word of the phrase."""
    found = [index.get(token, set()) for token in tokens(phrase)]
    return set.intersection(*found) if found else set()


def search_themes(phrase, limit):
    wanted = tokens(phrase)

    def rank(path):
        # A match in the leaf, then in a short leaf, is the most specific one.
        leaf = tokens(path[-1])
        return (-len(wanted & leaf), len(leaf), path)
    return sorted(matching(indexes()[0], phrase), key=rank)[:limit]


def search_verses(phrase, limit):
    """Shortest matching verses as (ref, most specific theme path holding it)."""
    texts, catalog, verse_paths = verse_texts(), source_catalog(), indexes()[2]
    refs = sorted(matching(indexes()[1], phrase), key=lambda ref: (len(texts[ref]), ref))
    return [(ref, min(verse_paths[ref], key=lambda path: (len(catalog[path]), path)))
            for ref in refs[:limit]]
