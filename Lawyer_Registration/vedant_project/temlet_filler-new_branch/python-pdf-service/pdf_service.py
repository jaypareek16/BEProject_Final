import io
import json
import os
from datetime import datetime
from typing import Any, Dict, Iterable, Optional

from pypdf import PdfReader, PdfWriter
from pypdf.annotations import FreeText


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# Project root: temlet_filler-new_branch/ (parent of python-pdf-service/)
ROOT_DIR = os.path.dirname(BASE_DIR)
DEFAULT_TEMPLATE_PATH = os.path.join(ROOT_DIR, "vakalatnama.pdf")
DEFAULT_FIELD_VALUES_PATH = os.path.join(ROOT_DIR, "field_values.json")
# Optional: same template placed next to vedant_project/ (common when sharing one PDF)
_FALLBACK_TEMPLATE_PATH = os.path.join(os.path.dirname(ROOT_DIR), "vakalatnama.pdf")


def _env_path_non_empty(key: str) -> Optional[str]:
    v = os.getenv(key)
    if v is None:
        return None
    v = v.strip()
    return v if v else None


def _resolve_template_path() -> str:
    """Use VAKALATNAMA_TEMPLATE_PATH if set and the file exists; otherwise try known defaults."""
    explicit = _env_path_non_empty("VAKALATNAMA_TEMPLATE_PATH")
    candidates: list[str] = []
    if explicit:
        candidates.append(os.path.normpath(explicit))
    candidates.append(os.path.normpath(DEFAULT_TEMPLATE_PATH))
    candidates.append(os.path.normpath(_FALLBACK_TEMPLATE_PATH))

    for p in candidates:
        if p and os.path.isfile(p):
            return p

    raise FileNotFoundError(
        "Template PDF not found. Tried:\n  - "
        + "\n  - ".join(candidates)
        + "\nPlace vakalatnama.pdf in "
        + repr(ROOT_DIR)
        + " (or set VAKALATNAMA_TEMPLATE_PATH to a valid file)."
    )


def _resolve_field_values_path() -> str:
    explicit = _env_path_non_empty("FIELD_VALUES_PATH")
    if explicit and os.path.isfile(explicit):
        return os.path.normpath(explicit)
    if os.path.isfile(DEFAULT_FIELD_VALUES_PATH):
        return DEFAULT_FIELD_VALUES_PATH
    if explicit:
        raise FileNotFoundError(
            f"Field values template not found at {explicit} (and not at {DEFAULT_FIELD_VALUES_PATH})"
        )
    raise FileNotFoundError(
        f"Field values template not found at {DEFAULT_FIELD_VALUES_PATH}"
    )


def transform_from_image_coords(
    bbox: Iterable[float],
    image_width: float,
    image_height: float,
    pdf_width: float,
    pdf_height: float,
) -> tuple[float, float, float, float]:
    values = list(bbox)
    x_scale = pdf_width / image_width
    y_scale = pdf_height / image_height

    left = float(values[0]) * x_scale
    right = float(values[2]) * x_scale

    top = pdf_height - (float(values[1]) * y_scale)
    bottom = pdf_height - (float(values[3]) * y_scale)

    return left, bottom, right, top


def transform_from_pdf_coords(
    bbox: Iterable[float], pdf_height: float
) -> tuple[float, float, float, float]:
    values = list(bbox)
    left = float(values[0])
    right = float(values[2])

    pypdf_top = pdf_height - float(values[1])
    pypdf_bottom = pdf_height - float(values[3])

    return left, pypdf_bottom, right, pypdf_top


def _clean(value: Optional[Any]) -> str:
    if value is None:
        return ""
    text = str(value).strip()
    return text


def _build_text_map(data: Dict[str, Any]) -> Dict[str, str]:
    case_number = _clean(data.get("case_number"))
    case_year = _clean(data.get("case_year"))

    case_reference = ""
    if case_number and case_year:
        case_reference = f"{case_number} of {case_year}"
    elif case_number:
        case_reference = case_number
    elif case_year:
        case_reference = case_year

    return {
        "court_name": _clean(data.get("court_name")),
        "case_reference": _clean(data.get("suit_number")) or case_reference,
        "plaintiff": _clean(data.get("plaintiff")) or _clean(data.get("client_name")),
        "defendant": _clean(data.get("defendant")) or _clean(data.get("opponent_name")),
        "client_name": _clean(data.get("client_name")),
        "client_address": _clean(data.get("client_address")),
        "client_role": _clean(data.get("client_role")) or _derive_client_role(data),
        "advocate_name": _clean(data.get("advocate_name")),
        "day": _clean(data.get("day")) or _default_signing_day(),
        "month_year": _clean(data.get("month_year")) or _default_month_year(),
    }


def _default_signing_day() -> str:
    day = datetime.now().day
    if 10 <= day % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(day % 10, "th")
    return f"{day}{suffix}"


def _default_month_year() -> str:
    return datetime.now().strftime("%B %Y")


def _derive_client_role(data: Dict[str, Any]) -> str:
    case_type = _clean(data.get("case_type")).lower()
    if case_type == "appeal":
        return "Appellant"
    if case_type == "criminal":
        return "Complainant"
    return "Plaintiff"


def _field_value_for_template(field: Dict[str, Any], text_map: Dict[str, str]) -> str:
    label = _clean(field.get("field_label")).lower()
    description = _clean(field.get("description")).lower()

    if label == "court name":
        return text_map["court_name"]
    if label == "suit number":
        return text_map["case_reference"]
    if label == "plaintiff":
        return text_map["plaintiff"]
    if label == "defendant":
        return text_map["defendant"]
    if label == "client name":
        return text_map["client_name"]
    if label == "client address":
        return text_map["client_address"]
    if label == "client role":
        return text_map["client_role"]
    if label == "advocate name":
        return text_map["advocate_name"]
    if label == "day":
        return text_map["day"]
    if label == "month year":
        return text_map["month_year"]

    # Fallback by description in case labels differ slightly.
    if "court" in description:
        return text_map["court_name"]
    if "suit" in description or "appeal" in description or "cwp" in description:
        return text_map["case_reference"]
    if "plaintiff" in description or "petitioner" in description:
        return text_map["plaintiff"]
    if "defendant" in description or "respondent" in description:
        return text_map["defendant"]
    if "client name" in description:
        return text_map["client_name"]
    if "address" in description:
        return text_map["client_address"]
    if "role" in description or "designation" in description:
        return text_map["client_role"]
    if "advocate name" in description or "do hereby appoint" in description:
        return text_map["advocate_name"]
    if "day" in description:
        return text_map["day"]
    if "month" in description or "year" in description:
        return text_map["month_year"]

    return ""


def _load_field_values_template() -> Dict[str, Any]:
    field_values_path = _resolve_field_values_path()

    with open(field_values_path, "r", encoding="utf-8") as f:
        return json.load(f)


def _set_form_fields_if_present(writer: PdfWriter, data: Dict[str, Any]) -> None:
    field_values = {
        key: str(value)
        for key, value in data.items()
        if value is not None and str(value).strip() != ""
    }

    if not field_values:
        return

    try:
        for page in writer.pages:
            writer.update_page_form_field_values(
                page,
                field_values,
                auto_regenerate=False,
            )
    except Exception:
        # Some templates have no AcroForm fields or incompatible names.
        return


def generate_vakalatnama_pdf(data: Dict[str, Any]) -> bytes:
    template_path = _resolve_template_path()

    reader = PdfReader(template_path)
    writer = PdfWriter()
    writer.append(reader)

    _set_form_fields_if_present(writer, data)

    if not writer.pages:
        raise RuntimeError("Template PDF has no pages")

    fields_template = _load_field_values_template()
    template_pages = {
        int(page["page_number"]): page for page in fields_template.get("pages", [])
    }

    pdf_dimensions: Dict[int, tuple[float, float]] = {}
    for index, page in enumerate(writer.pages):
        mediabox = page.mediabox
        pdf_dimensions[index + 1] = (float(mediabox.width), float(mediabox.height))

    text_map = _build_text_map(data)

    for field in fields_template.get("form_fields", []):
        page_num = int(field.get("page_number", 1))
        if page_num not in pdf_dimensions:
            continue

        text = _field_value_for_template(field, text_map)
        if not text:
            continue

        page_info = template_pages.get(page_num, {})
        pdf_width, pdf_height = pdf_dimensions[page_num]

        if "pdf_width" in page_info and "pdf_height" in page_info:
            rect = transform_from_pdf_coords(field["entry_bounding_box"], pdf_height)
        else:
            image_width = float(page_info["image_width"])
            image_height = float(page_info["image_height"])
            rect = transform_from_image_coords(
                field["entry_bounding_box"],
                image_width,
                image_height,
                pdf_width,
                pdf_height,
            )

        font_size = str(field.get("entry_text", {}).get("font_size", 11)) + "pt"
        annotation = FreeText(
            text=text,
            rect=rect,
            font="Helvetica",
            font_size=font_size,
            font_color="000000",
            border_color=None,
            background_color=None,
        )
        writer.add_annotation(page_number=page_num - 1, annotation=annotation)

    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()
