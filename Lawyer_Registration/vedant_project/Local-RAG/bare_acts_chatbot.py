import os
import sys
import json
import textwrap
import requests
import chromadb
from typing import List, Tuple, Dict
from collections import defaultdict
from transformers import AutoTokenizer, AutoModel
import torch

PERSIST_DIR = os.environ.get("BARE_ACTS_INDEX_DIR", "bare_acts_index")
COLLECTION_NAME = os.environ.get("BARE_ACTS_COLLECTION", "bare_acts_collection")
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
GEN_MODEL = os.environ.get("MODEL", "gemma3:1b")
TOP_K = int(os.environ.get("TOP_K", "5"))
MAX_CONTEXT_CHARS = int(os.environ.get("MAX_CONTEXT_CHARS", "8000"))
TEMPERATURE = float(os.environ.get("TEMPERATURE", "0.2"))
NUM_QUERY_VARIATIONS = int(os.environ.get("NUM_QUERY_VARIATIONS", "3"))
RRF_K = int(os.environ.get("RRF_K", "60"))


class InLegalBERTEmbedder:
    
    def __init__(self, model_name="law-ai/InLegalBERT"):
        self.model_name = model_name
        self.tokenizer = None
        self.model = None
        self.device = None
        self._initialized = False
    
    def _initialize(self):

        if self._initialized:
            return
        
        print(f"Loading InLegalBERT model: {self.model_name}...")
        self.tokenizer = AutoTokenizer.from_pretrained(self.model_name)
        self.model = AutoModel.from_pretrained(self.model_name)
        self.model.eval()
        
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)
        print(f"Model loaded on device: {self.device}")
        self._initialized = True
    
    def encode(self, texts):
        self._initialize()
        
        if isinstance(texts, str):
            texts = [texts]
        
        encoded = self.tokenizer(
            texts,
            padding=True,
            truncation=True,
            max_length=512,
            return_tensors="pt"
        ).to(self.device)
        
        with torch.no_grad():
            outputs = self.model(**encoded)
            embeddings = outputs.last_hidden_state.mean(dim=1).cpu().numpy()
        
        if len(texts) == 1:
            return embeddings[0].tolist()
        return [emb.tolist() for emb in embeddings]


def load_collection():
    client = chromadb.PersistentClient(path=PERSIST_DIR)
    return client.get_or_create_collection(COLLECTION_NAME)


def generate_query_variations(original_query: str, num_variations: int = NUM_QUERY_VARIATIONS) -> List[str]:
    variations = [original_query]  # Always include original query
    
    # Template-based variations
    templates = [
        "What does the law say about {query}?",
        "Explain {query} in legal terms",
        "Details regarding {query}",
        "Legal provisions for {query}",
        "Information about {query} in Indian law",
        "What are the rules for {query}?",
        "Legal requirements for {query}",
    ]
    
    for template in templates[:num_variations - 1]:
        variation = template.format(query=original_query)
        variations.append(variation)
    
    return variations[:num_variations]


def retrieve_single_query(query: str, embedder: InLegalBERTEmbedder, top_k: int = TOP_K) -> Tuple[List[str], List[dict], List[str]]:
    collection = load_collection()
    
    # Generate embedding
    q_emb = embedder.encode(query)
    
    # Query ChromaDB
    res = collection.query(query_embeddings=[q_emb], n_results=top_k)
    docs = res.get("documents", [[]])[0]
    metas = res.get("metadatas", [[]])[0]
    ids = res.get("ids", [[]])[0]
    
    return docs, metas, ids


def reciprocal_rank_fusion(all_results: List[Tuple[List[str], List[dict], List[str]]], k: int = RRF_K) -> List[Tuple[str, dict, float]]:

    doc_scores = defaultdict(float)
    doc_metadata = {}
    doc_content = {}
    
    for rank, (docs, metas, ids) in enumerate(all_results):
        for i, (doc, meta, doc_id) in enumerate(zip(docs, metas, ids)):
            # RRF score: 1 / (k + rank)
            score = 1.0 / (k + i + 1)
            doc_scores[doc_id] += score
            
            if doc_id not in doc_metadata:
                doc_metadata[doc_id] = meta
                doc_content[doc_id] = doc
    
    sorted_docs = sorted(
        doc_scores.items(),
        key=lambda x: x[1],
        reverse=True
    )
    
    results = []
    for doc_id, score in sorted_docs:
        results.append((doc_content[doc_id], doc_metadata[doc_id], score))
    
    return results


def rag_fusion_retrieve(query: str, embedder: InLegalBERTEmbedder, top_k: int = TOP_K, silent: bool = False) -> Tuple[List[str], List[dict]]:

    query_variations = generate_query_variations(query, NUM_QUERY_VARIATIONS)
    
    if not silent:
        print(f"\nGenerated {len(query_variations)} query variations:")
        for i, qvar in enumerate(query_variations, 1):
            print(f"  {i}. {qvar}")
    
    all_results = []
    for qvar in query_variations:
        docs, metas, ids = retrieve_single_query(qvar, embedder, top_k)
        if docs:
            all_results.append((docs, metas, ids))
    
    if not all_results:
        return [], []
    
    # Apply RRF
    fused_results = reciprocal_rank_fusion(all_results, RRF_K)
    
    # Return top-k results
    top_results = fused_results[:top_k]
    docs = [doc for doc, _, _ in top_results]
    metas = [meta for _, meta, _ in top_results]
    
    return docs, metas


def build_context(chunks: List[str], metas: List[dict]) -> str:
    assembled = []
    total = 0
    
    for i, (chunk, meta) in enumerate(zip(chunks, metas)):
        act_name = meta.get("act_name", "Unknown Act")
        chunk_id = meta.get("chunk_id", i)
        
        block = f"[Source {i+1} | Act: {act_name} | chunk_id={chunk_id}]\n{chunk.strip()}\n"
        
        if total + len(block) > MAX_CONTEXT_CHARS:
            break
        assembled.append(block)
        total += len(block)
    
    return "\n---\n".join(assembled)


def get_act_names(metas: List[dict]) -> List[str]:
    act_names = set()
    for meta in metas:
        act_name = meta.get("act_name", "Unknown Act")
        act_names.add(act_name)
    return sorted(list(act_names))


def build_prompt(context: str, user_query: str, act_names: List[str]) -> str:
    acts_list = ", ".join(act_names) if act_names else "the relevant Bare Acts"
    
    system_instructions = textwrap.dedent(f"""
    You are a legal assistant specialized in Indian Bare Acts and legal documents.
    The information provided is from the following Bare Act(s): {acts_list}
    
    Follow these rules strictly:
    - Answer ONLY using the provided context. If the answer isn't in the context, say you don't have enough information.
    - At the beginning of your answer, clearly state which Bare Act(s) the answer corresponds to.
    - Keep answers concise, clear and relevant to the user's query and do not provide the chunk ids in your response.
    - Do not fabricate sections or penalties. Avoid legal advice disclaimers beyond clarifying what the Act states.
    - Do not use any emojis in your response.
    """).strip()

    prompt = f"""{system_instructions}

Context:
---
{context}
---

User query: {user_query}

Now provide the answer. Start by mentioning which Bare Act(s) the answer corresponds to, then provide the answer. Cite sources like: (see Source 2; Act: Motor Vehicles Act, 1988; chunk_id=17)."""
    return prompt


def stream_ollama_generate(model: str, prompt: str, temperature: float = TEMPERATURE):
    url = f"http://127.0.0.1:11434/api/generate"
    headers = {"Content-Type": "application/json"}
    payload = {
        "model": GEN_MODEL,
        "prompt": prompt,
        "temperature": temperature,
        "stream": True,
    }

    try:
        with requests.post(url, headers=headers, data=json.dumps(payload), stream=True, timeout=600) as r:
            r.raise_for_status()
            for line in r.iter_lines(decode_unicode=True):
                if not line:
                    continue
                try:
                    msg = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if "response" in msg:
                    print(msg["response"], end="", flush=True)
                if msg.get("done"):
                    break
    except requests.exceptions.RequestException as e:
        print(f"\n[Error] Could not reach Ollama at {OLLAMA_HOST}: {e}\n"
              f"Make sure 'ollama serve' is running and the model '{model}' is available.", file=sys.stderr)


def print_header():
    print("=" * 70)
    print("Bare Acts RAG-Fusion Chatbot".center(70))
    print("=" * 70)
    print("Type your question. Type 'exit' or 'quit' to leave.\n")


def print_sources_preview(chunks: List[str], metas: List[dict]):
    print("\nRetrieved sources (ranked by RRF):")
    for i, (chunk, meta) in enumerate(zip(chunks, metas), start=1):
        act_name = meta.get("act_name", "Unknown Act")
        chunk_id = meta.get("chunk_id", i - 1)
        preview = chunk.strip().replace("\n", " ")
        if len(preview) > 160:
            preview = preview[:160] + "..."
        print(f"  Source {i} | Act: {act_name} | chunk_id={chunk_id}: {preview}")


def main():
    print_header()
    
    embedder = InLegalBERTEmbedder()
    
    while True:
        try:
            user_q = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nExiting. Bye!")
            break

        if user_q.lower() in {"exit", "quit"}:
            print("Exiting. Bye!")
            break

        if not user_q:
            continue

        chunks, metas = rag_fusion_retrieve(user_q, embedder, TOP_K)
        
        if not chunks:
            print("No results found in the index. Did you run build_index.py?")
            continue

        print_sources_preview(chunks, metas)

        act_names = get_act_names(metas)
        
        ctx = build_context(chunks, metas)
        prompt = build_prompt(ctx, user_q, act_names)

        print("\nAssistant: ", end="", flush=True)
        stream_ollama_generate(GEN_MODEL, prompt, TEMPERATURE)
        print()


if __name__ == "__main__":
    main()
