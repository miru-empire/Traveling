import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTO_DIR = os.path.join(ROOT, "assets", "places")
UA = "TravelingApp/1.0 (local itinerary builder; educational use)"

# Prefer Japanese Wikipedia lead images, then English.
PAGES = {
    "hero-hokkaido": [("ja", "函館山"), ("en", "Mount Hakodate")],
    "hakodate-airport": [("ja", "函館空港"), ("en", "Hakodate Airport")],
    "aoyagicho": [("ja", "函館市"), ("en", "Hakodate")],
    "daimon-yokocho": [("ja", "大門横丁"), ("ja", "函館市大門")],
    "hakodate-morning-market": [("ja", "函館朝市"), ("en", "Hakodate Morning Market")],
    "goryokaku": [("ja", "五稜郭"), ("en", "Goryōkaku")],
    "motomachi-park": [("ja", "元町公園 (函館市)"), ("ja", "函館市元町")],
    "hachimanzaka": [("ja", "八幡坂"), ("ja", "函館市元町")],
    "kanemori": [("ja", "金森赤レンガ倉庫"), ("en", "Kanemori Red Brick Warehouse")],
    "mt-hakodate": [("ja", "函館山"), ("en", "Mount Hakodate")],
    "lake-toya": [("ja", "洞爺湖"), ("en", "Lake Tōya")],
    "showa-shinzan": [("ja", "昭和新山"), ("en", "Shōwa-shinzan")],
    "usuzan-ropeway": [("ja", "有珠山ロープウェイ"), ("ja", "有珠山")],
    "bear-park": [("ja", "のぼりべつクマ牧場"), ("ja", "昭和新山")],
    "ukimido": [("ja", "洞爺湖"), ("en", "Lake Tōya")],
    "sairo": [("ja", "サイロ展望台"), ("ja", "洞爺湖")],
    "windsor-toya": [("ja", "洞爺湖温泉"), ("ja", "洞爺湖")],
    "date-jidaimura": [("ja", "登別伊達時代村"), ("en", "Date Jidaimura")],
    "noboribetsu-market": [("ja", "登別温泉"), ("en", "Noboribetsu")],
    "oyunuma-footbath": [("ja", "大湯沼"), ("ja", "登別温泉")],
    "okunoyu": [("ja", "奥の湯"), ("ja", "登別温泉")],
    "oyunuma-lookout": [("ja", "大湯沼"), ("ja", "登別温泉")],
    "garaku": [("ja", "スープカレー"), ("en", "Soup curry")],
    "ams-tower": [("ja", "札幌市"), ("en", "Sapporo")],
    "nijo-market": [("ja", "二条市場"), ("en", "Nijo Market")],
    "hokkaido-shrine": [("ja", "北海道神宮"), ("en", "Hokkaido Shrine")],
    "shiroi-koibito": [("ja", "白い恋人パーク"), ("en", "Shiroi Koibito Park")],
    "odori-park": [("ja", "大通公園"), ("en", "Odori Park")],
    "tv-tower": [("ja", "さっぽろテレビ塔"), ("en", "Sapporo TV Tower")],
    "tanukikoji": [("ja", "狸小路商店街"), ("en", "Tanukikoji")],
    "drift-ice-museum": [("ja", "オホーツク流氷館"), ("ja", "流氷")],
    "aurora-icebreaker": [("ja", "おーろら (砕氷船)"), ("ja", "網走市")],
    "sounkyo-ice": [("ja", "層雲峡温泉氷瀑まつり"), ("ja", "層雲峡温泉")],
    "asahiyama": [("ja", "旭山動物園"), ("en", "Asahiyama Zoo")],
    "shikisai": [("ja", "四季彩の丘"), ("en", "Shikisai-no-oka")],
    "blue-pond": [("ja", "青い池"), ("en", "Blue Pond (Aoiike)")],
    "shirahige": [("ja", "白ひげの滝"), ("en", "Shirahige Falls")],
    "ningle-terrace": [("ja", "ニングルテラス"), ("en", "Ningle Terrace")],
    "otaru-market": [("ja", "小樽市"), ("ja", "三角市場")],
    "otaru-canal": [("ja", "小樽運河"), ("en", "Otaru Canal")],
    "sakaimachi": [("ja", "堺町通り"), ("ja", "小樽市")],
    "music-box": [("ja", "小樽オルゴール堂"), ("ja", "堺町通り")],
    "tenguyama": [("ja", "小樽天狗山"), ("en", "Mount Tengu (Otaru)")],
    "new-chitose": [("ja", "新千歳空港"), ("en", "New Chitose Airport")],
}

REPLACE = {
    "hokkaido-shrine",
    "okunoyu",
    "aoyagicho",
}


def request(url, retries=5):
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=40) as res:
                return res.read()
        except urllib.error.HTTPError as exc:
            last = exc
            if exc.code == 429:
                time.sleep(2.5 * (attempt + 1))
                continue
            raise
        except Exception as exc:
            last = exc
            time.sleep(1.5 * (attempt + 1))
    raise last


def wiki_thumb(lang, title):
    params = {
        "action": "query",
        "format": "json",
        "titles": title,
        "prop": "pageimages",
        "piprop": "thumbnail|name",
        "pithumbsize": 1200,
        "redirects": 1,
    }
    url = "https://%s.wikipedia.org/w/api.php?%s" % (lang, urllib.parse.urlencode(params))
    data = json.loads(request(url).decode("utf-8"))
    pages = (data.get("query") or {}).get("pages") or {}
    for page in pages.values():
        thumb = (page.get("thumbnail") or {}).get("source")
        if thumb:
            return thumb, page.get("title")
    return None


def save_place(slug, pages):
    dest = os.path.join(PHOTO_DIR, slug + ".jpg")
    if slug not in REPLACE and os.path.exists(dest) and os.path.getsize(dest) > 8000:
        return "exists"
    for lang, title in pages:
        hit = wiki_thumb(lang, title)
        time.sleep(0.8)
        if not hit:
            continue
        raw = request(hit[0])
        ext = ".png" if hit[0].lower().endswith(".png") else ".jpg"
        dest = os.path.join(PHOTO_DIR, slug + ext)
        with open(dest, "wb") as fh:
            fh.write(raw)
        # normalize to jpg name expected by app if png
        if ext == ".png":
            jpg = os.path.join(PHOTO_DIR, slug + ".jpg")
            with open(jpg, "wb") as fh:
                fh.write(raw)
        return lang + ":" + hit[1]
    return "missing"


def main():
    os.makedirs(PHOTO_DIR, exist_ok=True)
    report = {}
    for slug, pages in PAGES.items():
        try:
            report[slug] = save_place(slug, pages)
        except Exception as exc:
            report[slug] = "error: " + str(exc)
        print(slug, report[slug], flush=True)
        time.sleep(0.6)
    with open(os.path.join(PHOTO_DIR, "sources.json"), "w", encoding="utf-8") as fh:
        json.dump(report, fh, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
