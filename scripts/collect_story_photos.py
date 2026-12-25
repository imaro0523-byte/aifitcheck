"""Build the local library of real product photos used by story Shorts.

Only photos whose licence allows commercial use and editing without share-alike are kept
(CC0, public domain, CC BY). The credit line for every file is stored next to it.
Wikimedia allows few anonymous requests, so this runs slowly and only when the library needs more.
"""
from __future__ import annotations

import argparse
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIBRARY = ROOT / "shorts-assets" / "photos"
INDEX = LIBRARY / "index.json"
API = "https://commons.wikimedia.org/w/api.php"
AGENT = {"User-Agent": "ShortsPhotoLibrary/1.0 (low-volume image collector)"}
PAUSE_SEC = 10
PER_TOPIC = 14

# topic -> Commons categories ("cat:") or searches. Topics are the vocabulary a story script may ask for.
TOPICS = {
    "broken-phone": ["cat:OnePlus Nord with broken screens", "cat:Cracked LCD", "cracked smartphone screen", "broken iPhone screen", "shattered phone screen"],
    "phone": ["cat:OnePlus 7 Pro", "cat:OnePlus 9 Pro", "cat:Android smartphones", "cat:Smartphones"],
    "phone-inside": ["cat:Disassembled smartphones", "cat:Disassembled mobile phones", "smartphone disassembled mainboard", "smartphone teardown"],
    "rtx-5090": ["GeForce RTX 5090"],
    "rtx-card": ["GeForce RTX 4090", "cat:Nvidia GeForce RTX 3090", "GeForce RTX 3080", "cat:GeForce RTX 2060"],
    "gpu-board": ["cat:Nvidia graphics processing units", "cat:Graphics processing units"],
    "gpu-memory": ["cat:GDDR6 SDRAM", "cat:GDDR3 SDRAM", "cat:DRAM", "cat:Micron Technology", "cat:Computer memory", "GDDR6 memory chip"],
    "ram": ["cat:DDR5 SDRAM", "cat:DDR4 SDRAM", "cat:DIMM", "cat:SO-DIMM", "cat:SDRAM"],
    "ssd": ["cat:Solid-state drives", "cat:M.2", "cat:NVM Express"],
    "mac-mini": ["cat:Mac mini M4", "cat:Mac mini (Apple silicon)"],
    "macbook": ["cat:MacBook Air M4", "cat:MacBook Air M3", "cat:MacBook Air M2", "cat:MacBook Pro (Apple silicon)"],
    "mac-studio": ["cat:Mac Studio"],
    "iphone": ["cat:IPhone 16 Pro", "cat:IPhone 15 Pro"],
    "galaxy": ["cat:Samsung Galaxy S25 Ultra", "cat:Samsung Galaxy S24 Ultra"],
    "raspberry-pi": ["cat:Raspberry Pi 5"],
    "data-center": ["cat:Server rooms", "cat:Blade servers", "cat:Google data centers"],
    "computer-shop": ["cat:Computer shops", "cat:Guang Hua Digital Plaza", "cat:Electronics shops", "cat:Yodobashi Camera", "cat:Best Buy", "cat:Yongsan Electronics Market"],
    "desktop-pc": ["cat:Gaming desktops", "cat:Computer cases", "cat:Desktop computers", "gaming PC inside"],
    "laptop-code": ["cat:Computer programming", "cat:Hackathons", "cat:Source code", "cat:Programmers"],
    "terminal": ["cat:Computer screens", "cat:Terminal emulators", "cat:System administrators", "Linux terminal laptop"],
    "usb-cable": ["cat:USB-C cables", "cat:Ethernet cables", "cat:USB cables"],
    "nvidia-hq": ["cat:Nvidia offices", "cat:Nvidia", "Nvidia booth Computex", "Nvidia Santa Clara"],
    "jensen-huang": ["Jensen Huang"],
    "sam-altman": ["cat:Sam Altman", "Sam Altman"],
    "dario-amodei": ["cat:Dario Amodei"],
    "apple-store": ["cat:Apple Stores in the United States", "cat:Apple Fifth Avenue"],
    "google-office": ["cat:Googleplex", "cat:Google offices"],
    "dollar": ["cat:Stacks of banknotes", "cat:Money of the United States", "cat:Banknotes of the United States", "hundred dollar bills stack"],
    "power-meter": ["cat:Smart meters"],
    "wafer": ["silicon wafer"],
    "chip-factory": ["cat:Semiconductor fabrication plants", "cat:TSMC", "cat:Cleanrooms", "cat:Cleanroom suits"],
    "old-pc": ["cat:IBM PC", "cat:1980s personal computers", "cat:1990s personal computers", "cat:CRT monitors", "cat:Retrocomputing"],
    "gaming-laptop": ["cat:Gaming laptops", "cat:MSI laptops", "cat:Alienware", "cat:Razer laptops"],
    "server-gpu": ["cat:GPGPU", "Nvidia H100", "Nvidia A100", "Nvidia Tesla GPU", "Nvidia DGX", "cat:Supercomputers"],
    "hard-drive": ["cat:Hard disks", "cat:Hard disk components", "cat:Damaged hard disks"],
    "power-socket": ["cat:Power strips", "cat:Circuit breakers", "AC wall electrical outlet plug"],
    "robot": ["cat:Humanoid robots", "cat:Robot arms", "cat:Industrial robots"],
    "smart-glasses": ["cat:Smartglasses", "cat:Google Glass", "cat:Apple Vision Pro", "cat:Virtual reality headsets"],
    "chip-die": ["cat:Integrated circuit dies"],
    "game-console": ["cat:PlayStation 5", "cat:Nintendo Switch", "cat:Xbox Series X", "cat:Handheld game consoles"],
    "cooling-fan": ["cat:Computer cooling fans", "cat:Computer cooling", "cat:Watercooling (computer)"],
    "soldering": ["cat:Soldering irons", "cat:Electronics repair", "cat:Soldering"],
    "warehouse": ["cat:Warehouses", "cat:Pallets", "cat:Cardboard boxes"],
    "headset": ["cat:Gaming headsets", "cat:Wireless headphones", "cat:AirPods Max", "cat:Headphones"],
}
FREE = re.compile(r"^(cc0|public domain|pd\b|cc by \d)", re.I)


def plain(html: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html or "")).strip()


def usable(info: dict) -> bool:
    meta = info.get("extmetadata", {})
    licence = meta.get("LicenseShortName", {}).get("value", "")
    w, h = info.get("width", 0), info.get("height", 0)
    if not FREE.match(licence) or min(w, h) < 900 or max(w, h) / max(1, min(w, h)) > 2.2:
        return False
    if licence.lower().startswith("cc by") and len(plain(meta.get("Artist", {}).get("value", ""))) < 2:
        return False
    return True


def fetch(url: str, tries: int = 6) -> bytes:
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as exc:
            wait = int(exc.headers.get("retry-after") or 0)
            if exc.code != 429 or attempt == tries - 1 or wait > 60:  # full-size originals are held back for ten minutes
                raise
            time.sleep(max(PAUSE_SEC * (attempt + 2), wait))
    raise RuntimeError("unreachable")


def find(source: str) -> list[dict]:
    if source.startswith("cat:"):
        pick = {"generator": "categorymembers", "gcmtitle": f"Category:{source[4:]}", "gcmtype": "file", "gcmlimit": 50}
    else:
        pick = {"generator": "search", "gsrnamespace": 6, "gsrlimit": 50, "gsrsearch": f"{source} filetype:bitmap"}
    params = {
        "action": "query", "format": "json", **pick, "prop": "imageinfo", "iiprop": "url|size|extmetadata",
        "iiextmetadatafilter": "LicenseShortName|Artist", "iiurlwidth": 1920,
    }
    for attempt in range(4):
        answer = json.loads(fetch(f"{API}?{urllib.parse.urlencode(params)}"))
        if "error" not in answer:  # a busy search server answers 200 with an error inside
            pages = answer.get("query", {}).get("pages", {})
            return sorted(pages.values(), key=lambda p: p.get("index", 0))
        time.sleep(PAUSE_SEC * (attempt + 2))
    raise RuntimeError(answer["error"].get("code"))


def load_index() -> dict:
    return json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {}


def add_photo(topic: str, entry: dict, first: bool = False) -> None:
    index = load_index()  # read again: another run may have added photos meanwhile
    index.setdefault(topic, []).insert(0 if first else len(index[topic]) if topic in index else 0, entry)
    tmp = INDEX.with_suffix(".tmp")
    tmp.write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(INDEX)


def collect(topics: list[str]) -> None:
    LIBRARY.mkdir(parents=True, exist_ok=True)
    for topic in topics:
        have = {p["title"] for p in load_index().get(topic, [])}
        good = sum(not p.get("skip") for p in load_index().get(topic, []))
        for query in TOPICS[topic]:
            if good >= PER_TOPIC:
                break
            try:
                pages = find(query)
            except Exception as exc:
                print(f"{topic}: search failed ({exc})", flush=True)
                continue
            time.sleep(PAUSE_SEC)
            for page in pages:
                info = (page.get("imageinfo") or [{}])[0]
                if good >= PER_TOPIC or page["title"] in have or page["title"].endswith(".svg") or not usable(info):
                    continue
                name = f"{topic}-{page['pageid']}.jpg"
                try:
                    (LIBRARY / name).write_bytes(fetch(info.get("thumburl") or info["url"]))
                except Exception as exc:
                    print(f"{topic}: {page['title']} failed ({exc})", flush=True)
                    continue
                meta = info["extmetadata"]
                add_photo(topic, {
                    "file": name, "title": page["title"], "page": info.get("descriptionurl", ""),
                    "licence": meta["LicenseShortName"]["value"], "author": plain(meta.get("Artist", {}).get("value", ""))[:80],
                })
                have.add(page["title"])
                good += 1
                time.sleep(1.5)
        print(f"{topic}: {good} photos", flush=True)


# Scenes free photo sites lack. Generic objects only: never a real person, brand claim or news event.
GENERATED = {
    "broken-phone": [
        "two old black foldable phones with badly cracked inner screens lying open on a cluttered wooden desk",
        "a hand holding a smartphone whose screen is shattered into a spider web of cracks, kitchen table behind",
        "a drawer full of old broken smartphones with cracked glass, seen from above",
    ],
    "phone-inside": [
        "a smartphone with its back cover removed showing the battery and mainboard, small screwdrivers beside it",
        "two opened smartphones without back covers side by side, each wired to a small ethernet adapter with short network cables",
    ],
}


def generate(topic: str) -> None:
    """Paid (about 45 won an image), so it runs only when asked and every image is kept for reuse."""
    import base64
    import os

    import render_shorts as rs

    for n, scene in enumerate(GENERATED[topic]):
        name = f"{topic}-gen{n}.jpg"
        if (LIBRARY / name).exists():
            continue
        prompt = (f"Casual phone photo: {scene}. Ordinary indoor light, slightly imperfect framing, realistic wear and dust, "
                  "true-to-life colours. Not a render, no glow, no neon, no text, no logos, no watermark.")
        body = json.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {
            "responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "1:1", "imageSize": "1K"}}}).encode()
        req = urllib.request.Request(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-3:generateContent", data=body,
            headers={"Content-Type": "application/json", "x-goog-api-key": os.environ["GEMINI_API_KEY"]})
        with urllib.request.urlopen(req, timeout=90) as r:
            parts = json.loads(r.read())["candidates"][0]["content"]["parts"]
        data = next(p["inlineData"]["data"] for p in parts if p.get("inlineData"))
        (LIBRARY / name).write_bytes(base64.b64decode(data))
        add_photo(topic, {"file": name, "title": scene, "page": "", "licence": "generated", "author": ""}, first=True)
        usage = rs.load_veo_usage()
        usage["nb3Count"] = int(usage.get("nb3Count", 0)) + 1
        rs.save_veo_usage(usage)
        print(f"generated {name}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("topics", nargs="*", help="topics to fill (default: all)")
    ap.add_argument("--generate", choices=list(GENERATED), help="make the missing generic scenes for one topic (paid)")
    args = ap.parse_args()
    if args.generate:
        generate(args.generate)
    else:
        collect(args.topics or list(TOPICS))
