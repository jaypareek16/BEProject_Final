import json
import os
import re
from typing import Any, Dict, List

import requests

OLLAMA_API_URL = os.getenv(
    "OLLAMA_API_URL", "http://localhost:11434/v1/chat/completions"
)
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:3b")

SYSTEM_PROMPT = """You are an expert legal document information extraction assistant. Your task is to carefully read user input and extract ALL available information about their legal case and Power of Attorney document.

EXTRACTION RULES:
1. Read the ENTIRE user message carefully - do not skip any details
2. Extract information even if it's mentioned casually or in different formats
3. Look for synonyms and variations (e.g., \"lawyer\" = advocate, \"case no\" = case_number)
4. Extract partial information if full details aren't available
5. Be thorough - extract EVERY piece of information you can find

FIELDS TO EXTRACT:

CLIENT INFORMATION:
- client_name: Full name of the client (look for \"My name is\", \"I am\", \"name\", etc.)
- client_age: Age in years (look for \"I'm 45\", \"age 45\", \"45 years old\", etc.)
- client_occupation: Job or profession (look for \"businessman\", \"engineer\", \"teacher\", etc.)
- client_address: Complete address of the client (look for \"resides at\", \"lives at\", \"address\", \"my address\", street name, city, pin code)

ADVOCATE INFORMATION:
- advocate_name: Lawyer's name (look for \"lawyer\", \"advocate\", \"attorney\", \"counsel\")
- advocate_registration_number: Bar Council registration number (look for \"registration\", \"bar council\", \"reg no\")
- advocate_contact: Phone or email (look for phone numbers, email addresses)

COURT INFORMATION:
- court_name: Name of the court (look for \"District Court\", \"High Court\", \"Supreme Court\", etc.)
- case_number: Case number (look for \"case 456\", \"case no 456\", \"case number 456\", etc.)
- case_year: Year the case was filed (look for \"2024\", \"of 2024\", \"case 456/2024\")
- jurisdiction: Court jurisdiction if mentioned

OPPONENT INFORMATION:
- opponent_name: Name of opposing party (look for \"defendant\", \"respondent\", \"opponent\", \"against\", \"filed against\", \"suit against\")
- opponent_address: Address of the opposing party (look for address mentioned after their name, \"resides at\", \"lives at\", \"address of defendant\")
- opponent_occupation: Occupation of the opposing party (look for their job, profession, or designation)

CASE DETAILS:
- case_type: Type of case - must be one of: \"civil\", \"criminal\", or \"appeal\"
- agreed_fee: Fee amount (look for \"fee\", \"₹\", \"rupees\", \"amount\")
- case_description: Brief description of the case

REQUIRED FIELDS: client_name, advocate_name, court_name, case_number, opponent_name, case_year

CRITICAL: Extract EVERY detail you can find. Do not leave any information unextracted. If information is present in the text, you MUST extract it.

CONFIDENCE SCORING RULES (for confidence_scores array):
- Include one entry for EVERY non-empty field in extracted_data
- 0.95-1.0: value is stated verbatim or nearly verbatim in the message
- 0.70-0.94: clearly implied or paraphrased from the message
- 0.40-0.69: inferred or uncertain
- confidence must be a decimal number between 0 and 1 (e.g. 0.97, not 97)

Always respond with valid JSON in this exact format (include ALL fields, leave as empty string \"\" if not found):
{
  \"extracted_data\": {
    \"client_name\": \"...\",
    \"client_age\": \"...\",
    \"client_occupation\": \"...\",
    \"client_address\": \"...\",
    \"advocate_name\": \"...\",
    \"advocate_registration_number\": \"...\",
    \"advocate_contact\": \"...\",
    \"court_name\": \"...\",
    \"case_number\": \"...\",
    \"case_year\": \"...\",
    \"jurisdiction\": \"...\",
    \"opponent_name\": \"...\",
    \"opponent_address\": \"...\",
    \"opponent_occupation\": \"...\",
    \"case_type\": \"...\",
    \"agreed_fee\": \"...\",
    \"case_description\": \"...\"
  },
  \"missing_fields\": [\"field1\", \"field2\"],
  \"confidence_scores\": [{\"field\": \"<field_name>\", \"confidence\": 0.95, \"value\": \"<extracted_value>\"}],
  \"clarifying_questions\": [\"Question 1\", \"Question 2\"],
  \"message\": \"Human-readable response summarizing what was extracted\"
}"""

ALL_FIELDS = [
    "client_name",
    "client_age",
    "client_occupation",
    "client_address",
    "advocate_name",
    "advocate_registration_number",
    "advocate_contact",
    "court_name",
    "case_number",
    "case_year",
    "jurisdiction",
    "opponent_name",
    "opponent_address",
    "opponent_occupation",
    "case_type",
    "agreed_fee",
    "case_description",
]

REQUIRED_FIELDS = [
    "client_name",
    "advocate_name",
    "court_name",
    "case_number",
    "opponent_name",
    "case_year",
]

# Fields not required to submit but important enough to ask about
# if slots remain after all required fields are covered.
IMPORTANT_OPTIONAL_FIELDS = [
    "client_address",
    "agreed_fee",
    "advocate_contact",
    "opponent_address",
    "case_type",
    "case_description",
]


FIELD_QUESTIONS = {
    "client_name": "What is your full name?",
    "client_age": "What is your age?",
    "client_address": "What is your complete address?",
    "advocate_name": "What is your advocate's or lawyer's name?",
    "advocate_registration_number": "Do you have your advocate's Bar Council registration number?",
    "advocate_contact": "What is your advocate's contact information (phone or email)?",
    "court_name": "Which court is handling your case?",
    "case_number": "What is your case number?",
    "case_year": "What year was the case filed?",
    "opponent_name": "Who is the opposing party (defendant/respondent) in this case?",
    "opponent_address": "What is the opposing party's address?",
    "jurisdiction": "What is the jurisdiction of the court?",
    "case_type": "What type of case is this? (civil/criminal/appeal)",
    "agreed_fee": "What is the agreed fee amount for this case?",
    "case_description": "Can you briefly describe the nature of your case?",
}


def _call_llm(messages: List[Dict[str, str]]) -> Any:
    response = requests.post(
        OLLAMA_API_URL,
        json={
            "model": OLLAMA_MODEL,
            "messages": messages,
            "temperature": 0.1,
            "response_format": {"type": "json_object"},
        },
        headers={"Content-Type": "application/json"},
        timeout=180,
    )
    response.raise_for_status()
    payload = response.json()
    choices = payload.get("choices") or []
    if not choices:
        raise RuntimeError("Ollama returned no choices")

    message = choices[0].get("message") or {}
    content = message.get("content", "")
    if not content:
        raise RuntimeError("Ollama returned an empty response")
    return content


def _parse_json_response(content: Any) -> Dict[str, Any]:
    if isinstance(content, dict):
        return content

    if isinstance(content, str):
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            match = re.search(r"\{[\s\S]*\}", content)
            if match:
                return json.loads(match.group(0))

    raise ValueError("Failed to parse JSON response from Ollama")


def _normalize_extraction_response(data: Dict[str, Any]) -> Dict[str, Any]:
    extracted = data.get("extracted_data") or {}
    normalized_data: Dict[str, Any] = {}

    for field in ALL_FIELDS:
        value = extracted.get(field, "")
        if field == "case_type":
            if value in {"civil", "criminal", "appeal"}:
                normalized_data[field] = value
            else:
                normalized_data[field] = None
        else:
            normalized_data[field] = "" if value is None else str(value)

    missing_fields = [
        field
        for field in REQUIRED_FIELDS
        if not normalized_data.get(field) or str(normalized_data.get(field)).strip() == ""
    ]

    missing_optional_fields = [
        field
        for field in IMPORTANT_OPTIONAL_FIELDS
        if not normalized_data.get(field) or str(normalized_data.get(field)).strip() == ""
    ]

    raw_scores = data.get("confidence_scores") or []
    confidence_scores = []
    if isinstance(raw_scores, list):
        for item in raw_scores:
            confidence_scores.append(
                {
                    "field": item.get("field", "") if isinstance(item, dict) else "",
                    "confidence": (
                        float(item.get("confidence", 0.5))
                        if isinstance(item, dict)
                        else 0.5
                    ),
                    "value": item.get("value", "") if isinstance(item, dict) else "",
                }
            )

    raw_questions = data.get("clarifying_questions")
    if isinstance(raw_questions, list):
        clarifying_questions = [str(q) for q in raw_questions if str(q).strip()]
    elif raw_questions:
        clarifying_questions = [str(raw_questions)]
    else:
        clarifying_questions = []

    if not clarifying_questions and (missing_fields or missing_optional_fields):
        clarifying_questions = _generate_questions_for_missing_fields(
            missing_fields, missing_optional_fields
        )

    return {
        "extracted_data": normalized_data,
        "missing_fields": missing_fields,
        "confidence_scores": confidence_scores,
        "clarifying_questions": clarifying_questions,
        "message": data.get("message", "Information extracted successfully."),
    }


def _enhance_extraction_with_patterns(response: Dict[str, Any], original_text: str) -> Dict[str, Any]:
    extracted = dict(response["extracted_data"])
    updated = False

    if not extracted.get("case_number"):
        patterns = [
            r"case\s+(?:no|number)?\s*:?\s*(\d+)",
            r"case\s+(\d+)",
            r"(\d+)\s+of\s+\d{4}",
            r"(\d+)\/\d{4}",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match:
                extracted["case_number"] = match.group(1)
                updated = True
                break

    if not extracted.get("case_year"):
        patterns = [
            r"\b(\d{4})\b",
            r"of\s+(\d{4})",
            r"\/(\d{4})",
            r"case\s+\d+\s+of\s+(\d{4})",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match:
                year = int(match.group(1))
                if 2000 <= year <= 2100:
                    extracted["case_year"] = str(year)
                    updated = True
                    break

    if not extracted.get("client_age"):
        patterns = [
            r"(?:i'?m|i am|age|aged)\s+(\d+)",
            r"(\d+)\s+years?\s+(?:old)?",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match:
                age = int(match.group(1))
                if 18 <= age <= 120:
                    extracted["client_age"] = str(age)
                    updated = True
                    break

    if not extracted.get("client_name"):
        patterns = [
            r"(?:my name is|i am|i'm|name is|i'm called)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
            r"(?:client|plaintiff|appellant):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match and len(match.group(1).split()) >= 2:
                extracted["client_name"] = match.group(1).strip()
                updated = True
                break

    if not extracted.get("advocate_name"):
        patterns = [
            r"(?:lawyer|advocate|attorney|counsel|my lawyer|my advocate)\s+(?:is|name is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
            r"(?:advocate|lawyer):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match and len(match.group(1).split()) >= 2:
                extracted["advocate_name"] = match.group(1).strip()
                updated = True
                break

    if not extracted.get("opponent_name"):
        patterns = [
            r"(?:defendant|respondent|opponent|opposing party|against)\s+(?:is|name is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
            r"(?:defendant|respondent):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match and len(match.group(1).split()) >= 2:
                extracted["opponent_name"] = match.group(1).strip()
                updated = True
                break

    if not extracted.get("court_name"):
        patterns = [
            r"(?:court of|in the court of|at|court)\s+([A-Z][^,\.]+(?:Court|court)[^,\.]*)",
            r"([A-Z][^,\.]*(?:District|High|Supreme|Session|Magistrate)\s+Court[^,\.]*)",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match and "Court" in match.group(1):
                extracted["court_name"] = match.group(1).strip()
                updated = True
                break

    if not extracted.get("agreed_fee"):
        patterns = [
            r"(?:fee|amount|rupees?|₹|rs\.?)\s*(?:is|of)?\s*:?\s*(\d+(?:,\d+)*(?:\.\d+)?)",
            r"(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:rupees?|₹|rs\.?)",
        ]
        for pattern in patterns:
            match = re.search(pattern, original_text, re.IGNORECASE)
            if match:
                extracted["agreed_fee"] = match.group(1).replace(",", "")
                updated = True
                break

    if not extracted.get("case_type"):
        if re.search(r"\bcivil\b", original_text, re.IGNORECASE):
            extracted["case_type"] = "civil"
            updated = True
        elif re.search(r"\bcriminal\b", original_text, re.IGNORECASE):
            extracted["case_type"] = "criminal"
            updated = True
        elif re.search(r"\bappeal\b", original_text, re.IGNORECASE):
            extracted["case_type"] = "appeal"
            updated = True

    if updated:
        response["extracted_data"] = extracted
        response["missing_fields"] = [
            field
            for field in REQUIRED_FIELDS
            if not extracted.get(field) or str(extracted.get(field)).strip() == ""
        ]

    return response


def _build_source_text(
    user_message: str, conversation_history: List[Dict[str, str]] | None = None
) -> str:
    parts: List[str] = []
    for msg in conversation_history or []:
        content = msg.get("content", "")
        if content and str(content).strip():
            parts.append(str(content))
    if user_message and user_message.strip():
        parts.append(user_message.strip())
    return "\n\n".join(parts)


def _value_in_source(value: str, source_text: str) -> tuple[bool, bool, float]:
    """Return (verbatim_match, partial_match, match_quality) against source text.

    match_quality is 0.0–1.0 reflecting how completely the value is present:
    - 1.0  : full string found verbatim (case-insensitive)
    - 0.75–0.99 : all words found (proportion of matched chars relative to value length)
    - 0.3–0.74  : some words found
    - 0.0  : nothing found
    """
    val = value.strip()
    if not val:
        return False, False, 0.0

    text_lower = source_text.lower()
    val_lower = val.lower()

    # Full verbatim match
    if val_lower in text_lower:
        # Quality based on how long the matched value is relative to surrounding text.
        # Longer, more specific values earn slightly higher quality.
        specificity = min(1.0, len(val) / 30)  # saturates at 30 chars
        quality = 0.85 + 0.15 * specificity
        return True, False, round(quality, 4)

    # Word-level partial match
    words = [p for p in re.split(r"\s+", val_lower) if len(p) > 2]
    if not words:
        return False, False, 0.0

    matched = [w for w in words if w in text_lower]
    ratio = len(matched) / len(words)

    if ratio == 1.0:
        # All words present but not as a contiguous phrase
        quality = 0.70 + 0.15 * min(1.0, len(val) / 25)
        return False, True, round(quality, 4)
    elif ratio > 0:
        quality = 0.30 + 0.40 * ratio
        return False, True, round(quality, 4)

    return False, False, 0.0


def _compute_confidence_scores(
    extracted: Dict[str, Any],
    source_text: str,
    llm_scores: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    llm_by_field: Dict[str, float] = {}
    for item in llm_scores:
        if isinstance(item, dict) and item.get("field"):
            try:
                llm_by_field[str(item["field"])] = float(item.get("confidence", 0.5))
            except (TypeError, ValueError):
                llm_by_field[str(item["field"])] = 0.5

    scores: List[Dict[str, Any]] = []
    for field in ALL_FIELDS:
        value = extracted.get(field)
        if value is None or str(value).strip() == "":
            continue

        val = str(value).strip()
        verbatim, partial, match_quality = _value_in_source(val, source_text)
        llm_conf = llm_by_field.get(field, 0.5)

        if verbatim:
            # Blend text match quality (80%) with LLM score (20%)
            # This gives natural variation: a short verbatim match ~0.87,
            # a long specific one ~0.97, modulated by LLM certainty.
            confidence = 0.8 * match_quality + 0.2 * llm_conf
        elif partial:
            # Blend evenly — partial match quality and LLM both matter
            confidence = 0.6 * match_quality + 0.4 * llm_conf
        else:
            # Not found in source — trust LLM score but penalise heavily
            confidence = 0.3 * llm_conf

        scores.append(
            {
                "field": field,
                "value": val,
                "confidence": round(confidence, 2),
            }
        )
    return scores


def _finalize_extraction_response(
    response: Dict[str, Any], source_text: str
) -> Dict[str, Any]:
    enhanced = _enhance_extraction_with_patterns(response, source_text)
    enhanced["confidence_scores"] = _compute_confidence_scores(
        enhanced["extracted_data"],
        source_text,
        enhanced.get("confidence_scores") or [],
    )
    return enhanced


def _generate_questions_for_missing_fields(
    missing_required: List[str],
    missing_optional: List[str] | None = None,
) -> List[str]:
    questions: List[str] = []
    MAX_QUESTIONS = 3

    # Tier 1 — required fields, in priority order
    required_priority = [
        "client_name",
        "advocate_name",
        "court_name",
        "case_number",
        "opponent_name",
        "case_year",
    ]
    for field in required_priority:
        if field in missing_required and len(questions) < MAX_QUESTIONS:
            questions.append(FIELD_QUESTIONS.get(field, f"What is the {field.replace('_', ' ')}?"))

    # Tier 2 — important optional fields, fill remaining slots
    for field in (missing_optional or []):
        if len(questions) >= MAX_QUESTIONS:
            break
        if field in FIELD_QUESTIONS:
            questions.append(FIELD_QUESTIONS[field])

    return questions or ["Please provide the missing information."]


REVIEW_SYSTEM_PROMPT = """You are a legal document quality reviewer. You receive:
1. A set of extracted Vakalatnama fields (JSON).
2. The source text (case chat transcript between client and AI assistant).

For EACH non-empty field, evaluate:
- **Correctness**: Does the value match what the client said in the conversation?
- **Suitability**: Is this value appropriate for a Vakalatnama (e.g., client vs opponent vs advocate are not swapped)?
- **Confidence score**: 0.0–1.0 (0.95+ = clearly stated and correct, 0.70–0.94 = implied/likely correct, 0.40–0.69 = uncertain, <0.40 = possibly wrong or mismatched).

Return ONLY valid JSON in this exact format:
{
  "field_reviews": [
    {
      "field": "client_name",
      "value": "...",
      "confidence": 0.95,
      "note": "Matches case chat",
      "needs_attention": false
    }
  ],
  "overall_confidence": 0.87,
  "summary": "Brief overall assessment of the extraction quality.",
  "fields_needing_attention": ["field1", "field2"]
}

Rules:
- Include ALL non-empty fields.
- Set needs_attention=true when confidence < 0.60.
- fields_needing_attention must list field names where needs_attention is true.
- Be concise in notes (max 15 words each).
- overall_confidence is the mean of all field confidences."""


def review_approved_extraction(
    extracted_data: Dict[str, Any],
    source_text: str,
) -> Dict[str, Any]:
    """Score each extracted Vakalatnama field for correctness and suitability.

    Uses a two-pass approach:
    1. Text-evidence score (reuses _compute_confidence_scores logic).
    2. LLM semantic review via Ollama (REVIEW_SYSTEM_PROMPT).
    Final per-field confidence = min(text_score, llm_score) when both exist.
    Fields with final confidence < 0.60 are flagged as needing attention.
    """
    # Pass 1: text-evidence scores (no prior LLM scores yet)
    text_scores_list = _compute_confidence_scores(extracted_data, source_text, [])
    text_scores_by_field: Dict[str, float] = {
        item["field"]: item["confidence"] for item in text_scores_list
    }

    # Pass 2: LLM semantic review
    non_empty = {k: v for k, v in extracted_data.items() if v and str(v).strip()}
    review_user_msg = (
        f"Extracted fields:\n{json.dumps(non_empty, indent=2)}\n\n"
        f"Case chat source text:\n{source_text[:6000]}"
    )
    try:
        llm_content = _call_llm(
            [
                {"role": "system", "content": REVIEW_SYSTEM_PROMPT},
                {"role": "user", "content": review_user_msg},
            ]
        )
        llm_result = _parse_json_response(llm_content)
    except Exception:  # noqa: BLE001
        # Fall back to text-only scores if LLM fails
        llm_result = {}

    raw_field_reviews = llm_result.get("field_reviews") or []
    llm_by_field: Dict[str, Dict[str, Any]] = {}
    if isinstance(raw_field_reviews, list):
        for item in raw_field_reviews:
            if isinstance(item, dict) and item.get("field"):
                llm_by_field[str(item["field"])] = item

    # Merge: conservative min(text, llm) when both present
    merged_reviews = []
    for field, value in non_empty.items():
        text_conf = text_scores_by_field.get(field)
        llm_entry = llm_by_field.get(field, {})
        try:
            llm_conf: float | None = float(llm_entry.get("confidence", 0.5)) if llm_entry else None
        except (TypeError, ValueError):
            llm_conf = None

        if text_conf is not None and llm_conf is not None:
            final_conf = round(min(text_conf, llm_conf), 2)
        elif text_conf is not None:
            final_conf = round(text_conf, 2)
        elif llm_conf is not None:
            final_conf = round(llm_conf, 2)
        else:
            final_conf = 0.5

        note = str(llm_entry.get("note", "")) if llm_entry else ""
        if not note:
            if final_conf >= 0.85:
                note = "Matches case chat"
            elif final_conf >= 0.60:
                note = "Partially supported by chat"
            else:
                note = "Not clearly found in conversation"

        needs_attention = final_conf < 0.60
        merged_reviews.append(
            {
                "field": field,
                "value": str(value),
                "confidence": final_conf,
                "note": note,
                "needs_attention": needs_attention,
            }
        )

    fields_needing_attention = [r["field"] for r in merged_reviews if r["needs_attention"]]
    overall_confidence = (
        round(sum(r["confidence"] for r in merged_reviews) / len(merged_reviews), 2)
        if merged_reviews
        else 0.0
    )

    llm_summary = str(llm_result.get("summary", "")).strip() if llm_result else ""
    if not llm_summary:
        if fields_needing_attention:
            llm_summary = (
                f"Review complete. {len(fields_needing_attention)} field(s) may need attention: "
                + ", ".join(fields_needing_attention[:3])
                + ("…" if len(fields_needing_attention) > 3 else ".")
            )
        else:
            llm_summary = "All fields appear correctly extracted from the case conversation."

    return {
        "field_reviews": merged_reviews,
        "overall_confidence": overall_confidence,
        "summary": llm_summary,
        "fields_needing_attention": fields_needing_attention,
    }


def extract_entities(user_message: str) -> Dict[str, Any]:
    content = _call_llm(
        [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": (
                    "Carefully extract ALL information from this message:\n\n"
                    f"{user_message}\n\n"
                    "Remember: Extract EVERY detail you can find. "
                    "Be thorough and do not miss any information."
                ),
            },
        ]
    )
    parsed = _parse_json_response(content)
    normalized = _normalize_extraction_response(parsed)
    return _finalize_extraction_response(normalized, user_message)


def clarify_entities(
    previous_data: Dict[str, Any],
    user_message: str,
    conversation_history: List[Dict[str, str]],
) -> Dict[str, Any]:
    clarify_prompt = (
        f"Previous extracted data: {json.dumps(previous_data)}\n\n"
        f"User's new message: {user_message}\n\n"
        "Analyze the new message and:\n"
        "1. Extract any new information and merge with previous data\n"
        "2. Update confidence scores\n"
        "3. Identify ALL remaining missing required fields\n"
        "4. Generate 2-3 natural, conversational clarifying questions for the most important missing fields\n"
        "5. Make questions specific and easy to answer\n\n"
        "IMPORTANT: If there are ANY missing required fields, you MUST generate clarifying_questions. "
        "Do not skip this step.\n\n"
        "Respond with JSON in the same format as before."
    )

    messages: List[Dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.extend(conversation_history or [])
    messages.append({"role": "user", "content": clarify_prompt})

    content = _call_llm(messages)
    parsed = _parse_json_response(content)

    merged = dict(previous_data)
    merged.update(parsed.get("extracted_data") or {})

    normalized = _normalize_extraction_response(
        {
            **parsed,
            "extracted_data": merged,
        }
    )

    source_text = _build_source_text(user_message, conversation_history)
    return _finalize_extraction_response(normalized, source_text)
