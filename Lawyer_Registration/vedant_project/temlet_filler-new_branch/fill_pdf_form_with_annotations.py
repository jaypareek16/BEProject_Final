import json
import sys
from io import BytesIO

from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter




def transform_from_image_coords(bbox, image_width, image_height, pdf_width, pdf_height):
    x_scale = pdf_width / image_width
    y_scale = pdf_height / image_height

    left = bbox[0] * x_scale
    right = bbox[2] * x_scale

    top = pdf_height - (bbox[1] * y_scale)
    bottom = pdf_height - (bbox[3] * y_scale)

    return left, bottom, right, top


def transform_from_pdf_coords(bbox, pdf_height):
    left = bbox[0]
    right = bbox[2]

    pypdf_top = pdf_height - bbox[1]      
    pypdf_bottom = pdf_height - bbox[3]   

    return left, pypdf_bottom, right, pypdf_top


def parse_font_size(value, default=9.0):
    if value is None:
        return float(default)
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        cleaned = value.strip().lower().replace("pt", "")
        try:
            return float(cleaned)
        except ValueError:
            return float(default)
    return float(default)


def fill_pdf_form(input_pdf_path, fields_json_path, output_pdf_path):
    
    with open(fields_json_path, "r") as f:
        fields_data = json.load(f)
    
    reader = PdfReader(input_pdf_path)
    writer = PdfWriter()
    
    pdf_dimensions = {}
    for i, page in enumerate(reader.pages):
        mediabox = page.mediabox
        pdf_dimensions[i + 1] = [float(mediabox.width), float(mediabox.height)]
    
    # Group fields by page
    fields_by_page = {}
    for field in fields_data["form_fields"]:
        page_num = field["page_number"]
        if page_num not in fields_by_page:
            fields_by_page[page_num] = []
        fields_by_page[page_num].append(field)
    
    # Process each page
    text_count = 0
    for page_num, page in enumerate(reader.pages, start=1):
        # Add the original page
        writer.add_page(page)
        
        # If there are fields for this page, overlay them
        if page_num in fields_by_page:
            pdf_width, pdf_height = pdf_dimensions[page_num]
            
            # Create an overlay with reportlab
            overlay_buffer = BytesIO()
            overlay_canvas = canvas.Canvas(overlay_buffer, pagesize=(pdf_width, pdf_height))
            
            for field in fields_by_page[page_num]:
                page_info = next(p for p in fields_data["pages"] if p["page_number"] == page_num)
                
                if "pdf_width" in page_info:
                    transformed_entry_box = transform_from_pdf_coords(
                        field["entry_bounding_box"],
                        pdf_height
                    )
                else:
                    image_width = page_info["image_width"]
                    image_height = page_info["image_height"]
                    transformed_entry_box = transform_from_image_coords(
                        field["entry_bounding_box"],
                        image_width, image_height,
                        pdf_width, pdf_height
                    )
                
                if "entry_text" not in field or "text" not in field["entry_text"]:
                    continue
                
                entry_text = field["entry_text"]
                text = entry_text["text"]
                if not text:
                    continue
                
                font_name = entry_text.get("font", "Helvetica")
                font_size = parse_font_size(entry_text.get("font_size", 11), default=11)
                
                # Coordinates: (left, bottom, right, top) in PDF space
                left, bottom, right, top = transformed_entry_box
                
                # Set font and color
                overlay_canvas.setFont(font_name, font_size)
                overlay_canvas.setFillColorRGB(0, 0, 0)  # Black text
                
                # Draw text; reportlab uses bottom-left origin like PDF
                # We need to account for text height
                overlay_canvas.drawString(left + 2, bottom + 2, text)
                
                text_count += 1
                print(
                    f"Added text: {text[:40]}... at ({left:.1f}, {bottom:.1f}) "
                    f"size={font_size}"
                )
            
            overlay_canvas.save()
            
            # Now merge the overlay with the page
            overlay_buffer.seek(0)
            overlay_reader = PdfReader(overlay_buffer)
            overlay_page = overlay_reader.pages[0]
            
            # Merge overlay onto the current page in writer
            current_page = writer.pages[-1]
            current_page.merge_page(overlay_page)
    
    with open(output_pdf_path, "wb") as output:
        writer.write(output)
    
    print(f"Successfully filled PDF form and saved to {output_pdf_path}")
    print(f"Added {text_count} text fields")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Usage: fill_pdf_form_with_annotations.py [input pdf] [fields.json] [output pdf]")
        sys.exit(1)
    input_pdf = sys.argv[1]
    fields_json = sys.argv[2]
    output_pdf = sys.argv[3]
    
    fill_pdf_form(input_pdf, fields_json, output_pdf)