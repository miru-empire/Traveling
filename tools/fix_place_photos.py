import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "places"
UA = "TravelingApp/1.0 (local itinerary preview; educational use)"

FILES = {
    "ningle-terrace.jpg": "130503 Ningle Terrace Furano Hokkaido Japan01s3.jpg",
    "sakaimachi.jpg": "Sakaimachi street Otaru Hokkaido09n.jpg",
    "aurora-icebreaker.jpg": "Icebreaker Aurora on drift ice at Sea of Okhost.jpg",
    "sounkyo-ice.jpg": "Souunkyouhyoubakumatsuri.jpg",
    "hakodate-airport.jpg": "Hakodate Airport Hokkaido Japan05s3.jpg",
    "oyunuma-footbath.jpg": "Oyunuma River Natural Footbath.jpg",
    "okunoyu.jpg": "Mt.Hiyoriyama.jpg",
    "noboribetsu-market.jpg": "Town of noboribetu hot spring - panoramio.jpg",
    "date-jidaimura.jpg": "Noboribetsu Date Jidaimura.jpg",
    "sairo.jpg": "Nakajima from north of Lake Toya／ 洞爺湖北側から中島を望む - panoramio.jpg",
    "lake-toya.jpg": "130921 Toyako Onsen Toyako Hokkaido Japan00s.jpg",
}


def download(name, commons_name):
    dest = OUT / name
    url = (
        "https://commons.wikimedia.org/wiki/Special:FilePath/"
        + urllib.parse.quote(commons_name)
        + "?width=1400"
    )
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/*"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as res:
                data = res.read()
            if len(data) < 8000:
                raise RuntimeError("too small: " + str(len(data)))
            dest.write_bytes(data)
            print("SAVED", name, len(data))
            return True
        except Exception as exc:
            wait = 6 * (attempt + 1)
            print("RETRY", name, exc, "wait", wait)
            time.sleep(wait)
    print("FAIL", name)
    return False


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, commons_name in FILES.items():
        download(name, commons_name)
        time.sleep(2)


if __name__ == "__main__":
    main()
