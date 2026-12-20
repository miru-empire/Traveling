import json
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PHOTO_DIR = ROOT / "assets" / "photos"
UA = "TravelingApp/1.0 (local itinerary preview; educational use)"

PAGES = {
    "motomachi-park": [("ja", "元町公園 (函館市)"), ("ja", "函館市旧イギリス領事館")],
    "aoyagicho": [("ja", "函館駅")],
    "bear-park": [("ja", "のぼりべつクマ牧場")],
    "noboribetsu-market": [("ja", "登別温泉")],
    "okunoyu": [("ja", "地獄谷 (登別市)")],
    "ukimido": [("commons", "Ukimido Lake Toya")],
    "sapporo-market": [("ja", "二条市場")],
    "shiroi-koibito": [("ja", "白い恋人パーク"), ("en", "Shiroi Koibito Park")],
    "drift-ice": [("ja", "オホーツク流氷館"), ("ja", "流氷")],
    "aurora": [("ja", "おーろら (砕氷船)"), ("ja", "網走港")],
    "sounkyo": [("ja", "層雲峡温泉"), ("ja", "層雲峡")],
    "asahiyama": [("ja", "旭山動物園"), ("en", "Asahiyama Zoo")],
    "shikisai": [("ja", "四季彩の丘")],
    "blue-pond": [("ja", "青い池 (美瑛町)"), ("en", "Blue Pond (Aoiike)")],
    "shirahige": [("ja", "白ひげの滝"), ("en", "Shirahige Falls")],
    "ningle": [("ja", "ニングルテラス")],
    "rinyu": [("commons", "Otaru fish market"), ("ja", "小樽運河")],
    "sakaimachi": [("ja", "小樽オルゴール堂"), ("commons", "Sakaimachi Otaru")],
    "usuzan-ropeway": [("ja", "有珠山ロープウェイ")],
}

REJECT = ("montage", "collage", "map", "logo", "icon", "flag", "locator")


def get(url, timeout=45):
    req = urllib.request.Request(
        url,
        headers={"User-Agent": UA, "Accept": "application/json,image/*"},
    )
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except urllib.error.HTTPError as exc:
            if exc.code != 429 or attempt == 4:
                raise
            wait = 8 * (attempt + 1)
            print("WAIT", wait, url[:80])
            time.sleep(wait)
    return b""


def thumb_url(source):
    if not source or "/wikipedia/commons/" not in source or "/thumb/" in source:
        return source
    # https://upload.wikimedia.org/wikipedia/commons/4/40/File.jpg
    marker = "/wikipedia/commons/"
    head, tail = source.split(marker, 1)
    name = tail.split("/")[-1].split("?")[0]
    return f"{head}{marker}thumb/{tail.split('?')[0]}/1280px-{name}"


def wiki_image(lang, title):
    url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title)
    data = json.loads(get(url).decode("utf-8"))
    image = data.get("originalimage") or data.get("thumbnail") or {}
    source = image.get("source")
    return source, data.get("title")


def commons_image(query):
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": 6,
        "gsrlimit": 6,
        "prop": "imageinfo",
        "iiprop": "url|mime",
        "iiurlwidth": 1280,
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = json.loads(get(url).decode("utf-8"))
    pages = (data.get("query") or {}).get("pages") or {}
    for page in sorted(pages.values(), key=lambda item: item.get("index", 99)):
        title = (page.get("title") or "").lower()
        if any(bad in title for bad in REJECT):
            continue
        info = (page.get("imageinfo") or [None])[0]
        if not info:
            continue
        if (info.get("mime") or "") not in ("image/jpeg", "image/png", "image/webp"):
            continue
        return info.get("thumburl") or info.get("url"), page.get("title")
    return None, None


def save(key, url):
    dest = PHOTO_DIR / f"{key}.jpg"
    data = get(thumb_url(url) or url, timeout=60)
    if len(data) < 8000:
        data = get(url, timeout=60)
    dest.write_bytes(data)
    return dest.stat().st_size


def main():
    for key, pages in PAGES.items():
        saved = False
        for lang, title in pages:
            try:
                if lang == "commons":
                    url, resolved = commons_image(title)
                else:
                    url, resolved = wiki_image(lang, title)
                print("HIT", key, lang, resolved, url)
                if not url or any(bad in url.lower() for bad in REJECT):
                    time.sleep(1.6)
                    continue
                size = save(key, url)
                print("SAVED", key, size)
                if size > 8000:
                    saved = True
                    break
            except Exception as exc:
                print("FAIL", key, lang, title, exc)
            time.sleep(1.8)
        if not saved:
            print("MISS", key)
        time.sleep(1.2)


if __name__ == "__main__":
    main()
