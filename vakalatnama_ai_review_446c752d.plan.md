---
name: Vakalatnama AI Review
overview: "Add an optional lawyer-side AI review step before Vakalatnama PDF generation: score each approved field for relevance/correctness against the case chat, display results in the lawyer dashboard, and let the lawyer notify the client via the existing case chat."
todos:
  - id: review-service
    content: Add review_approved_extraction() + REVIEW prompt in extraction_service.py
    status: pending
  - id: review-api
    content: Add POST /api/review in main.py and Next.js proxy route
    status: pending
  - id: review-ui
    content: Create vakalatnama-ai-review-panel.tsx component
    status: pending
  - id: lawyer-wire
    content: Wire AI Review + notify-via-chat in lawyerSuccessfulRegistration/page.tsx
    status: pending
isProject: false
---

# Vakalatnama AI Review (Lawyer Pre-PDF)

## Goal

Before downloading the Vakalatnama PDF, the lawyer can run **AI Review** on client-approved extraction data. Each filled entity gets a **confidence score** and short note. Low-confidence fields can trigger a **pre-filled case chat message** asking the client to correct them.

Review is **optional** — PDF download remains available without review.

## Architecture

```mermaid
sequenceDiagram
  participant LawyerUI as LawyerDashboard
  participant Vedant as FastAPI_3001
  participant Ollama as Ollama
  participant Chat as SpringBoot_8081

  LawyerUI->>LawyerUI: Load approved extractedData + case chat
  LawyerUI->>Vedant: POST /api/review
  Vedant->>Vedant: Text-match confidence reuse
  Vedant->>Ollama: Semantic field review JSON
  Vedant-->>LawyerUI: field_reviews + summary
  LawyerUI->>LawyerUI: Show confidence panel
  LawyerUI->>Chat: POST case-chat lawyer message
  Chat-->>LawyerUI: Client sees correction request
```

## 1. Vedant backend — review endpoint

### New logic in [`extraction_service.py`](Lawyer_Registration/vedant_project/temlet_filler-new_branch/python-pdf-service/extraction_service.py)

Add `review_approved_extraction(extracted_data, source_text)`:

- **Text evidence score** — reuse existing `_compute_confidence_scores()` against the case chat transcript (same hybrid logic as NER: verbatim match 0.95, partial 0.65–0.85, inferred ≤0.55).
- **LLM semantic review** — new `REVIEW_SYSTEM_PROMPT` asking Ollama (`gemma3:1b`) to score each non-empty field for:
  - Correctness vs case chat
  - Suitability for a Vakalatnama (e.g. client vs opponent vs advocate not swapped)
  - Return JSON: `field_reviews[{ field, confidence, note }]`, `summary`, `fields_needing_attention[]`
- **Final per-field confidence** — conservative merge: `min(text_score, llm_score)` when both exist; flag `needs_attention` when final &lt; 0.60.

Response shape:

```json
{
  "field_reviews": [
    { "field": "client_name", "value": "Vedant Salvi", "confidence": 0.95, "note": "Matches case chat", "needs_attention": false }
  ],
  "overall_confidence": 0.82,
  "summary": "Most fields look correct. Verify opponent address.",
  "fields_needing_attention": ["opponent_address"]
}
```

### Wire in [`main.py`](Lawyer_Registration/vedant_project/temlet_filler-new_branch/python-pdf-service/main.py)

```python
class ReviewRequest(BaseModel):
    extracted_data: ExtractedData
    source_text: str  # case chat transcript

@app.post("/api/review")
def api_review(req: ReviewRequest): ...
```

### Next.js proxy

New [`app/api/vedant/review/route.ts`](Lawyer_Registration/beproject_frontend/app/api/vedant/review/route.ts) — same passthrough pattern as [`app/api/vedant/extract/route.ts`](Lawyer_Registration/beproject_frontend/app/api/vedant/extract/route.ts).

## 2. Shared UI component

New [`components/vakalatnama-ai-review-panel.tsx`](Lawyer_Registration/beproject_frontend/components/vakalatnama-ai-review-panel.tsx):

- Reuse field labels + confidence badge styling from [`case-chat-data-summary.tsx`](Lawyer_Registration/beproject_frontend/components/case-chat-data-summary.tsx) (`confidenceBadgeClass` pattern).
- Props: `fieldReviews`, `summary`, `loading`, `onNotifyClient`, `notifying`.
- Show each field: label, value, confidence %, optional note for low-confidence rows.
- **Notify client** button (enabled when `fields_needing_attention.length > 0`):
  - Builds a structured message, e.g.:
    ```
    AI review of your Vakalatnama details found fields that may need correction:
    • Opponent Address — not found clearly in our conversation
  Please update these in your Data summary and re-approve.
    ```
  - Calls existing `POST /api/case-chat/{requestId}/lawyer` (no new Java API).

## 3. Lawyer dashboard integration

In [`lawyerSuccessfulRegistration/page.tsx`](Lawyer_Registration/beproject_frontend/app/lawyerSuccessfulRegistration/page.tsx), near the existing **Download Vakalatnama PDF** button (~line 1347):

- Add **AI Review** button (enabled when `vakalatnamaClientApprovedByRequest[requestId]` is true).
- On click:
  1. Fetch approved data via existing `GET /api/vakalatnama/{requestId}?lawyerId=...`
  2. Build `source_text` from `lawyerChatByRequest[requestId]` (all messages, or CLIENT-only for stronger signal)
  3. `POST /api/vedant/review` with `{ extracted_data, source_text }`
  4. Show `VakalatnamaAiReviewPanel` inline below the buttons (expandable section per case row)
- State per `requestId`: `reviewLoading`, `reviewResult`, `reviewError`, `notifySending`
- **Download PDF** stays unchanged and unblocked.

## 4. What we are NOT changing (v1 scope)

- No new DB tables or `VakalatnamaExtractionStatus` values — review is ephemeral in UI.
- No client-dashboard changes required — client sees lawyer's chat message and can edit/re-approve as today.
- No changes to PDF generation logic in [`pdf_service.py`](Lawyer_Registration/vedant_project/temlet_filler-new_branch/python-pdf-service/pdf_service.py).

## 5. Testing checklist

1. Client approves extraction on dashboard.
2. Lawyer opens accepted case → **AI Review** → sees per-field confidence badges.
3. Fields clearly stated in chat (e.g. client name) score high (~95%).
4. Empty or mismatched fields score low and appear in `fields_needing_attention`.
5. **Notify client** posts message visible in case chat on both dashboards.
6. **Download PDF** still works with or without running review.

## Key files

| File | Change |
|------|--------|
| `python-pdf-service/extraction_service.py` | `review_approved_extraction()`, review prompt |
| `python-pdf-service/main.py` | `POST /api/review` |
| `app/api/vedant/review/route.ts` | Proxy |
| `components/vakalatnama-ai-review-panel.tsx` | Review UI |
| `app/lawyerSuccessfulRegistration/page.tsx` | AI Review button + wiring |
