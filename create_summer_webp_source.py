from pathlib import Path
from PIL import Image

folder = Path("assets/images/summer")

files = {
    "Добро пожаловать.jpg": "01.webp",
    "Приехали.png": "02.webp",
    "Сруб.png": "03.webp",
    "Баня.jpg": "04.webp",
    "Чан.png": "05.webp",
}

for source_name, target_name in files.items():
    source = folder / source_name
    target = folder / target_name

    if not source.exists():
        print(f"НЕТ ФАЙЛА: {source}")
        continue

    with Image.open(source) as img:
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGB")

        img.save(
            target,
            "WEBP",
            quality=85,
            method=6
        )

    print(f"OK: {source_name} -> {target_name}")

print("\nГотово!")