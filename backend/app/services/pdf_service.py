from __future__ import annotations

from pathlib import Path
from typing import List

from pdf2image import convert_from_path

from app.config import UPLOADS_DIR, IMAGES_DIR, POPPLER_PATH, DPI


def save_pdf(file_storage) -> Path:
    """Save uploaded PDF and return its path."""
    filename = file_storage.filename or "uploaded.pdf"
    save_path = UPLOADS_DIR / filename
    file_storage.save(save_path)
    return save_path


def convert_pdf_to_images(pdf_path: Path) -> List[Path]:
    """Convert a PDF file to images and return list of image paths.

    Also prints each generated image file name and the total count
    to the console (useful for debugging / monitoring).
    """
    images = convert_from_path(
        str(pdf_path),
        dpi=DPI,
        fmt="png",
        poppler_path=POPPLER_PATH,
    )

    image_paths: List[Path] = []
    base_name = pdf_path.stem

    for idx, img in enumerate(images, start=1):
        out_path = IMAGES_DIR / f"{base_name}_page_{idx}.png"
        img.save(out_path, "PNG")
        image_paths.append(out_path)
        # Console log each image file name
        print(f"Converted page {idx} -> {out_path.name}")

    # Console log total count
    print(f"Total images created from '{pdf_path.name}': {len(image_paths)}")

    return image_paths


