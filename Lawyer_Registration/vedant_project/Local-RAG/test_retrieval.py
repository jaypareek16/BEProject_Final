# test_retrieval.py

import chromadb
from sentence_transformers import SentenceTransformer

def test_query(query, persist_directory="C:/Local-RAG/mva_index"):
    # Load ChromaDB
    client = chromadb.PersistentClient(path=persist_directory)
    collection = client.get_or_create_collection("mva_sections")

    # Load embedding model
    embedder = SentenceTransformer("all-MiniLM-L6-v2")

    # Encode query
    query_embedding = embedder.encode([query]).tolist()

    # Perform similarity search
    results = collection.query(
        query_embeddings=query_embedding,
        n_results=3
    )

    print("\nQuery:", query)
    print("Top Results:")
    for i, doc in enumerate(results["documents"][0]):
        print(f"\nResult {i+1}:")
        print(doc[:500], "..." if len(doc) > 500 else "")
        print("Metadata:", results["metadatas"][0][i])


if __name__ == "__main__":
    # Example query
    test_query("What is the penalty for driving without a licence?")
