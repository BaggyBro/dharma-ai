import sys
import requests
from bs4 import BeautifulSoup

def scrape(url):
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                      "AppleWebKit/537.36 (KHTML, like Gecko) "
                      "Chrome/122.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Referer": "https://www.google.com",
        "Connection": "keep-alive"
    }

    resp = requests.get(url, headers=headers)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, "html.parser")

    pre = soup.find("pre", {"class": "vedic"})
    if not pre:
        print("No <pre class='vedic'> block found.")
        return []

    lines = [line.strip() for line in pre.get_text().splitlines() if line.strip()]

    try:
        split_index = lines.index("स्वररहितम् ।")
    except ValueError:
        print("Could not find 'स्वररहितम् ।' marker.")
        return []

    post_marker_lines = lines[split_index + 1:]

    # Now group every two lines as one verse
    verses = []
    for i in range(0, len(post_marker_lines), 2):
        try:
            line1 = post_marker_lines[i]
            line2 = post_marker_lines[i + 1]
            full = f"{line1} {line2}"
        except IndexError:
            full = post_marker_lines[i]  # If odd number, take single line

        verses.append({
            "verse_number": len(verses) + 1,
            "text": full
        })

    return verses

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python try.py <url>")
        sys.exit(1)

    url = sys.argv[1]
    verses = scrape(url)

    for v in verses:
        print(f"{v['verse_number']:02}: {v['text']}")
