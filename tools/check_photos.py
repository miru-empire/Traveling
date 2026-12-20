from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
text = (root / "js" / "data.js").read_text(encoding="utf-8")
photos = re.findall(r'photo: "([^"]+)"', text)
missing = [p for p in photos if not (root / p).exists()]
print("photos", len(photos), "missing", missing)
places = re.findall(r'place: "([^"]+)"', text)
print("stops", len(places), "unique", len(set(places)))
