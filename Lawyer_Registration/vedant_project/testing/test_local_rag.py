"""Tests for Local-RAG Flask API and utilities."""

from pathlib import Path

import pytest

VEDANT_ROOT = Path(__file__).resolve().parents[1]
LOCAL_RAG = VEDANT_ROOT / "Local-RAG"


def test_tc_r06_bare_acts_folder_exists():
    """TC-R06: Bare Acts source PDF folder exists."""
    bare_acts = LOCAL_RAG / "Bare Acts"
    assert bare_acts.is_dir()
    pdfs = list(bare_acts.glob("*.pdf"))
    assert len(pdfs) >= 1


def test_tc_r07_index_directory_exists():
    """TC-R07: bare_acts_index directory exists (run build_index.py if empty)."""
    index_dir = LOCAL_RAG / "bare_acts_index"
    assert index_dir.exists()


def test_tc_r05_source_citation_extraction():
    """TC-R05: Source citations are parsed from model output."""
    from api_server import extract_sources_from_response

    text = (
        "Penalty is defined under Motor Vehicles Act (see Source 1; Act: Motor Vehicles Act, 1988; chunk_id=12)."
    )
    sources = extract_sources_from_response(text)
    assert len(sources) == 1
    assert sources[0]["act_name"] == "Motor Vehicles Act, 1988"
    assert sources[0]["source_number"] == "1"


@pytest.fixture
def rag_client():
    import sys

    if str(LOCAL_RAG) not in sys.path:
        sys.path.insert(0, str(LOCAL_RAG))
    from api_server import app

    return app.test_client()


def test_tc_r01_health_endpoint(rag_client):
    """TC-R01: GET /api/health returns ok."""
    response = rag_client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


def test_tc_r02_chat_rejects_empty_message(rag_client):
    """TC-R02: POST /api/chat with empty message returns 400."""
    response = rag_client.post("/api/chat", json={"message": "  "})
    assert response.status_code == 400
    assert "error" in response.get_json()


@pytest.mark.integration
def test_tc_r03_chat_streams_for_valid_query(rag_client):
    """TC-R03: POST /api/chat returns SSE for valid legal query (needs index + Ollama)."""
    response = rag_client.post(
        "/api/chat",
        json={"message": "What is the penalty for driving without a licence under Motor Vehicles Act?"},
    )
    assert response.status_code == 200
    assert response.mimetype == "text/event-stream"
    body = response.get_data(as_text=True)
    assert "data:" in body


@pytest.mark.integration
def test_tc_r04_rag_retrieval_returns_chunks():
    """TC-R04: RAG retrieval returns chunks for indexed Bare Acts (needs index)."""
    from bare_acts_chatbot import rag_fusion_retrieve
    from embedder import BareActsEmbedder

    embedder = BareActsEmbedder()
    chunks, metas, avg_similarity = rag_fusion_retrieve(
        "Right to Information Act disclosure rules",
        embedder,
        top_k=3,
        silent=True,
    )
    assert chunks, (
        "No chunks retrieved. Rebuild the index with the current embedder: "
        "cd Local-RAG && python build_index.py"
    )
    assert metas
    assert metas[0].get("act_name")
    assert avg_similarity >= 0.0
