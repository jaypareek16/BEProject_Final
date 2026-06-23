"""
xml_to_fields.py
----------------
Converts a vakalatnama XML structure + a simple input JSON into a field_values.json
ready for use with fill_pdf_form_with_annotations.py

Usage:
    python xml_to_fields.py input_data.json field_values.json

input_data.json format:
{
    "court_name": "Civil Judge, Senior Division, Mumbai",
    "suit_number": "Civil Suit No. 245",
    "plaintiff_name": "Ramesh Kumar Sharma",
    "defendant_name": "Suresh Mehta & Sons",
    "client_name": "Ramesh Kumar Sharma",
    "client_address": "S/o. Mohan Lal Sharma, 14-B, Marine Lines, Mumbai - 400002",
    "client_role": "Plaintiff",
    "signing_day": "28th",
    "signing_month_year": "March 2026"
}
"""

import json
import sys

# ── Page dimensions (from XML) ──────────────────────────────────────────────
PDF_WIDTH  = 612
PDF_HEIGHT = 936

def pdf_y_to_top(y_bottom, y_top_of_line):
    """
    XML gives y0 (bottom of text) and y1 (top of text) measured from page bottom.
    fill_pdf_form_with_annotations.py expects [left, top, right, bottom]
    measured from the TOP of the page (i.e. pdf_height - y_pdf).
    """
    top    = PDF_HEIGHT - y_top_of_line    # convert top-of-text
    bottom = PDF_HEIGHT - y_bottom         # convert bottom-of-text
    return top, bottom


def build_fields(data: dict) -> dict:
    """
    Hard-coded mapping of blank fields to their XML coordinates.
    XML coordinate reference (y0=bottom-of-line, y1=top-of-line, from page bottom):

    Page 1
    ------
    Court name blank      : x0=211.7  y0=796.116  x1=517.4  y1=808.116
    Suit number blank     : x0=220.9  y0=768.516  x1=436.7  y1=780.516
    Plaintiff blank       : x0=107.28 y0=726.996  x1=413.1  y1=738.996
    Defendant blank       : x0=107.28 y0=658.116  x1=413.1  y1=670.116
    Client name (inline)  : x0=387.6  y0=616.596  x1=519.1  y1=628.596
    Client address line   : x0=107.28 y0=588.996  x1=515.3  y1=600.996
    Client role (named)   : x0=191.8  y0=575.316  x1=425.4  y1=587.316

    Page 2
    ------
    Day blank             : x0=449.7  y0=588.996  x1=521.3  y1=600.996
    Month/year blank      : x0=140.8  y0=575.316  x1=239.5  y1=587.316
    """

    def entry(page, desc, label, lx0, ly0, lx1, ly1, ex0, ey0, ex1, ey1, text, font_size=9):
        lt, lb = pdf_y_to_top(ly0, ly1)
        et, eb = pdf_y_to_top(ey0, ey1)
        return {
            "page_number": page,
            "description": desc,
            "field_label": label,
            "label_bounding_box": [round(lx0, 1), round(lt, 1), round(lx1, 1), round(lb, 1)],
            "entry_bounding_box": [round(ex0, 1), round(et, 1), round(ex1, 1), round(eb, 1)],
            "entry_text": {"text": text, "font_size": font_size}
        }

    fields = [
        # Page 1 ─────────────────────────────────────────────────────────────
        entry(
            page=1, desc="Court name", label="Court Name",
            lx0=107.28, ly0=796.116, lx1=211.7,  ly1=808.116,   # label = "IN THE COURT OF"
            ex0=212.0,  ey0=796.116, ex1=517.4,  ey1=808.116,   # blank area
            text=data.get("court_name", "")
        ),
        entry(
            page=1, desc="Suit / Appeal / CWP number", label="Suit Number",
            lx0=107.28, ly0=768.516, lx1=220.9,  ly1=780.516,
            ex0=221.0,  ey0=768.516, ex1=436.7,  ey1=780.516,
            text=data.get("suit_number", "")
        ),
        entry(
            page=1, desc="Plaintiff / Petitioner name", label="Plaintiff",
            lx0=107.28, ly0=740.916, lx1=132.98, ly1=752.916,   # label = "In re:"
            ex0=107.28, ey0=726.996, ex1=413.1,  ey1=738.996,
            text=data.get("plaintiff_name", "")
        ),
        entry(
            page=1, desc="Defendant / Respondent name", label="Defendant",
            lx0=283.68, ly0=685.716, lx1=344.95, ly1=697.716,   # label = "VERSUS"
            ex0=107.28, ey0=658.116, ex1=413.1,  ey1=670.116,
            text=data.get("defendant_name", "")
        ),
        entry(
            page=1, desc="Client name inline after I/We", label="Client Name",
            lx0=107.28, ly0=616.596, lx1=387.6,  ly1=628.596,   # label = "KNOW ALL ... I/We"
            ex0=387.6,  ey0=616.596, ex1=519.1,  ey1=628.596,
            text=data.get("client_name", "")
        ),
        entry(
            page=1, desc="Client full address (second blank line)", label="Client Address",
            lx0=107.28, ly0=602.916, lx1=200.0,  ly1=614.916,   # dummy label above
            ex0=107.28, ey0=588.996, ex1=515.3,  ey1=600.996,
            text=data.get("client_address", "")
        ),
        entry(
            page=1, desc="Client role / designation (above named ___)", label="Client Role",
            lx0=107.28, ly0=589.0,   lx1=191.8,  ly1=601.0,
            ex0=191.8,  ey0=575.316, ex1=425.4,  ey1=587.316,
            text=data.get("client_role", "")
        ),

        # Page 2 ─────────────────────────────────────────────────────────────
        entry(
            page=2, desc="Day of signing", label="Day",
            lx0=413.0,  ly0=588.996, lx1=449.7,  ly1=600.996,   # "this"
            ex0=449.7,  ey0=588.996, ex1=521.3,  ey1=600.996,
            text=data.get("signing_day", "")
        ),
        entry(
            page=2, desc="Month and year of signing", label="Month Year",
            lx0=107.28, ly0=575.316, lx1=140.8,  ly1=587.316,   # "day of"
            ex0=140.8,  ey0=575.316, ex1=239.5,  ey1=587.316,
            text=data.get("signing_month_year", "")
        ),
    ]

    return {
        "pages": [
            {"page_number": 1, "pdf_width": PDF_WIDTH, "pdf_height": PDF_HEIGHT},
            {"page_number": 2, "pdf_width": PDF_WIDTH, "pdf_height": PDF_HEIGHT},
        ],
        "form_fields": fields
    }


def main():
    if len(sys.argv) != 3:
        print("Usage: python xml_to_fields.py input_data.json output_field_values.json")
        sys.exit(1)

    input_json  = sys.argv[1]
    output_json = sys.argv[2]

    with open(input_json, "r") as f:
        data = json.load(f)

    fields = build_fields(data)

    with open(output_json, "w") as f:
        json.dump(fields, f, indent=2)

    print(f"✓ Generated {output_json} with {len(fields['form_fields'])} fields.")
    print("  Now run:")
    print(f"  python fill_pdf_form_with_annotations.py vakalatnama.pdf {output_json} output.pdf")


if __name__ == "__main__":
    main()