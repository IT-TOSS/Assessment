from __future__ import annotations

import base64
from pathlib import Path

from openai import OpenAI

from app.config import LMSTUDIO_BASE_URL, LMSTUDIO_API_KEY, MODEL_NAME


def encode_image_to_data_url(image_path: Path) -> str:
    """Read image file and return a data URL suitable for OpenAI-style image input."""
    ext = image_path.suffix.lower().lstrip(".")
    if ext in {"jpg", "jpeg"}:
        mime = "image/jpeg"
    elif ext == "png":
        mime = "image/png"
    elif ext == "webp":
        mime = "image/webp"
    else:
        mime = "image/png"

    data = image_path.read_bytes()
    b64 = base64.b64encode(data).decode("utf-8")
    return f"data:{mime};base64,{b64}"


def create_lmstudio_client() -> OpenAI:
    """Create and return an OpenAI-compatible client for LM Studio."""
    return OpenAI(base_url=LMSTUDIO_BASE_URL, api_key=LMSTUDIO_API_KEY)


def ocr_image(client: OpenAI, image_path: Path) -> str:
    """Send one image to LM Studio model and return extracted text."""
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
    return text


