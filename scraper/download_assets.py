#!/usr/bin/env python3
"""Download all image assets locally."""

import json
import os
import re
import urllib.request
import urllib.parse
from pathlib import Path

BASE = Path(__file__).parent.parent
DATA_FILE = BASE / "data" / "pokemon.json"
ASSETS_DIR = BASE / "assets"

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"


def download(url, dest):
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            dest.write_bytes(resp.read())
    except Exception as e:
        print(f"  FAIL: {url} -> {e}")


def url_to_filename(url):
    """Extract a clean filename from URL."""
    path = urllib.parse.unquote(urllib.parse.urlparse(url).path)
    return Path(path).name


def main():
    with open(DATA_FILE) as f:
        data = json.load(f)

    # 1. Sprite sheet
    sprite_url = data["meta"]["sprite_sheet_url"]
    sprite_dest = ASSETS_DIR / "sprite_home.webp"
    print(f"Downloading sprite sheet...")
    download(sprite_url, sprite_dest)

    # 2. Time icons
    for key, url in data["meta"]["time_icon_urls"].items():
        dest = ASSETS_DIR / "icons" / "time" / f"{key}.png"
        print(f"Time icon: {key}")
        download(url, dest)

    # 3. Weather icons
    for key, url in data["meta"]["weather_icon_urls"].items():
        dest = ASSETS_DIR / "icons" / "weather" / f"{key}.png"
        print(f"Weather icon: {key}")
        download(url, dest)

    # 4. Location icons (deduplicate)
    loc_urls = {}
    for p in data["pokemon"]:
        for loc in p["locations"]:
            if loc["icon_url"] and loc["name"] not in loc_urls:
                loc_urls[loc["name"]] = loc["icon_url"]

    for name, url in loc_urls.items():
        fname = url_to_filename(url)
        dest = ASSETS_DIR / "icons" / "locations" / fname
        print(f"Location: {name} -> {fname}")
        download(url, dest)

    # 5. Specialty icons (deduplicate)
    spec_urls = {}
    for p in data["pokemon"]:
        for s in p["specialties"]:
            if s["icon_url"] and s["name"] not in spec_urls:
                spec_urls[s["name"]] = s["icon_url"]

    for name, url in spec_urls.items():
        fname = url_to_filename(url)
        dest = ASSETS_DIR / "icons" / "specialties" / fname
        print(f"Specialty: {name} -> {fname}")
        download(url, dest)

    # 6. Generate local path mapping and update data
    print("\nGenerating local path mapping...")

    # Build mappings
    loc_path_map = {}
    for name, url in loc_urls.items():
        fname = url_to_filename(url)
        loc_path_map[url] = f"assets/icons/locations/{fname}"

    spec_path_map = {}
    for name, url in spec_urls.items():
        fname = url_to_filename(url)
        spec_path_map[url] = f"assets/icons/specialties/{fname}"

    # Update data
    data["meta"]["sprite_sheet_url"] = "assets/sprite_home.webp"
    data["meta"]["time_icon_urls"] = {k: f"assets/icons/time/{k}.png" for k in data["meta"]["time_icon_urls"]}
    data["meta"]["weather_icon_urls"] = {k: f"assets/icons/weather/{k}.png" for k in data["meta"]["weather_icon_urls"]}

    for p in data["pokemon"]:
        for loc in p["locations"]:
            if loc["icon_url"] in loc_path_map:
                loc["icon_url"] = loc_path_map[loc["icon_url"]]
        for s in p["specialties"]:
            if s["icon_url"] in spec_path_map:
                s["icon_url"] = spec_path_map[s["icon_url"]]

    # Also update enums
    for name in data["enums"]["location_icons"]:
        url = data["enums"]["location_icons"][name]
        if url in loc_path_map:
            data["enums"]["location_icons"][name] = loc_path_map[url]
    for name in data["enums"]["specialty_icons"]:
        url = data["enums"]["specialty_icons"][name]
        if url in spec_path_map:
            data["enums"]["specialty_icons"][name] = spec_path_map[url]

    # Save updated data
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    # Regenerate data.js
    js_content = "const POKEMON_DATA = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n"
    with open(BASE / "js" / "data.js", "w", encoding="utf-8") as f:
        f.write(js_content)

    print(f"\nDone! Downloaded {len(loc_urls) + len(spec_urls) + 7 + 1} assets")


if __name__ == "__main__":
    main()
