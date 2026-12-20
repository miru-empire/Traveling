import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PHOTO_DIR = ROOT / "assets" / "photos"
PHOTO_DIR.mkdir(parents=True, exist_ok=True)

UA = "TravelingApp/1.0 (local itinerary preview; educational use)"

# Wikipedia page titles used to pull a representative photo for each stop.
PAGES = {
    "hero": ("en", "Mount Hakodate"),
    "hakodate-airport": ("en", "Hakodate Airport"),
    "aoyagicho": ("en", "Hakodate"),
    "daimon-yokocho": ("ja", "大門横丁"),
    "hakodate-morning-market": ("en", "Hakodate"),
    "goryokaku": ("en", "Goryōkaku"),
    "motomachi": ("en", "Hakodate"),
    "hachimanzaka": ("en", "Hakodate"),
    "kanemori": ("en", "Kanemori Red Brick Warehouse"),
    "mt-hakodate": ("en", "Mount Hakodate"),
    "toyako": ("en", "Lake Tōya"),
    "showa-shinzan": ("en", "Shōwa-shinzan"),
    "usuzan": ("en", "Mount Usu"),
    "bear-park": ("en", "Noboribetsu"),
    "ukimido": ("en", "Lake Tōya"),
    "sairo": ("en", "Lake Tōya"),
    "windsor": ("en", "Tōyako Onsen"),
    "date-jidaimura": ("en", "Noboribetsu"),
    "noboribetsu-market": ("en", "Noboribetsu"),
    "footbath": ("en", "Noboribetsu"),
    "okunoyu": ("ja", "登別温泉"),
    "oyunuma": ("en", "Oyunuma"),
    "garaku": ("en", "Soup curry"),
    "ams-tower": ("en", "Nakajima Park"),
    "sapporo-market": ("en", "Sapporo"),
    "hokkaido-jingu": ("en", "Hokkaido Shrine"),
    "shiroi-koibito": ("en", "Shiroi Koibito Park"),
    "odori": ("en", "Odori Park"),
    "tv-tower": ("en", "Sapporo TV Tower"),
    "tanukikoji": ("en", "Tanukikoji"),
    "drift-ice-museum": ("en", "Drift ice"),
    "aurora": ("en", "Abashiri"),
    "sounkyo": ("en", "Sōunkyō Onsen"),
    "asahiyama": ("en", "Asahiyama Zoo"),
    "shikisai": ("en", "Biei, Hokkaido"),
    "blue-pond": ("en", "Blue Pond (Aoiike)"),
    "shirahige": ("en", "Shirahige Falls"),
    "ningle": ("en", "Furano, Hokkaido"),
    "rinyu": ("en", "Otaru"),
    "otaru-canal": ("en", "Otaru Canal"),
    "sakaimachi": ("en", "Otaru"),
    "music-box": ("en", "Otaru"),
    "tenguyama": ("en", "Otaru"),
    "new-chitose": ("en", "New Chitose Airport"),
}

# Prefer more specific Commons searches when Wikipedia lead images are too generic.
SEARCH = {
    "daimon-yokocho": "Hakodate Daimon Yokocho",
    "hakodate-morning-market": "Hakodate Morning Market",
    "motomachi": "Motomachi Hakodate church",
    "hachimanzaka": "Hachimanzaka Hakodate",
    "kanemori": "Kanemori Red Brick Warehouse",
    "usuzan": "Usuzan Ropeway",
    "ukimido": "Ukimido Lake Toya",
    "date-jidaimura": "Noboribetsu Date Jidaimura",
    "oyunuma": "Oyunuma Noboribetsu",
    "hokkaido-jingu": "Hokkaido Jingu",
    "shiroi-koibito": "Shiroi Koibito Park",
    "tv-tower": "Sapporo TV Tower",
    "tanukikoji": "Tanukikoji Shopping Street",
    "aurora": "Aurora icebreaker Abashiri",
    "sounkyo": "Sounkyo Ice Fall Festival",
    "asahiyama": "Asahiyama Zoo penguin",
    "blue-pond": "Shirogane Blue Pond",
    "shirahige": "Shirahige Falls Biei",
    "otaru-canal": "Otaru Canal",
    "new-chitose": "New Chitose Airport",
    "goryokaku": "Goryokaku star fort",
    "showa-shinzan": "Showa-shinzan",
    "toyako": "Lake Toya Hokkaido",
}


def request(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(7):
        try:
            with urllib.request.urlopen(req, timeout=40) as res:
                return res.read()
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 503) or attempt == 6:
                raise
            time.sleep(3 * (attempt + 1))
    return b""


def fetch_json(url):
    return json.loads(request(url).decode("utf-8"))


def wiki_thumb(lang, title):
    params = {
        "action": "query",
        "format": "json",
        "prop": "pageimages",
        "piprop": "thumbnail",
        "pithumbsize": 1200,
        "titles": title,
        "redirects": 1,
    }
    url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = fetch_json(url)
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        thumb = (page.get("thumbnail") or {}).get("source")
        if thumb:
            return thumb
    return None


def commons_thumb(query):
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": 6,
        "gsrlimit": 6,
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": 1200,
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = fetch_json(url)
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        info = (page.get("imageinfo") or [None])[0]
        if not info:
            continue
        if (info.get("mime") or "") not in ("image/jpeg", "image/png", "image/webp"):
            continue
        return info.get("thumburl") or info.get("url")
    return None


def main():
    manifest = {}
    for key, (lang, title) in PAGES.items():
        dest = PHOTO_DIR / f"{key}.jpg"
        if dest.exists() and dest.stat().st_size > 8000:
            manifest[key] = f"assets/photos/{key}.jpg"
            print("SKIP", key)
            continue
        url = None
        try:
            if key in SEARCH:
                url = commons_thumb(SEARCH[key])
                time.sleep(1.2)
            if not url:
                url = wiki_thumb(lang, title)
                time.sleep(1.0)
            if not url:
                print("MISS", key)
                continue
            dest.write_bytes(request(url))
            if dest.stat().st_size < 4000:
                dest.unlink(missing_ok=True)
                print("SMALL", key)
                continue
            manifest[key] = f"assets/photos/{key}.jpg"
            print("OK", key, dest.stat().st_size)
        except Exception as exc:
            print("FAIL", key, exc)
        time.sleep(1.1)
    (PHOTO_DIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("DONE", len(list(PHOTO_DIR.glob('*.jpg'))), "/", len(PAGES))


if __name__ == "__main__":
    main()
