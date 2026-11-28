from pathlib import Path
import shutil

html = Path("public_html/index.html")
backup = Path("public_html/index.before_media_fix.html")

# Дополнительная резервная копия
shutil.copy2(html, backup)

text = html.read_text(encoding="utf-8")

replacements = {
    "assets/images/contacts/route-map.png": "assets/images/contacts/route-map.webp",
    "assets/images/hero/hero.webp": "assets/images/hero/hero.jpg",
    "assets/images/rooms/01.jpg": "assets/images/rooms/1.webp",
    "assets/images/rooms/02.png": "assets/images/rooms/2.webp",
    "assets/images/rooms/03.png": "assets/images/rooms/3.webp",
    "assets/images/rooms/04.png": "assets/images/rooms/4.webp",
    "assets/images/rooms/05.png": "assets/images/rooms/5.webp",
    "assets/videos/winter/img-0915.mp4": "assets/videos/Rooms/img-0915.mp4",
}

for old, new in replacements.items():
    if old in text:
        print(f"OK: {old} -> {new}")
        text = text.replace(old, new)
    else:
        print(f"НЕ НАЙДЕНО: {old}")

html.write_text(text, encoding="utf-8")

print()
print("Готово.")
print(f"Резервная копия: {backup}")