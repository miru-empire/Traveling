import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTO_DIR = os.path.join(ROOT, "assets", "places")
UA = "TravelingApp/1.0 (local itinerary builder; educational use)"

TARGETS = {
    "aoyagicho": ["Hakodate Park", "函館公園"],
    "asahiyama": ["Asahiyama Zoo", "旭山動物園"],
    "aurora-icebreaker": ["Aurora icebreaker Abashiri", "おーろら号"],
    "ningle-terrace": ["Ningle Terrace", "ニングルテラス"],
    "otaru-market": ["Otaru Sankaku Market", "小樽三角市場"],
    "sakaimachi": ["Sakaimachi Street Otaru", "堺町通り 小樽"],
    "sounkyo-ice": ["Sounkyo Ice Fall Festival", "層雲峡温泉氷瀑まつり"],
    "ukimido": ["Ukimido Toyako", "浮見堂 洞爺湖"],
}


def request(url, retries=6):
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as res:
                return res.read()
        except urllib.error.HTTPError as exc:
            last = exc
            if exc.code in (429, 503):
                time.sleep(3 * (attempt + 1))
                continue
            raise
        except Exception as exc:
            last = exc
            time.sleep(2 * (attempt + 1))
    raise last


def commons_search(query):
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
    data = json.loads(request(url).decode("utf-8"))
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        info = (page.get("imageinfo") or [None])[0]
        if not info:
            continue
        mime = info.get("mime") or ""
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        thumb = info.get("thumburl") or info.get("url")
        if thumb:
            return thumb, page.get("title")
    return None


def wiki_thumb(title):
    for lang in ("ja", "en"):
        params = {
            "action": "query",
            "format": "json",
            "titles": title,
            "prop": "pageimages",
            "piprop": "thumbnail",
            "pithumbsize": 1200,
            "redirects": 1,
        }
        url = "https://%s.wikipedia.org/w/api.php?%s" % (lang, urllib.parse.urlencode(params))
        data = json.loads(request(url).decode("utf-8"))
        pages = (data.get("query") or {}).get("pages") or {}
        for page in pages.values():
            thumb = (page.get("thumbnail") or {}).get("source")
            if thumb:
                return thumb, lang + ":" + page.get("title", title)
        time.sleep(1.2)
    return None


def main():
    os.makedirs(PHOTO_DIR, exist_ok=True)
    for slug, queries in TARGETS.items():
        dest = os.path.join(PHOTO_DIR, slug + ".jpg")
        hit = None
        for query in queries:
            hit = wiki_thumb(query) or commons_search(query)
            time.sleep(1.4)
            if hit:
                break
        if not hit:
            print(slug, "missing", flush=True)
            continue
        raw = request(hit[0])
        with open(dest, "wb") as fh:
            fh.write(raw)
        print(slug, hit[1], len(raw), flush=True)
        time.sleep(1.4)


if __name__ == "__main__":
    main()
