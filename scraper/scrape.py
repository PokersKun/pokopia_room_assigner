#!/usr/bin/env python3
"""Scrape Pokopia Pokemon data from wiki HTML and sprite CSS."""

import json
import re
import sys
import urllib.parse
from pathlib import Path

HTML_FILE = "/tmp/pokopia_wiki.html"
CSS_FILE = "/tmp/msp.css"
OUTPUT_FILE = Path(__file__).parent.parent / "data" / "pokemon.json"

SPRITE_SHEET_URL = "https://media.52poke.com/wiki/6/64/MSP_Home.webp?v=20260310"

TIME_HEADERS = ["dawn", "day", "dusk", "night"]
TIME_LABELS = {"dawn": "清晨", "day": "白天", "dusk": "黄昏", "night": "夜晚"}
WEATHER_HEADERS = ["sunny", "cloudy", "rainy"]
WEATHER_LABELS = {"sunny": "晴朗", "cloudy": "阴天", "rainy": "下雨"}

TIME_ICON_URLS = {
    "dawn": "https://s1.52poke.com/wiki/thumb/7/74/%E6%97%B6%E9%97%B4_%E6%B8%85%E6%99%A8_Pokopia.png/30px-%E6%97%B6%E9%97%B4_%E6%B8%85%E6%99%A8_Pokopia.png",
    "day": "https://s1.52poke.com/wiki/thumb/9/95/%E6%97%B6%E9%97%B4_%E7%99%BD%E5%A4%A9_Pokopia.png/30px-%E6%97%B6%E9%97%B4_%E7%99%BD%E5%A4%A9_Pokopia.png",
    "dusk": "https://s1.52poke.com/wiki/thumb/6/60/%E6%97%B6%E9%97%B4_%E9%BB%84%E6%98%8F_Pokopia.png/30px-%E6%97%B6%E9%97%B4_%E9%BB%84%E6%98%8F_Pokopia.png",
    "night": "https://s1.52poke.com/wiki/thumb/e/e5/%E6%97%B6%E9%97%B4_%E5%A4%9C%E6%99%9A_Pokopia.png/30px-%E6%97%B6%E9%97%B4_%E5%A4%9C%E6%99%9A_Pokopia.png",
}
WEATHER_ICON_URLS = {
    "sunny": "https://s1.52poke.com/wiki/thumb/0/0d/%E5%A4%A9%E6%B0%94_%E6%99%B4%E6%9C%97_Pokopia.png/30px-%E5%A4%A9%E6%B0%94_%E6%99%B4%E6%9C%97_Pokopia.png",
    "cloudy": "https://s1.52poke.com/wiki/thumb/4/40/%E5%A4%A9%E6%B0%94_%E9%98%B4%E5%A4%A9_Pokopia.png/30px-%E5%A4%A9%E6%B0%94_%E9%98%B4%E5%A4%A9_Pokopia.png",
    "rainy": "https://s1.52poke.com/wiki/thumb/6/64/%E5%A4%A9%E6%B0%94_%E4%B8%8B%E9%9B%A8_Pokopia.png/30px-%E5%A4%A9%E6%B0%94_%E4%B8%8B%E9%9B%A8_Pokopia.png",
}


def parse_sprite_css(css_file):
    """Parse sprite CSS to build ID -> background-position mapping."""
    with open(css_file, "r", encoding="utf-8") as f:
        css = f.read()
    positions = {}
    for match in re.finditer(r"\.sprite-icon-(\w+)(?:,\.sprite-icon-(\w+))?\{background-position:([^}]+)\}", css):
        pos = match.group(3).strip()
        for g in [1, 2]:
            if match.group(g):
                positions[match.group(g)] = pos
    return positions


def fix_url(url):
    """Ensure URL has https: prefix."""
    if url.startswith("//"):
        return "https:" + url
    return url


def parse_table(table_html, sprite_positions, is_extra=False):
    """Parse a wiki table and extract Pokemon data."""
    rows = re.findall(r"<tr[^>]*>(.*?)</tr>", table_html, re.DOTALL)
    pokemon_list = []

    for row in rows[2:]:  # Skip 2 header rows
        cells = re.findall(r"<td[^>]*>(.*?)</td>", row, re.DOTALL)
        if len(cells) < 12:
            continue

        pokopia_num = re.sub(r"<[^>]+>", "", cells[0]).strip()
        national_num = re.sub(r"<[^>]+>", "", cells[1]).strip()

        # Sprite class
        sprite_match = re.search(r'sprite-icon-(\w+)', cells[2])
        sprite_class = sprite_match.group(1) if sprite_match else national_num
        sprite_pos = sprite_positions.get(sprite_class, "0 0")

        # Name
        name_match = re.search(r'>([^<]+)</a>', cells[3])
        name = name_match.group(1).strip() if name_match else ""

        # Locations - extract img src and text pairs
        locations = []
        loc_cell = cells[4]
        loc_imgs = re.findall(r'<img\s+src="([^"]+)"', loc_cell)
        loc_texts = re.findall(r'title="栖息地列表">([^<]+)</a>', loc_cell)
        for i, text in enumerate(loc_texts):
            icon_url = fix_url(loc_imgs[i]) if i < len(loc_imgs) else ""
            locations.append({"name": text.strip(), "icon_url": icon_url})

        # Time columns (4): dawn, day, dusk, night
        time_data = {}
        for t_idx, t_key in enumerate(TIME_HEADERS):
            cell_content = cells[5 + t_idx]
            time_data[t_key] = "✓" in cell_content

        # Weather columns (3): sunny, cloudy, rainy
        weather_data = {}
        for w_idx, w_key in enumerate(WEATHER_HEADERS):
            cell_content = cells[9 + w_idx]
            weather_data[w_key] = "✓" in cell_content

        # Specialty
        spec_cell = cells[12] if len(cells) > 12 else ""
        spec_imgs = re.findall(r'<img\s+src="([^"]+)"', spec_cell)
        spec_texts = re.findall(r'<span>([^<]+)</span>', spec_cell)
        specialties = []
        for i, text in enumerate(spec_texts):
            icon_url = fix_url(spec_imgs[i]) if i < len(spec_imgs) else ""
            specialties.append({"name": text.strip(), "icon_url": icon_url})

        pokemon_list.append({
            "id": f"{'E' if is_extra else ''}{pokopia_num}",
            "pokopia_num": pokopia_num,
            "national_dex": national_num,
            "sprite_class": sprite_class,
            "sprite_pos": sprite_pos,
            "name": name,
            "locations": locations,
            "time": time_data,
            "weather": weather_data,
            "specialties": specialties,
            "is_extra": is_extra,
        })

    return pokemon_list


def main():
    with open(HTML_FILE, "r", encoding="utf-8") as f:
        html = f.read()

    sprite_positions = parse_sprite_css(CSS_FILE)

    # Find tables
    tables = re.findall(r"<table[^>]*>(.*?)</table>", html, re.DOTALL)

    all_pokemon = []
    # Main table (index 1)
    all_pokemon.extend(parse_table(tables[1], sprite_positions, is_extra=False))
    # Extra table (index 2)
    all_pokemon.extend(parse_table(tables[2], sprite_positions, is_extra=True))

    # Collect enums
    all_locations = sorted(set(loc["name"] for p in all_pokemon for loc in p["locations"] if loc["name"]))
    all_specialties = sorted(set(s["name"] for p in all_pokemon for s in p["specialties"] if s["name"]))

    # Location icon mapping
    location_icons = {}
    for p in all_pokemon:
        for loc in p["locations"]:
            if loc["name"] and loc["icon_url"]:
                location_icons[loc["name"]] = loc["icon_url"]

    # Specialty icon mapping
    specialty_icons = {}
    for p in all_pokemon:
        for s in p["specialties"]:
            if s["name"] and s["icon_url"]:
                specialty_icons[s["name"]] = s["icon_url"]

    output = {
        "meta": {
            "source": "https://wiki.52poke.com/wiki/宝可梦列表（Pokopia）",
            "sprite_sheet_url": SPRITE_SHEET_URL,
            "sprite_size": 56,
            "sprite_cols": 40,
            "time_icon_urls": TIME_ICON_URLS,
            "weather_icon_urls": WEATHER_ICON_URLS,
            "time_labels": TIME_LABELS,
            "weather_labels": WEATHER_LABELS,
        },
        "pokemon": all_pokemon,
        "enums": {
            "locations": all_locations,
            "specialties": all_specialties,
            "location_icons": location_icons,
            "specialty_icons": specialty_icons,
        },
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"Scraped {len(all_pokemon)} Pokemon ({len([p for p in all_pokemon if not p['is_extra']])} main + {len([p for p in all_pokemon if p['is_extra']])} extra)")
    print(f"Locations: {len(all_locations)}, Specialties: {len(all_specialties)}")
    print(f"Output: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
