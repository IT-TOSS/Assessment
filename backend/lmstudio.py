from __future__ import annotations

import base64
from pathlib import Path

from openai import OpenAI


# LM Studio server configuration
LMSTUDIO_BASE_URL = "http://192.168.1.11:1234/v1"  # note the /v1
LMSTUDIO_API_KEY = "lm-studio"  # LM Studio accepts any non-empty key
MODEL_NAME = "google/gemma-3-4b"

# Folders (change these if you want)
IMAGES_DIR = Path("images")  # folder with your input images
OUTPUT_DIR = Path("texts")   # folder where .txt files will be saved


def encode_image_to_data_url(image_path: Path) -> str:
    """Read image file and return a data URL suitable for OpenAI-style image input."""
    # Guess MIME type from extension (very simple mapping)
    ext = image_path.suffix.lower().lstrip(".")
    if ext in {"jpg", "jpeg"}:
        mime = "image/jpeg"
    elif ext == "png":
        mime = "image/png"
    elif ext == "webp":
        mime = "image/webp"
    else:
        # Default
        mime = "image/png"

    data = image_path.read_bytes()
    b64 = base64.b64encode(data).decode("utf-8")
    return f"data:{mime};base64,{b64}"


def get_image_files(directory: Path) -> list[Path]:
    """Return a list of image files in the directory (non-recursive)."""
    exts = {".png", ".jpg", ".jpeg", ".webp", ".bmp"}
    return sorted(
        [p for p in directory.iterdir() if p.is_file() and p.suffix.lower() in exts]
    )


def process_image(client: OpenAI, image_path: Path, output_path: Path) -> None:
    """Send one image to LM Studio model and save the extracted text to a file."""
    data_url = encode_image_to_data_url(image_path)

    messages = [
        {
            "role": "system",
            "content": "You are an OCR assistant. Extract all readable text from the image and return only that text, line by line.",
        },
        {
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": "Extract all readable text from this image. Return only the plain text.",
                },
                {
                    "type": "image_url",
                    "image_url": {"url": data_url},
                },
            ],
        },
    ]

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=messages,
        max_tokens=2048,
    )

    text = response.choices[0].message.content or ""
    output_path.write_text(text, encoding="utf-8")
    print(f"Processed: {image_path.name} -> {output_path.name}")


def main() -> None:
    # Create client for LM Studio (OpenAI-compatible)
    client = OpenAI(base_url=LMSTUDIO_BASE_URL, api_key=LMSTUDIO_API_KEY)

    if not IMAGES_DIR.exists():
        raise SystemExit(f"Images folder not found: {IMAGES_DIR.resolve()}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    images = get_image_files(IMAGES_DIR)
    if not images:
        raise SystemExit(f"No images found in folder: {IMAGES_DIR.resolve()}")

    for img in images:
        out_file = OUTPUT_DIR / f"{img.stem}.txt"
        process_image(client, img, out_file)

    print("All images processed.")


if __name__ == "__main__":
    main()
