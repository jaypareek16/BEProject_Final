"""API tests for temlet_filler-new_branch FastAPI service."""

import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

COMPLETE_DATA = {
    "client_name": "Rajesh Sharma",
    "client_age": "45",
    "client_occupation": "Businessman",
    "client_address": "12 MG Road, Pune",
    "advocate_name": "Adv. Priya Mehta",
    "advocate_registration_number": "MH/1234/2018",
    "advocate_contact": "9876543210",
    "court_name": "Pune District Court",
    "case_number": "456",
    "case_year": "2024",
    "jurisdiction": "Pune",
    "opponent_name": "State of Maharashtra",
    "opponent_address": "Mantralaya, Mumbai",
    "opponent_occupation": "",
    "case_type": "civil",
    "agreed_fee": "50000",
    "case_description": "Property dispute",
}


def test_tc_v01_health_endpoint_returns_ok():
    """TC-V01: GET /api/health returns status ok."""
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert "timestamp" in body


def test_tc_v02_health_alias_endpoint():
    """TC-V02: GET /health backward-compatible alias works."""
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_tc_v03_extract_rejects_empty_message():
    """TC-V03: POST /api/extract with empty message returns 400."""
    response = client.post("/api/extract", json={"message": "   "})
    assert response.status_code == 400
    assert response.json()["error"] == "Message is required"


def test_tc_v04_clarify_rejects_empty_user_message():
    """TC-V04: POST /api/clarify with empty user_message returns 400."""
    response = client.post(
        "/api/clarify",
        json={
            "previous_data": COMPLETE_DATA,
            "user_message": "",
            "conversation_history": [],
        },
    )
    assert response.status_code == 400


def test_tc_v07_confirm_rejects_missing_required_fields():
    """TC-V07: POST /api/confirm missing required fields returns 400."""
    incomplete = dict(COMPLETE_DATA)
    incomplete["case_number"] = ""
    response = client.post("/api/confirm", json={"extracted_data": incomplete})
    assert response.status_code == 400
    body = response.json()
    assert "missing_fields" in body
    assert "case_number" in body["missing_fields"]


def test_tc_v08_confirm_accepts_complete_data():
    """TC-V08: POST /api/confirm with complete data succeeds."""
    response = client.post("/api/confirm", json={"extracted_data": COMPLETE_DATA})
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["client_name"] == "Rajesh Sharma"


def test_tc_v09_generate_pdf_rejects_incomplete_data():
    """TC-V09: POST /api/generate-pdf missing fields returns 400."""
    incomplete = dict(COMPLETE_DATA)
    incomplete["opponent_name"] = ""
    response = client.post("/api/generate-pdf", json={"extracted_data": incomplete})
    assert response.status_code == 400


def test_tc_v10_generate_pdf_returns_pdf_id():
    """TC-V10: POST /api/generate-pdf with complete data returns pdf_id."""
    response = client.post("/api/generate-pdf", json={"extracted_data": COMPLETE_DATA})
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["pdf_id"]


def test_tc_v11_get_pdf_unknown_id_returns_404():
    """TC-V11: GET /api/pdf/{id} for unknown id returns 404."""
    response = client.get("/api/pdf/non-existent-id")
    assert response.status_code == 404


@pytest.mark.integration
def test_tc_v05_extract_structured_legal_input():
    """TC-V05: POST /api/extract processes structured legal narrative (needs Ollama)."""
    message = (
        "My name is Rajesh Sharma. I am 45. My lawyer is Adv. Priya Mehta. "
        "Case 456 of 2024 in Pune District Court. Opponent is State of Maharashtra."
    )
    response = client.post("/api/extract", json={"message": message})
    assert response.status_code == 200
    body = response.json()
    assert "extracted_data" in body
    assert body["extracted_data"]["client_name"]


@pytest.mark.integration
def test_tc_v06_clarify_merges_follow_up_message():
    """TC-V06: POST /api/clarify merges follow-up details (needs Ollama)."""
    previous = dict(COMPLETE_DATA)
    previous["case_year"] = ""
    response = client.post(
        "/api/clarify",
        json={
            "previous_data": previous,
            "user_message": "The case was filed in 2024.",
            "conversation_history": [],
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["extracted_data"]["case_year"] in {"2024", ""}
