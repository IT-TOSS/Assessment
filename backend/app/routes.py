from __future__ import annotations

from typing import List, Tuple
from pathlib import Path

from flask import Blueprint, jsonify, request

from app.services.pdf_service import save_pdf, convert_pdf_to_images
from app.services.ocr_service import create_lmstudio_client, ocr_image
from app.services.db_service import ensure_table_exists, store_texts_in_db


pdf_bp = Blueprint("pdf", __name__)


@pdf_bp.route("/upload-pdf", methods=["POST"])
def upload_pdf():
    """
    Accept a PDF file, convert it to images, OCR each image, and
    store (file_name, text) into MySQL database.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file part in request"}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No selected file"}), 400

    try:
        ensure_table_exists()

        pdf_path: Path = save_pdf(file)

        image_paths = convert_pdf_to_images(pdf_path)
        if not image_paths:
            return jsonify({"error": "No images generated from PDF"}), 500

        client = create_lmstudio_client()

        db_records: List[Tuple[str, str]] = []
        page_results = []

        for img_path in image_paths:
            text = ocr_image(client, img_path)
            db_records.append((img_path.name, text))
            page_results.append(
                {
                    "image_file": img_path.name,
                    "text_preview": text[:200],
                }
            )

        inserted = store_texts_in_db(db_records)

        return jsonify(
            {
                "message": "PDF processed successfully",
                "pdf_file": pdf_path.name,
                "pages_processed": len(image_paths),
                "rows_inserted": inserted,
                "pages": page_results,
            }
        )
    except Exception as exc:
        # For debugging; in production you might not want to expose details
        return jsonify({"error": str(exc)}), 500



