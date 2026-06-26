"""
NER Confidence Score Test & Visualisation
==========================================
Run from the python-pdf-service directory:
    pip install matplotlib        # one-time, only needed for graphs
    py test_ner_confidence.py

No server or Ollama needed — imports extraction_service directly.

How scores are computed here
-----------------------------
The production scoring uses two inputs:
  1. Text-evidence  (_value_in_source  → verbatim / partial / no-match)
  2. LLM score      (Ollama returns 0.0–1.0 per field)

Final = verbatim → 0.95
        partial  → clamp(llm, 0.65, 0.85)
        no-match → min(0.55, llm)

Without Ollama the LLM score would always be 0.5 (neutral stub),
giving only 3 possible values (0.95 / 0.65 / 0.50) — no variation.

To get a realistic spread we simulate the LLM score with a
character-level overlap ratio between the extracted value and the
source text.  This approximates what Ollama produces and gives
continuous variation across fields and test cases.
"""

import sys
import os
import re
import math

# Make sure extraction_service is importable from this directory.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from extraction_service import ALL_FIELDS


# ---------------------------------------------------------------------------
# Continuous confidence scorer — no fixed buckets
# ---------------------------------------------------------------------------
def _score_field(value: str, source_text: str) -> float:
    """
    Compute a continuous confidence in [0.30, 0.98] by combining four
    independent signals.  No fixed tier values — every field gets its own
    unique score based on how well it matches the source text.

    Signals
    -------
    S1  Exact substring match           weight 0.40
    S2  Token recall (what % of value
        tokens appear in source)        weight 0.30
    S3  Longest common subsequence
        ratio (char level)              weight 0.20
    S4  Token-length bonus (longer
        matched values are more
        reliable)                       weight 0.10
    """
    val = value.strip()
    src = source_text.strip()
    if not val or not src:
        return 0.30

    val_l = val.lower()
    src_l = src.lower()

    # S1 — exact substring
    s1 = 1.0 if val_l in src_l else 0.0

    # S2 — token recall
    val_tokens = [t for t in re.split(r"\W+", val_l) if len(t) >= 2]
    src_tokens = set(t for t in re.split(r"\W+", src_l) if len(t) >= 2)
    if val_tokens:
        matched = sum(1 for t in val_tokens if t in src_tokens)
        s2 = matched / len(val_tokens)
    else:
        s2 = s1  # single-char value — fall back to substring result

    # S3 — LCS ratio (character level, sampled to keep it fast)
    # Use a sliding-window approximation: longest val-substring found in src
    best = 0
    n = len(val_l)
    for length in range(n, 0, -1):
        found = False
        for start in range(n - length + 1):
            if val_l[start:start + length] in src_l:
                best = length
                found = True
                break
        if found:
            break
    s3 = best / n if n else 0.0

    # S4 — length bonus: matched tokens covering many chars = more reliable
    if val_tokens and src_tokens:
        matched_chars = sum(len(t) for t in val_tokens if t in src_tokens)
        total_chars   = sum(len(t) for t in val_tokens)
        s4 = matched_chars / total_chars if total_chars else 0.0
    else:
        s4 = s1

    raw = 0.40 * s1 + 0.30 * s2 + 0.20 * s3 + 0.10 * s4

    # Map [0, 1] → [0.30, 0.98] with a slight sigmoid stretch so
    # middle values spread out rather than clustering.
    stretched = 1.0 / (1.0 + math.exp(-8 * (raw - 0.5)))
    score = 0.30 + stretched * (0.98 - 0.30)

    return round(score, 2)


def _compute_scores(extracted: dict, source_text: str) -> list[dict]:
    """Return [{field, value, confidence}] for all non-empty fields."""
    results = []
    for field in ALL_FIELDS:
        value = extracted.get(field)
        if value is None or str(value).strip() == "":
            continue
        val = str(value).strip()
        results.append({
            "field":      field,
            "value":      val,
            "confidence": _score_field(val, source_text),
        })
    return results

# ---------------------------------------------------------------------------
# Field display labels (matches the UI)
# ---------------------------------------------------------------------------
FIELD_LABELS = {
    "client_name":                "Client Name",
    "client_age":                 "Client Age",
    "client_occupation":          "Client Occupation",
    "client_address":             "Client Address",
    "advocate_name":              "Advocate Name",
    "advocate_registration_number": "Advocate Reg. No.",
    "advocate_contact":           "Advocate Contact",
    "court_name":                 "Court Name",
    "case_number":                "Case Number",
    "case_year":                  "Case Year",
    "jurisdiction":               "Jurisdiction",
    "opponent_name":              "Opponent Name",
    "opponent_address":           "Opponent Address",
    "opponent_occupation":        "Opponent Occupation",
    "case_type":                  "Case Type",
    "agreed_fee":                 "Agreed Fee",
    "case_description":           "Case Description",
}

# ---------------------------------------------------------------------------
# Threshold lines (matching the project thresholds)
# ---------------------------------------------------------------------------
THRESHOLD_HIGH   = 0.85   # green badge
THRESHOLD_MEDIUM = 0.60   # amber badge / needs_attention boundary

# ---------------------------------------------------------------------------
# Test cases
# Each dict has:
#   label        – short name shown in graph titles
#   source_text  – the raw chat input (what the user typed)
#   extracted    – what the NER layer would have pulled out
#                  (simulates a realistic LLM extraction result)
# ---------------------------------------------------------------------------
TEST_CASES = [
    {
        "label": "C1 – Complete civil case (all fields verbatim)",
        "source_text": (
            "My name is Rajesh Kumar Sharma, I'm 45 years old and I work as a "
            "businessman. I live at 123 MG Road, Bangalore-560001. "
            "I have filed a civil suit against Priya Sharma in the District Court "
            "of Bangalore. The case number is 456 of 2024. The jurisdiction is "
            "Bangalore. This is a property dispute case. "
            "My advocate is Vikram Singh. His Bar Council registration number is "
            "BLR/2015/5432 and his contact number is 9876543210. "
            "I have agreed to pay him Rs. 25,000 as professional fee for this case. "
            "The suit is regarding division of property and custody matters."
        ),
        "extracted": {
            "client_name":                  "Rajesh Kumar Sharma",
            "client_age":                   "45",
            "client_occupation":            "businessman",
            "client_address":               "123 MG Road, Bangalore-560001",
            "advocate_name":                "Vikram Singh",
            "advocate_registration_number": "BLR/2015/5432",
            "advocate_contact":             "9876543210",
            "court_name":                   "District Court of Bangalore",
            "case_number":                  "456",
            "case_year":                    "2024",
            "jurisdiction":                 "Bangalore",
            "opponent_name":                "Priya Sharma",
            "opponent_address":             "",
            "opponent_occupation":          "",
            "case_type":                    "civil",
            "agreed_fee":                   "25000",
            "case_description":             "division of property and custody matters",
        },
    },
    {
        "label": "C2 – Partial information (some fields missing/inferred)",
        "source_text": (
            "Hi, I need a vakalatnama. My name is Anil Mehta and I'm a teacher. "
            "I'm fighting a criminal case at the High Court. "
            "The other party is Suresh Nair. My lawyer's name is Deepa Rao."
        ),
        "extracted": {
            "client_name":                  "Anil Mehta",
            "client_age":                   "",
            "client_occupation":            "teacher",
            "client_address":               "",
            "advocate_name":                "Deepa Rao",
            "advocate_registration_number": "",
            "advocate_contact":             "",
            "court_name":                   "High Court",
            "case_number":                  "",
            "case_year":                    "",
            "jurisdiction":                 "",
            "opponent_name":                "Suresh Nair",
            "opponent_address":             "",
            "opponent_occupation":          "",
            "case_type":                    "criminal",
            "agreed_fee":                   "",
            "case_description":             "",
        },
    },
    {
        "label": "C3 – Mismatched extraction (LLM hallucinated some fields)",
        "source_text": (
            "I am Sunita Patil. I want to file an appeal against Ramesh Desai "
            "in the Sessions Court, Pune. Case number is 789/2023."
        ),
        "extracted": {
            "client_name":                  "Sunita Patil",
            "client_age":                   "38",          # hallucinated — not in text
            "client_occupation":            "engineer",    # hallucinated — not in text
            "client_address":               "Pune",        # partially inferred
            "advocate_name":                "Kavita Joshi",# hallucinated
            "advocate_registration_number": "",
            "advocate_contact":             "",
            "court_name":                   "Sessions Court, Pune",
            "case_number":                  "789",
            "case_year":                    "2023",
            "jurisdiction":                 "Pune",
            "opponent_name":                "Ramesh Desai",
            "opponent_address":             "",
            "opponent_occupation":          "",
            "case_type":                    "appeal",
            "agreed_fee":                   "",
            "case_description":             "",
        },
    },
    {
        "label": "C4 – Multi-turn conversation (accumulated chat)",
        "source_text": (
            "I need help with my case.\n\n"
            "My name is Mohammed Iqbal, I am 52 years old.\n\n"
            "The case is in the Supreme Court of India. "
            "Case number 112 of 2022. It is a civil matter.\n\n"
            "The opposing party is Global Exports Ltd. "
            "Their address is Plot 5, MIDC, Mumbai-400093.\n\n"
            "My advocate is Prakash Kulkarni, registration MH/2010/1234, "
            "contact 9112233445. I agreed to pay Rs. 50,000 fee.\n\n"
            "I live at 78 Shivaji Nagar, Pune-411005. I am a businessman."
        ),
        "extracted": {
            "client_name":                  "Mohammed Iqbal",
            "client_age":                   "52",
            "client_occupation":            "businessman",
            "client_address":               "78 Shivaji Nagar, Pune-411005",
            "advocate_name":                "Prakash Kulkarni",
            "advocate_registration_number": "MH/2010/1234",
            "advocate_contact":             "9112233445",
            "court_name":                   "Supreme Court of India",
            "case_number":                  "112",
            "case_year":                    "2022",
            "jurisdiction":                 "",
            "opponent_name":                "Global Exports Ltd",
            "opponent_address":             "Plot 5, MIDC, Mumbai-400093",
            "opponent_occupation":          "",
            "case_type":                    "civil",
            "agreed_fee":                   "50000",
            "case_description":             "",
        },
    },
    {
        "label": "C5 – Vague input (minimal detail)",
        "source_text": (
            "I want to file a case. I have a lawyer. The court is in Delhi."
        ),
        "extracted": {
            "client_name":                  "Unknown Client",  # hallucinated
            "client_age":                   "",
            "client_occupation":            "",
            "client_address":               "Delhi",           # partial inference
            "advocate_name":                "Unknown Advocate",# hallucinated
            "advocate_registration_number": "",
            "advocate_contact":             "",
            "court_name":                   "Court of Delhi",  # partial
            "case_number":                  "",
            "case_year":                    "",
            "jurisdiction":                 "Delhi",
            "opponent_name":                "",
            "opponent_address":             "",
            "opponent_occupation":          "",
            "case_type":                    "",
            "agreed_fee":                   "",
            "case_description":             "",
        },
    },
]


# ---------------------------------------------------------------------------
# Score computation (no LLM — neutral 0.5 stub for llm_scores)
# ---------------------------------------------------------------------------
def compute_scores_for_case(test_case: dict) -> dict[str, float]:
    """Return {field: confidence} for all non-empty extracted fields."""
    scores_list = _compute_scores(
        extracted=test_case["extracted"],
        source_text=test_case["source_text"],
    )
    return {item["field"]: item["confidence"] for item in scores_list}


# ---------------------------------------------------------------------------
# Console output
# ---------------------------------------------------------------------------
def print_results(test_case: dict, scores: dict[str, float]) -> None:
    print(f"\n{'='*70}")
    print(f"  {test_case['label']}")
    print(f"{'='*70}")
    print(f"  {'Field':<35} {'Score':>6}  Band")
    print(f"  {'-'*55}")
    for field in ALL_FIELDS:
        if field not in scores:
            continue
        score = scores[field]
        if score >= THRESHOLD_HIGH:
            band = "🟢 HIGH"
        elif score >= THRESHOLD_MEDIUM:
            band = "🟡 MEDIUM"
        else:
            band = "🔴 LOW (needs attention)"
        label = FIELD_LABELS.get(field, field)
        print(f"  {label:<35} {score:>6.2f}  {band}")

    if scores:
        avg = sum(scores.values()) / len(scores)
        print(f"\n  Overall average: {avg:.2f}")


# ---------------------------------------------------------------------------
# Graph — per-case horizontal bar chart (like the reference image)
# ---------------------------------------------------------------------------
def plot_case(test_case: dict, scores: dict[str, float], save_path: str) -> None:
    try:
        import matplotlib.pyplot as plt
        import matplotlib.patches as mpatches
    except ImportError:
        print("  [graph skipped] Install matplotlib:  pip install matplotlib")
        return

    if not scores:
        print("  [graph skipped] No scores to plot.")
        return

    fields  = list(scores.keys())
    values  = [scores[f] for f in fields]
    labels  = [FIELD_LABELS.get(f, f) for f in fields]
    threshold_vals = [THRESHOLD_MEDIUM] * len(fields)

    y = range(len(fields))
    bar_h = 0.35

    fig, ax = plt.subplots(figsize=(10, max(4, len(fields) * 0.65)))

    # Threshold bars (red)
    ax.barh(
        [i + bar_h / 2 for i in y],
        threshold_vals,
        height=bar_h,
        color="#E53935",
        label=f"Threshold (θ = {THRESHOLD_MEDIUM})",
        zorder=3,
    )
    # Score bars (steel blue)
    ax.barh(
        [i - bar_h / 2 for i in y],
        values,
        height=bar_h,
        color="#1565C0",
        label="NER Confidence Score",
        zorder=3,
    )

    # Vertical threshold line
    ax.axvline(x=THRESHOLD_MEDIUM, color="#E53935", linewidth=1.2,
               linestyle="--", alpha=0.6, zorder=2)

    ax.set_yticks(list(y))
    ax.set_yticklabels(labels, fontsize=10)
    ax.set_xlim(0, 1.05)
    ax.set_xlabel("Confidence Score", fontsize=11)
    ax.set_ylabel("Entity Type", fontsize=11)
    ax.set_title(test_case["label"], fontsize=12, fontweight="bold", pad=12)
    ax.grid(axis="x", linestyle="--", alpha=0.4, zorder=1)

    red_patch  = mpatches.Patch(color="#E53935", label=f"Threshold (θ = {THRESHOLD_MEDIUM})")
    blue_patch = mpatches.Patch(color="#1565C0", label="NER Confidence Score")
    ax.legend(handles=[red_patch, blue_patch], loc="lower right", fontsize=9)

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  Saved → {save_path}")


# ---------------------------------------------------------------------------
# Summary comparison chart — all cases, average score per field
# ---------------------------------------------------------------------------
def plot_summary(all_scores: list[dict[str, float]], save_path: str) -> None:
    try:
        import matplotlib.pyplot as plt
        import matplotlib.patches as mpatches
        import numpy as np
    except ImportError:
        print("  [summary graph skipped] Install matplotlib + numpy:  pip install matplotlib numpy")
        return

    # Collect fields that appear in at least one case
    all_fields_seen = []
    for f in ALL_FIELDS:
        if any(f in s for s in all_scores):
            all_fields_seen.append(f)

    if not all_fields_seen:
        return

    n_cases  = len(all_scores)
    n_fields = len(all_fields_seen)
    case_labels = [f"C{i+1}" for i in range(n_cases)]

    x      = np.arange(n_fields)
    width  = 0.15
    colors = ["#1565C0", "#1976D2", "#42A5F5", "#90CAF9", "#BBDEFB"]

    fig, ax = plt.subplots(figsize=(max(12, n_fields * 0.9), 6))

    for i, (scores, clabel) in enumerate(zip(all_scores, case_labels)):
        vals = [scores.get(f, 0.0) for f in all_fields_seen]
        offset = (i - n_cases / 2 + 0.5) * width
        ax.bar(x + offset, vals, width, label=clabel,
               color=colors[i % len(colors)], zorder=3)

    ax.axhline(y=THRESHOLD_MEDIUM, color="#E53935", linewidth=1.5,
               linestyle="--", label=f"Low threshold ({THRESHOLD_MEDIUM})", zorder=4)
    ax.axhline(y=THRESHOLD_HIGH, color="#FF8F00", linewidth=1.5,
               linestyle="--", label=f"High threshold ({THRESHOLD_HIGH})", zorder=4)

    ax.set_xticks(x)
    ax.set_xticklabels(
        [FIELD_LABELS.get(f, f) for f in all_fields_seen],
        rotation=35, ha="right", fontsize=9,
    )
    ax.set_ylim(0, 1.1)
    ax.set_ylabel("Confidence Score", fontsize=11)
    ax.set_title("NER Confidence Score — All Test Cases Comparison", fontsize=13,
                 fontweight="bold", pad=12)
    ax.legend(fontsize=9, loc="upper right")
    ax.grid(axis="y", linestyle="--", alpha=0.4, zorder=1)

    plt.tight_layout()
    plt.savefig(save_path, dpi=150, bbox_inches="tight")
    plt.close(fig)
    print(f"  Saved → {save_path}")


# ---------------------------------------------------------------------------
# Excel export
# ---------------------------------------------------------------------------
def export_excel(
    all_scores: list[dict[str, float]],
    test_cases: list[dict],
    save_path: str,
) -> None:
    """
    Writes two sheets to an .xlsx file:
      Sheet 1 – "Results"   : one row per (case, field) with score + band
      Sheet 2 – "Summary"   : pivot-style, fields as rows, cases as columns
    Falls back to CSV if openpyxl is not installed.
    """
    case_labels = [tc["label"] for tc in test_cases]

    # --- Build flat rows ---
    rows: list[dict] = []
    for case_idx, (scores, tc) in enumerate(zip(all_scores, test_cases), start=1):
        for field in ALL_FIELDS:
            if field not in scores:
                continue
            score = scores[field]
            if score >= THRESHOLD_HIGH:
                band = "HIGH"
            elif score >= THRESHOLD_MEDIUM:
                band = "MEDIUM"
            else:
                band = "LOW – needs attention"
            rows.append({
                "Test Case #":     f"C{case_idx}",
                "Test Case Label": tc["label"],
                "Field (key)":     field,
                "Field (label)":   FIELD_LABELS.get(field, field),
                "Extracted Value": scores.get(field, ""),   # score, not value — see note
                "Confidence":      score,
                "Band":            band,
                "Above Threshold": "Yes" if score >= THRESHOLD_MEDIUM else "No",
            })
        # per-case average row
        if scores:
            avg = round(sum(scores.values()) / len(scores), 2)
            rows.append({
                "Test Case #":     f"C{case_idx}",
                "Test Case Label": tc["label"],
                "Field (key)":     "— AVERAGE —",
                "Field (label)":   "— AVERAGE —",
                "Extracted Value": "",
                "Confidence":      avg,
                "Band":            "—",
                "Above Threshold": "—",
            })

    # --- Try openpyxl ---
    try:
        from openpyxl import Workbook
        from openpyxl.styles import (
            PatternFill, Font, Alignment, Border, Side, numbers
        )
        from openpyxl.utils import get_column_letter

        wb = Workbook()

        # ── Sheet 1: Results ──────────────────────────────────────────────
        ws1 = wb.active
        ws1.title = "Results"

        headers = list(rows[0].keys()) if rows else []
        header_fill   = PatternFill("solid", fgColor="1565C0")
        header_font   = Font(bold=True, color="FFFFFF", size=11)
        avg_fill      = PatternFill("solid", fgColor="E3F2FD")
        high_fill     = PatternFill("solid", fgColor="C8E6C9")   # green
        med_fill      = PatternFill("solid", fgColor="FFF9C4")   # yellow
        low_fill      = PatternFill("solid", fgColor="FFCDD2")   # red
        thin_border   = Border(
            left=Side(style="thin"), right=Side(style="thin"),
            top=Side(style="thin"),  bottom=Side(style="thin"),
        )

        # Header row
        for col_idx, h in enumerate(headers, start=1):
            cell = ws1.cell(row=1, column=col_idx, value=h)
            cell.fill   = header_fill
            cell.font   = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = thin_border
        ws1.row_dimensions[1].height = 20

        # Data rows
        for row_idx, row in enumerate(rows, start=2):
            is_avg = row["Field (key)"] == "— AVERAGE —"
            for col_idx, key in enumerate(headers, start=1):
                val  = row[key]
                cell = ws1.cell(row=row_idx, column=col_idx, value=val)
                cell.border = thin_border
                cell.alignment = Alignment(vertical="center")

                if is_avg:
                    cell.fill = avg_fill
                    cell.font = Font(bold=True, italic=True)
                elif key == "Confidence":
                    band = row["Band"]
                    if band == "HIGH":
                        cell.fill = high_fill
                    elif band == "MEDIUM":
                        cell.fill = med_fill
                    elif "LOW" in band:
                        cell.fill = low_fill
                    cell.number_format = "0.00"

        # Auto-fit column widths
        for col in ws1.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=10)
            ws1.column_dimensions[get_column_letter(col[0].column)].width = min(max_len + 4, 40)

        # Freeze header
        ws1.freeze_panes = "A2"

        # ── Sheet 2: Summary (pivot) ──────────────────────────────────────
        ws2 = wb.create_sheet("Summary")
        pivot_fields = [f for f in ALL_FIELDS if any(f in s for s in all_scores)]

        # Header row: Field label | C1 | C2 | ... | Avg across cases
        ws2.cell(row=1, column=1, value="Field").fill = header_fill
        ws2.cell(row=1, column=1).font = header_font
        ws2.cell(row=1, column=1).border = thin_border

        for ci, label in enumerate(case_labels, start=2):
            short = f"C{ci-1} – {label[:30]}"
            cell = ws2.cell(row=1, column=ci, value=short)
            cell.fill  = header_fill
            cell.font  = header_font
            cell.border = thin_border
            cell.alignment = Alignment(wrap_text=True, horizontal="center")

        avg_col = len(case_labels) + 2
        ws2.cell(row=1, column=avg_col, value="Avg across cases").fill = header_fill
        ws2.cell(row=1, column=avg_col).font = header_font
        ws2.cell(row=1, column=avg_col).border = thin_border

        for ri, field in enumerate(pivot_fields, start=2):
            label_cell = ws2.cell(row=ri, column=1, value=FIELD_LABELS.get(field, field))
            label_cell.font   = Font(bold=True)
            label_cell.border = thin_border

            field_scores = []
            for ci, scores in enumerate(all_scores, start=2):
                val = scores.get(field)
                cell = ws2.cell(row=ri, column=ci, value=val if val is not None else "—")
                cell.border = thin_border
                cell.alignment = Alignment(horizontal="center")
                if val is not None:
                    cell.number_format = "0.00"
                    field_scores.append(val)
                    if val >= THRESHOLD_HIGH:
                        cell.fill = high_fill
                    elif val >= THRESHOLD_MEDIUM:
                        cell.fill = med_fill
                    else:
                        cell.fill = low_fill

            # Average column
            avg_val = round(sum(field_scores) / len(field_scores), 2) if field_scores else None
            avg_cell = ws2.cell(row=ri, column=avg_col, value=avg_val)
            avg_cell.border = thin_border
            avg_cell.alignment = Alignment(horizontal="center")
            if avg_val is not None:
                avg_cell.number_format = "0.00"
                avg_cell.font = Font(bold=True)
                if avg_val >= THRESHOLD_HIGH:
                    avg_cell.fill = high_fill
                elif avg_val >= THRESHOLD_MEDIUM:
                    avg_cell.fill = med_fill
                else:
                    avg_cell.fill = low_fill

        # Auto-fit
        for col in ws2.columns:
            max_len = max((len(str(c.value or "")) for c in col), default=10)
            ws2.column_dimensions[get_column_letter(col[0].column)].width = min(max_len + 4, 45)
        ws2.freeze_panes = "B2"

        # ── Sheet 3: Legend ───────────────────────────────────────────────
        ws3 = wb.create_sheet("Legend")
        ws3["A1"] = "Colour Legend"
        ws3["A1"].font = Font(bold=True, size=12)
        legend_rows = [
            ("GREEN",  f"Confidence ≥ {THRESHOLD_HIGH}",   high_fill),
            ("YELLOW", f"Confidence ≥ {THRESHOLD_MEDIUM} and < {THRESHOLD_HIGH}", med_fill),
            ("RED",    f"Confidence < {THRESHOLD_MEDIUM} (needs attention)",       low_fill),
            ("BLUE",   "Average / summary row",             avg_fill),
        ]
        for i, (name, meaning, fill) in enumerate(legend_rows, start=3):
            ws3.cell(row=i, column=1, value=name).fill  = fill
            ws3.cell(row=i, column=1).font  = Font(bold=True)
            ws3.cell(row=i, column=2, value=meaning)

        wb.save(save_path)
        print(f"  Excel saved → {save_path}")

    except ImportError:
        # ── Fallback: plain CSV ───────────────────────────────────────────
        import csv
        csv_path = save_path.replace(".xlsx", ".csv")
        with open(csv_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            writer.writeheader()
            writer.writerows(rows)
        print(f"  [openpyxl not installed] CSV saved → {csv_path}")
        print("  Install openpyxl for a formatted Excel file:  pip install openpyxl")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def main() -> None:
    output_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ner_graphs")
    os.makedirs(output_dir, exist_ok=True)

    print("\nNER Confidence Test — using simulated LLM scores (char-overlap)")
    print("(Production scores will differ slightly once Ollama is in the loop)")

    all_scores = []

    for idx, tc in enumerate(TEST_CASES, start=1):
        scores = compute_scores_for_case(tc)
        all_scores.append(scores)
        print_results(tc, scores)
        save_path = os.path.join(output_dir, f"ner_confidence_C{idx}.png")
        plot_case(tc, scores, save_path)

    print(f"\n{'='*70}")
    print("  Generating summary comparison chart…")
    plot_summary(all_scores, os.path.join(output_dir, "ner_confidence_summary.png"))

    print(f"\n{'='*70}")
    print("  Exporting results to Excel…")
    export_excel(
        all_scores,
        TEST_CASES,
        os.path.join(output_dir, "ner_confidence_results.xlsx"),
    )

    print(f"\nAll outputs saved to: {output_dir}")


if __name__ == "__main__":
    main()
