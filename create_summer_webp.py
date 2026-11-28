from pathlib import Path
from PIL import Image

source = Path("public_html/assets/images/summer")

files = {
    "Добро пожаловать.jpg": "01.webp",
    "Приехали.png": "02.webp",
    "Сруб.png": "03.webp",
    "Баня.jpg": "04.webp",
    "Чан.png": "05.webp",
}

for old_name, new_name in files.items():
    old_file = source / old_name
    new_file = source / new_name

    if not old_file.exists():
        print(f"НЕТ ФАЙЛА: {old_file}")
        continue

    try:
        with Image.open(old_file) as img:
            img.save(new_file, "WEBP", quality=85, method=6)

        print(f"OK: {old_name} -> {new_name}")

    except Exception as e:
        print(f"ОШИБКА: {old_name}: {e}")

print("\nГотово.")