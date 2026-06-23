import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)

# Load env from common locations to make migration from the Node backend seamless.
load_dotenv(os.path.join(ROOT_DIR, ".env"))
load_dotenv(os.path.join(BASE_DIR, ".env"))

from extraction_service import clarify_entities, extract_entities, review_approved_extraction
from pdf_service import generate_vakalatnama_pdf


class ExtractedData(BaseModel):
    client_name: Optional[str] = ""
    client_age: Optional[str] = ""
    client_occupation: Optional[str] = ""
    client_address: Optional[str] = ""
    advocate_name: Optional[str] = ""
    advocate_registration_number: Optional[str] = ""
    advocate_contact: Optional[str] = ""
    court_name: Optional[str] = ""
    case_number: Optional[str] = ""
    case_year: Optional[str] = ""
    jurisdiction: Optional[str] = ""
    opponent_name: Optional[str] = ""
    opponent_address: Optional[str] = ""
    opponent_occupation: Optional[str] = ""
    case_type: Optional[Literal["civil", "criminal", "appeal"]] = None
    agreed_fee: Optional[str] = ""
    case_description: Optional[str] = ""


class ConversationMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ExtractRequest(BaseModel):
    message: str


class ClarifyRequest(BaseModel):
    previous_data: ExtractedData
    user_message: str
    conversation_history: Optional[List[ConversationMessage]] = None


class ConfirmRequest(BaseModel):
    extracted_data: ExtractedData


class GeneratePdfRequest(BaseModel):
    extracted_data: ExtractedData


class RenderRequest(BaseModel):
    form_key: str
    data: Dict[str, Any]


class ReviewRequest(BaseModel):
    extracted_data: ExtractedData
    source_text: str  # case chat transcript


app = FastAPI(title="Vakalatnama FastAPI Backend", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory PDF storage, matching previous backend behavior.
pdf_storage: Dict[str, bytes] = {}

REQUIRED_FIELDS = [
    "client_name",
    "advocate_name",
    "court_name",
    "case_number",
    "opponent_name",
    "case_year",
]


def _missing_required_fields(data: ExtractedData) -> List[str]:
    missing: List[str] = []
    payload = data.model_dump()
    for field in REQUIRED_FIELDS:
        value = payload.get(field)
        if value is None or str(value).strip() == "":
            missing.append(field)
    return missing


def _error_response(status: int, error: str, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status,
        content={
            "error": error,
            "message": message,
        },
    )


@app.post("/api/extract")
def api_extract(req: ExtractRequest):
    if not req.message or not req.message.strip():
        return _error_response(400, "Message is required", "Message is required")

    try:
        return extract_entities(req.message)
    except Exception as exc:  # noqa: BLE001
        return _error_response(500, "Failed to extract entities", str(exc))


@app.post("/api/clarify")
def api_clarify(req: ClarifyRequest):
    if not req.user_message or not req.user_message.strip():
        return _error_response(
            400,
            "previous_data and user_message are required",
            "previous_data and user_message are required",
        )

    try:
        history = [m.model_dump() for m in (req.conversation_history or [])]
        return clarify_entities(
            req.previous_data.model_dump(),
            req.user_message,
            history,
        )
    except Exception as exc:  # noqa: BLE001
        return _error_response(500, "Failed to clarify entities", str(exc))


@app.post("/api/confirm")
def api_confirm(req: ConfirmRequest):
    missing = _missing_required_fields(req.extracted_data)
    if missing:
        return JSONResponse(
            status_code=400,
            content={
                "error": "Missing required fields",
                "message": "Missing required fields",
                "missing_fields": missing,
            },
        )

    return {
        "success": True,
        "message": "Data confirmed successfully",
        "data": req.extracted_data.model_dump(),
    }


@app.post("/api/generate-pdf")
def api_generate_pdf(req: GeneratePdfRequest):
    missing = _missing_required_fields(req.extracted_data)
    if missing:
        return JSONResponse(
            status_code=400,
            content={
                "error": "Missing required fields",
                "message": "Missing required fields",
                "missing_fields": missing,
            },
        )

    try:
        pdf_bytes = generate_vakalatnama_pdf(req.extracted_data.model_dump())
        pdf_id = str(uuid4())
        pdf_storage[pdf_id] = pdf_bytes
        return {
            "success": True,
            "pdf_id": pdf_id,
            "message": "PDF generated successfully",
        }
    except Exception as exc:  # noqa: BLE001
        return _error_response(500, "Failed to generate PDF", str(exc))


@app.get("/api/pdf/{pdf_id}")
def api_get_pdf(pdf_id: str):
    pdf_bytes = pdf_storage.get(pdf_id)
    if not pdf_bytes:
        return JSONResponse(
            status_code=404,
            content={"error": "PDF not found", "message": "PDF not found"},
        )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="vakalatnama-{pdf_id}.pdf"'
        },
    )


@app.post("/api/review")
def api_review(req: ReviewRequest):
    if not req.source_text or not req.source_text.strip():
        return _error_response(400, "source_text is required", "source_text is required")

    try:
        result = review_approved_extraction(
            req.extracted_data.model_dump(),
            req.source_text,
        )
        return result
    except Exception as exc:  # noqa: BLE001
        return _error_response(500, "Failed to review extraction", str(exc))


@app.get("/api/health")
def api_health() -> Dict[str, str]:
    return {
        "status": "ok",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


# Backward compatibility alias for previous python-pdf-service health check.
@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


# Backward compatibility for old Node -> Python PDF delegation path.
@app.post("/render")
def render_pdf(req: RenderRequest) -> Response:
    if req.form_key != "vakalatnama":
        return JSONResponse(
            status_code=404,
            content={
                "error": "Form not found",
                "message": f"No template registered for form_key '{req.form_key}'",
            },
        )
    pdf_bytes = generate_vakalatnama_pdf(req.data)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{req.form_key}.pdf"'},
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", "3001")),
        reload=True,
    )

