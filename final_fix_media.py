from pathlib import Path
import shutil

html = Path("public_html/index.html")
backup = Path("public_html/index.before_final_media_fix.html")

# Резервная копия
shutil.copy2(html, backup)

text = html.read_text(encoding="utf-8")

replacements = {
    # Контакты
    "assets/images/contacts/route-map.png":
        "assets/images/contacts/route-map.webp",

    # Hero
    "assets/images/hero/hero.webp":
        "assets/images/hero/hero.jpg",

    "assets/images/hero/hero-winter.png":
        "assets/images/hero/06-snow-bg.png",

    # Номера
    "assets/images/rooms/01.jpg":
        "assets/images/rooms/1.webp",

    "assets/images/rooms/02.png":
        "assets/images/rooms/2.webp",

    "assets/images/rooms/03.png":
        "assets/images/rooms/3.webp",

    "assets/images/rooms/04.png":
        "assets/images/rooms/4.webp",

    "assets/images/rooms/05.png":
        "assets/images/rooms/5.webp",

    # Лето
    "assets/images/summer/01.jpg":
        "assets/images/summer/01.webp",

    "assets/images/summer/02.jpg":
        "assets/images/summer/02.webp",

    "assets/images/summer/03.jpg":
        "assets/images/summer/03.webp",

    "assets/images/summer/04.jpg":
        "assets/images/summer/04.webp",

    "assets/images/summer/05.jpg":
        "assets/images/summer/05.webp",

    # Видео лето
    "assets/videos/summer/leto.mp4":
        "assets/videos/summer/Лето.MOV",

    "assets/videos/summer/leto1.mp4":
        "assets/videos/summer/kupanie.mp4",

    # Видео зима
    "assets/videos/winter/img-0881.mp4":
        "assets/videos/winter/Зима.mp4",

    "assets/videos/winter/img-0915.mp4":
        "assets/videos/Rooms/img-0915.mp4",

    # Купание
    "assets/videos/summer/pool.mp4":
        "assets/videos/winter/НочьКупание.MOV",
}

changed = 0

for old, new in replacements.items():
    if old in text:
        text = text.replace(old, new)
        print(f"OK: {old} -> {new}")
        changed += 1
    else:
        print(f"Уже исправлено или не найдено: {old}")

html.write_text(text, encoding="utf-8")

print()
print("=" * 50)
print(f"Готово. Исправлено ссылок: {changed}")
print(f"Резервная копия: {backup}")
print("=" * 50)