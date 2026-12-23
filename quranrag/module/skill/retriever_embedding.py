import asyncio
import os
from functools import lru_cache
from langchain_openai import OpenAIEmbeddings
from langchain_core.documents import Document
from pinecone import PineconeAsyncio
from config import EMBEDDING_MODEL


@lru_cache(maxsize=1)
def get_embeddings():
    return OpenAIEmbeddings(model=EMBEDDING_MODEL, request_timeout=30, max_retries=1)


async def search_vectorstore(queries, top_k):
    """Return one ranked result list per query."""
    async with asyncio.timeout(45):
        vectors = await get_embeddings().aembed_documents(queries)
        # Each request owns its async session, including on cancellation.
        async with PineconeAsyncio(api_key=os.environ["PINECONE_API_KEY"]) as client:
            host = os.getenv("PINECONE_INDEX_HOST")
            if not host:
                host = (await client.describe_index(os.environ["INDEX_NAME1"])).host
            async with client.IndexAsyncio(host=host) as index:
                results = await asyncio.gather(*(
                    index.query(vector=vector, top_k=top_k,
                                namespace=os.getenv("PINECONE_NAMESPACE") or "",
                                include_metadata=True) for vector in vectors))
    return [[(Document(page_content="", metadata=match.metadata or {}), match.score)
             for match in result.matches] for result in results]
