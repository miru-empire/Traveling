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

# Force a fresh download for these keys even if a file already exists.
FORCE = {
    "aoyagicho",
    "bear-park",
    "noboribetsu-market",
    "okunoyu",
    "oyunuma-lookout",
    "ukimido",
    "toya-windsor",
    "ams-tower",
    "motomachi-park",
}

QUERIES = {
    "aoyagicho": "Hakodate Station building",
    "motomachi-park": "Motomachi Park Hakodate",
    "bear-park": "Noboribetsu Bear Park",
    "noboribetsu-market": "Noboribetsu Onsen street",
    "okunoyu": "Noboribetsu Onsen",
    "oyunuma-lookout": "Oyunuma Noboribetsu",
    "ukimido": "Ukimido Lake Toya pavilion",
    "toya-windsor": "Windsor Hotel Toya",
    "ams-tower": "Nakajima Park Sapporo",
    "garaku": "soup curry Sapporo",
    "sapporo-market": "Nijo Market Sapporo",
    "shiroi-koibito": "Shiroi Koibito Park",
    "odori": "Odori Park Sapporo snow",
    "tv-tower": "Sapporo TV Tower",
    "tanukikoji": "Tanukikoji Shopping Street",
    "drift-ice": "Okhotsk Ryu-hyo Museum",
    "aurora": "Aurora icebreaker Abashiri",
    "sounkyo": "Sounkyo Ice Fall Festival",
    "asahiyama": "Asahiyama Zoo",
    "shikisai": "Shikisai no oka Biei",
    "blue-pond": "Shirogane Blue Pond",
    "shirahige": "Shirahige Falls Biei",
    "ningle": "Ningle Terrace Furano",
    "rinyu": "Otaru fish market",
    "sakaimachi": "Sakaimachi Street Otaru",
    "music-box": "Otaru Music Box Museum",
}

FALLBACK_WIKI = {
    "aoyagicho": ("en", "Hakodate Station"),
    "motomachi-park": ("en", "Hakodate"),
    "bear-park": ("en", "Noboribetsu"),
    "noboribetsu-market": ("ja", "登別温泉"),
    "okunoyu": ("ja", "登別温泉"),
    "oyunuma-lookout": ("en", "Oyunuma"),
    "ukimido": ("en", "Lake Tōya"),
    "toya-windsor": ("en", "Tōyako Onsen"),
    "ams-tower": ("en", "Nakajima Park"),
    "garaku": ("en", "Soup curry"),
    "sapporo-market": ("en", "Sapporo"),
    "shiroi-koibito": ("en", "Shiroi Koibito Park"),
    "odori": ("en", "Odori Park"),
    "tv-tower": ("en", "Sapporo TV Tower"),
    "tanukikoji": ("en", "Tanukikoji"),
    "drift-ice": ("en", "Drift ice"),
    "aurora": ("en", "Abashiri"),
    "sounkyo": ("en", "Sōunkyō Onsen"),
    "asahiyama": ("en", "Asahiyama Zoo"),
    "shikisai": ("en", "Biei, Hokkaido"),
    "blue-pond": ("en", "Blue Pond (Aoiike)"),
    "shirahige": ("en", "Shirahige Falls"),
    "ningle": ("en", "Furano, Hokkaido"),
    "rinyu": ("en", "Otaru"),
    "sakaimachi": ("en", "Otaru"),
    "music-box": ("en", "Otaru"),
}

GEOCODE = {
    "hakodate-airport": "函館空港",
    "aoyagicho": "北海道函館市青柳町20-1",
    "daimon-yokocho": "函館大門横丁",
    "hakodate-morning-market": "函館朝市",
    "goryokaku": "五稜郭公園",
    "motomachi-park": "函館元町公園",
    "hachimanzaka": "八幡坂 函館",
    "kanemori": "金森赤レンガ倉庫",
    "mt-hakodate": "函館山ロープウェイ山麓駅",
    "toyako-onsen": "洞爺湖温泉",
    "showa-shinzan": "昭和新山",
    "usuzan-ropeway": "有珠山ロープウェイ",
    "bear-park": "のぼりべつクマ牧場",
    "ukimido": "洞爺湖 浮見堂",
    "sairo": "サイロ展望台 洞爺湖",
    "toya-windsor": "ザ・ウィンザーホテル洞爺",
    "date-jidaimura": "登別伊達時代村",
    "noboribetsu-market": "登別温泉 湯の滝通り",
    "oyunuma-footbath": "大湯沼川 天然足湯",
    "okunoyu": "登別温泉 奥の湯",
    "oyunuma-lookout": "大湯沼 展望台",
    "garaku": "スープカレー GARAKU 札幌本店",
    "ams-tower": "札幌市中央区南9条西4丁目3-1",
    "sapporo-market": "二条市場 札幌",
    "hokkaido-jingu": "北海道神宮",
    "shiroi-koibito": "白い恋人パーク",
    "odori": "大通公園 札幌",
    "tv-tower": "さっぽろテレビ塔",
    "tanukikoji": "狸小路商店街",
    "drift-ice": "オホーツク流氷館",
    "aurora": "網走流氷観光砕氷船おーろら",
    "sounkyo": "層雲峡温泉",
    "asahiyama": "旭山動物園",
    "shikisai": "四季彩の丘",
    "blue-pond": "白金青い池",
    "shirahige": "白ひげの滝",
    "ningle": "ニングルテラス",
    "rinyu": "鱗友朝市 小樽",
    "otaru-canal": "小樽運河",
    "sakaimachi": "小樽 堺町通り",
    "music-box": "小樽オルゴール堂 本館",
    "tenguyama": "小樽天狗山ロープウエイ",
    "new-chitose": "新千歳空港",
}


def request(url, timeout=40):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(6):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as res:
                return res.read()
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 503) or attempt == 5:
                raise
            time.sleep(2.5 * (attempt + 1))
    return b""


def fetch_json(url):
    return json.loads(request(url).decode("utf-8"))


def commons_thumb(query):
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrsearch": query,
        "gsrnamespace": 6,
        "gsrlimit": 8,
        "prop": "imageinfo",
        "iiprop": "url|mime|size",
        "iiurlwidth": 1400,
    }
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params)
    data = fetch_json(url)
    pages = (data.get("query") or {}).get("pages") or {}
    ranked = sorted(pages.values(), key=lambda page: page.get("index", 99))
    for page in ranked:
        info = (page.get("imageinfo") or [None])[0]
        if not info:
            continue
        if (info.get("mime") or "") not in ("image/jpeg", "image/png", "image/webp"):
            continue
        title = (page.get("title") or "").lower()
        if any(bad in title for bad in (".svg", "logo", "icon", "map of", "location map")):
            continue
        return info.get("thumburl") or info.get("url"), page.get("title")
    return None, None


def wiki_thumb(lang, title):
    params = {
        "action": "query",
        "format": "json",
        "prop": "pageimages",
        "piprop": "thumbnail",
        "pithumbsize": 1400,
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


def download_photos():
    log = {}
    for key, query in QUERIES.items():
        dest = PHOTO_DIR / f"{key}.jpg"
        if dest.exists() and dest.stat().st_size > 8000 and key not in FORCE:
            print("SKIP", key)
            continue
        url, title = None, None
        try:
            url, title = commons_thumb(query)
            time.sleep(1.0)
            if not url and key in FALLBACK_WIKI:
                lang, wiki_title = FALLBACK_WIKI[key]
                url = wiki_thumb(lang, wiki_title)
                title = wiki_title
                time.sleep(0.8)
            if not url:
                print("MISS", key)
                continue
            dest.write_bytes(request(url))
            if dest.stat().st_size < 4000:
                dest.unlink(missing_ok=True)
                print("SMALL", key)
                continue
            log[key] = {"query": query, "title": title, "bytes": dest.stat().st_size}
            print("OK", key, dest.stat().st_size, title)
        except Exception as exc:
            print("FAIL", key, exc)
        time.sleep(0.8)
    (PHOTO_DIR / "fetch-log.json").write_text(
        json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def geocode():
    found = {}
    for key, query in GEOCODE.items():
        params = {
            "q": query,
            "format": "json",
            "limit": 1,
            "countrycodes": "jp",
        }
        url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
        try:
            rows = fetch_json(url)
            if rows:
                found[key] = {
                    "lat": float(rows[0]["lat"]),
                    "lng": float(rows[0]["lon"]),
                    "label": rows[0].get("display_name", ""),
                }
                print("GEO", key, found[key]["lat"], found[key]["lng"])
            else:
                print("GEO-MISS", key, query)
        except Exception as exc:
            print("GEO-FAIL", key, exc)
        time.sleep(1.05)
    out = ROOT / "assets" / "photos" / "coords.json"
    out.write_text(json.dumps(found, ensure_ascii=False, indent=2), encoding="utf-8")
    print("GEO-DONE", len(found), "/", len(GEOCODE))


if __name__ == "__main__":
    download_photos()
    geocode()
