from pathlib import Path
import shutil

html = Path("public_html/index.html")
backup = Path("public_html/index.before_summer_fix.html")

shutil.copy2(html, backup)

text = html.read_text(encoding="utf-8")

replacements = {
    "assets/images/summer/01.jpg": "assets/images/summer/01.webp",
    "assets/images/summer/02.jpg": "assets/images/summer/02.webp",
    "assets/images/summer/03.jpg": "assets/images/summer/03.webp",
    "assets/images/summer/04.jpg": "assets/images/summer/04.webp",
    "assets/images/summer/05.jpg": "assets/images/summer/05.webp",
}

for old, new in replacements.items():
    if old in text:
        text = text.replace(old, new)
        print(f"OK: {old} -> {new}")
    else:
        print(f"НЕ НАЙДЕНО: {old}")

html.write_text(text, encoding="utf-8")

print()
print("Готово.")
print(f"Резервная копия: {backup}")