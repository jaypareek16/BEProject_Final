"""Unit tests for Vakalatnama NER pattern enhancement (no Ollama required)."""

from extraction_service import (
    REQUIRED_FIELDS,
    _enhance_extraction_with_patterns,
    _normalize_extraction_response,
)


def _base_response():
    return _normalize_extraction_response(
        {
            "extracted_data": {field: "" for field in REQUIRED_FIELDS},
            "missing_fields": list(REQUIRED_FIELDS),
            "confidence_scores": [],
            "clarifying_questions": [],
            "message": "test",
        }
    )


def test_tc_v12_extracts_case_number_from_text():
    """TC-V12: Pattern enhancement extracts case number."""
    text = "My case number is 456 of 2024 in Delhi District Court."
    result = _enhance_extraction_with_patterns(_base_response(), text)
    assert result["extracted_data"]["case_number"] == "456"


def test_tc_v13_extracts_case_year_from_text():
    """TC-V13: Pattern enhancement extracts case year."""
    text = "The matter was filed in case 456/2024."
    result = _enhance_extraction_with_patterns(_base_response(), text)
    assert result["extracted_data"]["case_year"] == "2024"


def test_tc_v14_extracts_client_age_from_text():
    """TC-V14: Pattern enhancement extracts client age."""
    text = "I am 45 years old and need legal help."
    result = _enhance_extraction_with_patterns(_base_response(), text)
    assert result["extracted_data"]["client_age"] == "45"


def test_tc_v15_normalizes_case_type_enum():
    """TC-V15: Normalize keeps valid case_type values only."""
    parsed = _normalize_extraction_response(
        {
            "extracted_data": {"case_type": "civil"},
            "missing_fields": [],
            "confidence_scores": [],
            "clarifying_questions": [],
            "message": "ok",
        }
    )
    assert parsed["extracted_data"]["case_type"] == "civil"

    invalid = _normalize_extraction_response(
        {
            "extracted_data": {"case_type": "family"},
            "missing_fields": [],
            "confidence_scores": [],
            "clarifying_questions": [],
            "message": "ok",
        }
    )
    assert invalid["extracted_data"]["case_type"] is None


def test_tc_v16_generates_clarifying_questions_for_missing_fields():
    """TC-V16: Missing required fields produce clarifying questions."""
    parsed = _normalize_extraction_response(
        {
            "extracted_data": {},
            "missing_fields": [],
            "confidence_scores": [],
            "clarifying_questions": [],
            "message": "ok",
        }
    )
    assert parsed["missing_fields"]
    assert parsed["clarifying_questions"]
