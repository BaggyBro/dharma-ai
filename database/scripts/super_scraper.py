import sys
import time
import re
import json
from datetime import datetime
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import Select, WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
from sentence_transformers import SentenceTransformer
from pymongo import MongoClient

# Load multilingual embedding model
model = SentenceTransformer("distiluse-base-multilingual-cased-v2")

# MongoDB connection
client = MongoClient("mongodb+srv://anuraagbagal02:4jEDM1k417yWCqa4@dharmacluster.ga7cipc.mongodb.net/?retryWrites=true&w=majority&appName=DharmaCluster")
db = client["dharma"]
collection = db["verses"]

BASE_URL = "https://sanskritdocuments.org"

def devanagari_to_latin(s):
    trans = str.maketrans('०१२३४५६७८९', '0123456789')
    return s.translate(trans)

def clean_and_split(text, delimiter_pattern):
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

    if marker in text:
        text = text.split(marker, 1)[1]
    else:
        print(f"[!] Marker not found for {script}. Using full text.")

    text = re.sub(r'\s+', ' ', text.strip())
    matches = re.findall(verse_pattern, text)

    result = {}

    if matches:
        for verse, num in matches:
            key = devanagari_to_latin(num.strip()) if script == 'original' else num.strip()
            result[key] = verse.strip()
    else:
        chunks = clean_and_split(text, delimiter_pattern)
        for i, chunk in enumerate(chunks, 1):
            key = f"chunk_{i:03}"
            result[key] = chunk

    return result

def infer_scripture_info(soup):
    for tag in soup.find_all(['b', 'strong', 'h1', 'h2', 'h3']):
        text = tag.get_text(strip=True)
        if text and len(text.split()) <= 10:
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

        if key.startswith("chunk_"):
            verse_number = int(key.split("_")[1])
            chunk_id = f"{scripture_name.lower().replace(' ', '_')}_{verse_number:03}"
        else:
            verse_number = int(re.sub(r'\D', '', key))
            chunk_id = f"{scripture_name.lower().replace(' ', '_')}_{key.replace('.', '_')}"

        # Create embedding from Sanskrit + Transliteration
        combined_text = f"{dev} {rom}".strip()
        embedding = model.encode(combined_text).tolist()

        doc = {
            "scripture_name": scripture_name,
            "book": "NA",
            "verse_number": verse_number,
            "sanskrit": dev if dev else "[MISSING]",
            "transliteration": rom if rom else "[MISSING]",
            "chunk_id": chunk_id,
            "created_at": created_at,
            "embedding": embedding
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

        select = Select(driver.find_element(By.ID, "aksharamukhaselect"))
        select.select_by_visible_text("Readable Roman")

        WebDriverWait(driver, 10).until(
            lambda d: re.search(r'[a-zA-Z]', d.find_element(By.ID, "content").text)
        )
        time.sleep(0.5)

        pre = driver.find_element(By.ID, "content")
        soup = BeautifulSoup(pre.get_attribute("innerHTML"), "html.parser")
        text = soup.get_text()
        results["roman"] = parse_verses(text, script="roman")

    finally:
        driver.quit()

    return results, scripture_name

def read_links_from_file(filename):
    with open(filename, "r", encoding="utf-8") as f:
        links = [line.strip() for line in f if line.strip().startswith(BASE_URL)]
    return links

def confirm(prompt="Is this output okay? (yes/no): "):
    while True:
        ans = input(prompt).strip().lower()
        if ans in ("yes", "y"):
            return True
        elif ans in ("no", "n"):
            return False
        else:
            print("Please type 'yes' or 'no'.")

def record_link_status(output_file, link, status):
    with open(output_file, "a", encoding="utf-8") as f:
        f.write(f"{link} - {status}\n")

def process_url(url, output_file):
    while True:
        try:
            versions, scripture_name = fetch_script_versions_with_metadata(url)
            dev_map = versions.get("original", {})
            rom_map = versions.get("roman", {})
            mongo_docs = format_mongo_json(dev_map, rom_map, scripture_name)

            print(json.dumps(mongo_docs, ensure_ascii=False, indent=2))

            is_suspicious = any(
                doc["sanskrit"] == doc["transliteration"] for doc in mongo_docs
            )

            if is_suspicious:
                print(f"[!] Transliteration looks suspicious for {url}.")

            user_ok = confirm("Is this output okay? (y/n): ")
            if user_ok:
                collection.insert_many(mongo_docs)
                record_link_status(output_file, url, "y")
                print("✅ Inserted into MongoDB.")
                break
            else:
                retry = input("↩ Retry this link? (y/n): ").strip().lower()
                if retry == "y":
                    continue
                record_link_status(output_file, url, "n")
                print("[⏭️] Skipping to next.")
                break

        except Exception as e:
            print(f"[❌ ERROR] {e}")
            retry = input("Retry this link? (y/n): ").lower()
            if retry == "y":
                continue
            record_link_status(output_file, url, "n")
            break

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python process_links.py <links.txt>")
        sys.exit(1)

    links_file = sys.argv[1]
    links = read_links_from_file(links_file)
    output_file = links_file + ".marked.txt"

    for idx, url in enumerate(links, 1):
        print(f"\n[{idx}/{len(links)}] Processing: {url}")
        process_url(url, output_file)
