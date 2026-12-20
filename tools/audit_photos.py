from pathlib import Path
import hashlib
import re

root = Path(__file__).resolve().parents[1]
places = root / "assets" / "places"
files = sorted(places.glob("*.jpg"))
print("jpg count", len(files))
hashes = {}
for f in files:
    digest = hashlib.md5(f.read_bytes()).hexdigest()
    hashes.setdefault(digest, []).append(f.name)
    print(f"{f.name:32} {f.stat().st_size:8} {digest[:10]}")
print("--- duplicates ---")
for digest, names in hashes.items():
    if len(names) > 1:
        print(digest, names)
text = (root / "js" / "data.js").read_text(encoding="utf-8")
photos = re.findall(r'photo: "([^"]+)"', text)
print("photo refs", len(photos), "unique", len(set(photos)))
print("missing", [p for p in sorted(set(photos)) if not (root / p).exists()])
