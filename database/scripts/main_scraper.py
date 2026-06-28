import sys
import time
import re
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup


def devanagari_to_latin(s):
    trans = str.maketrans('०१२३४५६७८९', '0123456789')
    return s.translate(trans)


def clean_and_split(text, delimiter_pattern):
    """Split text using regex delimiter pattern and clean each chunk."""
    chunks = re.split(delimiter_pattern, text)
    return [chunk.strip() for chunk in chunks if chunk.strip()]


def parse_verses(text, script):
    if script == 'original':
        marker = "स्वररहितम्"
        delimiter_pattern = r'॥'
        digit_pattern = r'[\d०१२३४५६७८९]+\.[\d०१२३४५६७८९]+\.[\d०१२३४५६७८९]+'
        verse_pattern = rf'(.*?॥\s*({digit_pattern}))'
    elif script == 'roman':
        marker = "svararahitam ."
        delimiter_pattern = r'\.\.'
        digit_pattern = r'\d+\.\d+\.\d+'
        verse_pattern = rf'(.*?\.\.\s*({digit_pattern}))'
    else:
        raise ValueError("Unknown script type")

    # Cut off before marker if exists
    if marker in text:
        text = text.split(marker, 1)[1]
    else:
        print(f"[!] Marker not found for {script}. Using full text.")

    text = re.sub(r'\s+', ' ', text.strip())  # normalize whitespace
    matches = re.findall(verse_pattern, text)

    result = {}

    if matches:
        # Use numbered verses
        for verse, num in matches:
            key = devanagari_to_latin(num.strip()) if script == 'original' else num.strip()
            result[key] = verse.strip()
    else:
        # Fallback: just split by `॥` or `..`
        chunks = clean_and_split(text, delimiter_pattern)
        for i, chunk in enumerate(chunks, 1):
            key = f"chunk_{i:03}"
            result[key] = chunk

    return result


def fetch_script_versions(url):
    options = Options()
    options.headless = True
    driver = webdriver.Firefox(options=options)
    driver.get(url)
    time.sleep(2)

    results = {}

    try:
        # Original (Devanagari)
        pre = driver.find_element(By.ID, "content")
        soup = BeautifulSoup(pre.get_attribute("innerHTML"), "html.parser")
        text = soup.get_text()
        results["original"] = parse_verses(text, script="original")

        # Switch to Readable Roman
        select = Select(driver.find_element(By.ID, "aksharamukhaselect"))
        select.select_by_visible_text("Readable Roman")
        time.sleep(1.5)

        pre = driver.find_element(By.ID, "content")
        soup = BeautifulSoup(pre.get_attribute("innerHTML"), "html.parser")
        text = soup.get_text()
        results["roman"] = parse_verses(text, script="roman")

    finally:
        driver.quit()

    return results


from datetime import datetime
import json

def infer_scripture_info(soup):
    """Attempt to extract scripture/book info from bold or heading tags."""
    candidates = soup.find_all(['b', 'strong', 'h1', 'h2', 'h3'])
    for tag in candidates:
        text = tag.get_text(strip=True)
        if text and len(text.split()) <= 10:  # filter reasonable titles
            return text
    return "NA"


def format_mongo_json(dev_map, rom_map, scripture_name):
    all_keys = sorted(set(dev_map.keys()).union(rom_map.keys()))
    created_at = datetime.utcnow().isoformat() + "Z"
    output = []

    for key in all_keys:
        dev = dev_map.get(key, "").strip()
        rom = rom_map.get(key, "").strip()

        if not dev and not rom:
            continue

        # Attempt to extract a usable number
        if key.startswith("chunk_"):
            verse_number = int(key.split("_")[1])
            chunk_id = f"{scripture_name.lower().replace(' ', '_')}_{verse_number:03}"
        else:
            verse_number = int(re.sub(r'\D', '', key))  # e.g. 2.3.1 -> 231
            chunk_id = f"{scripture_name.lower().replace(' ', '_')}_{key.replace('.', '_')}"

        doc = {
            "scripture_name": scripture_name,
            "book": "NA",  # Placeholder, update logic if structure supports it
            "verse_number": verse_number,
            "sanskrit": dev if dev else "[MISSING]",
            "transliteration": rom if rom else "[MISSING]",
            "chunk_id": chunk_id,
            "created_at": created_at
        }
        output.append(doc)

    return output


def fetch_script_versions_with_metadata(url):
    options = Options()
    options.headless = True
    driver = webdriver.Firefox(options=options)
    driver.get(url)
    time.sleep(2)

    results = {}
    scripture_name = "NA"

    try:
        pre = driver.find_element(By.ID, "content")
        soup = BeautifulSoup(pre.get_attribute("innerHTML"), "html.parser")
        text = soup.get_text()
        scripture_name = infer_scripture_info(soup)
        results["original"] = parse_verses(text, script="original")

        # Switch to Readable Roman
        select = Select(driver.find_element(By.ID, "aksharamukhaselect"))
        select.select_by_visible_text("Readable Roman")
        time.sleep(1.5)

        pre = driver.find_element(By.ID, "content")
        soup = BeautifulSoup(pre.get_attribute("innerHTML"), "html.parser")
        text = soup.get_text()
        results["roman"] = parse_verses(text, script="roman")

    finally:
        driver.quit()

    return results, scripture_name



if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python cry.py <url>")
        sys.exit(1)

    url = sys.argv[1]

    try:
        versions, scripture_name = fetch_script_versions_with_metadata(url)
        dev_map = versions.get("original", {})
        rom_map = versions.get("roman", {})

        mongo_docs = format_mongo_json(dev_map, rom_map, scripture_name)

        # Save output to a file
        with open("output.txt", "w", encoding="utf-8") as f:
            json.dump(mongo_docs, f, ensure_ascii=False, indent=2)

        print("✅ Output saved to output.txt")

    except Exception as e:
        print(f"Error: {e}")

