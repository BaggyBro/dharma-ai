import sys
import requests
from bs4 import BeautifulSoup

BASE_URL = "https://sanskritdocuments.org"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0 Safari/537.36"
}

def extract_html_links(url):
    try:
        response = requests.get(url, headers=HEADERS)
        response.raise_for_status()
    except Exception as e:
        print(f"[ERROR] Failed to fetch URL: {e}")
        sys.exit(1)

    soup = BeautifulSoup(response.text, "html.parser")
    html_links = []

    for a in soup.find_all("a", href=True):
        href = a["href"]
        if href.endswith(".html"):
            full_url = BASE_URL + href if href.startswith("/") else href
            html_links.append(full_url)

    return sorted(set(html_links))

def save_links(links, filename="links_gita.txt"):
    with open(filename, "w", encoding="utf-8") as f:
        for link in links:
            f.write(link + "\n")
    print(f"✅ Saved {len(links)} .html links to {filename}")

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python extract_links.py <URL>")
        sys.exit(1)

    url = sys.argv[1]
    html_links = extract_html_links(url)
    save_links(html_links)
