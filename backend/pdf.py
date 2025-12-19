from pdf2image import convert_from_path
import os

PDF_PATH = "test_page.pdf"
POPPLER_PATH = r"C:\poppler\Library\bin"
OUTPUT_DIR = "images"
DPI = 300   # 🔥 Best balance

os.makedirs(OUTPUT_DIR, exist_ok=True)

page = 1

while True:
    try:
        images = convert_from_path(
            PDF_PATH,
            dpi=DPI,
            first_page=page,
            last_page=page,
            fmt="png",
            poppler_path=POPPLER_PATH
        )

        if not images:
            break

        images[0].save(f"{OUTPUT_DIR}/page_{page}.png", "PNG")
        print(f"✅ Page {page} converted")

        page += 1

    except Exception:
        print("🎉 All pages converted")
        break
