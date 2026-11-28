from pathlib import Path
import shutil

html = Path("public_html/index.html")

backup = Path("public_html/index.before_remaining_media_fix.html")
shutil.copy2(html, backup)

text = html.read_text(encoding="utf-8")

replacements = {
    # Зимняя картинка
    "assets/images/hero/hero-winter.png":
        "assets/images/hero/06-snow-bg.png",

    # Летнее фоновое видео
    "assets/videos/summer/leto.mp4":
        "assets/videos/summer/Лето.MOV",

    # Видео горной воды
    "assets/videos/summer/leto1.mp4":
        "assets/videos/summer/kupanie.mp4",

    # Зимнее фоновое видео
    "assets/videos/winter/img-0881.mp4":
        "assets/videos/winter/Зима.mp4",

    # Второе зимнее видео
    "assets/videos/summer/pool.mp4":
        "assets/videos/winter/НочьКупание.MOV",
}

for old, new in replacements.items():
    if old in text:
        print(f"OK: {old} -> {new}")
        text = text.replace(old, new)
    else:
        print(f"НЕ НАЙДЕНО: {old}")

html.write_text(text, encoding="utf-8")

print("\nГотово!")
print(f"Резервная копия: {backup}")