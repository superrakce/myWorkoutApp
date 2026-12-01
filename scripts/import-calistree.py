"""Import Calistree's public catalogs without downloading its images or videos."""
import argparse
import json
import re
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from html import unescape
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

SITE = "https://calistree.app"
OUTPUT = Path(__file__).resolve().parents[1] / "src" / "data"
LINK = re.compile(r'<a href="(/[^"]+)">(.*?)</a>', re.S)
TAGS = re.compile(r"<[^>]+>")
REQUEST_LOCK = threading.Lock()
next_request = 0.0


def plain(html):
    return " ".join(unescape(TAGS.sub(" ", html)).split())


def links(html, prefix):
    return [(unescape(path), plain(label)) for path, label in LINK.findall(html) if path.startswith(prefix)]


def sections(html):
    headings = re.split(r"<h2>\s*([^<]+?)\s*</h2>", html)
    return dict(zip(headings[1::2], headings[2::2]))


def html_list(html):
    return [plain(item) for item in re.findall(r"<li>(.*?)</li>", html, re.S)]


def graph(html):
    raw = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    return {item["@type"]: item for item in json.loads(raw[1])["@graph"]} if raw else {}


def load(path, cache):
    global next_request
    file = cache / (path.strip("/").replace("/", "_") + ".html")
    if file.exists():
        return file.read_text(encoding="utf-8")
    request = Request(SITE + quote(path, safe="/-_.%"), headers={"User-Agent": "myWorkoutApp catalog importer"})
    for attempt in range(3):
        with REQUEST_LOCK:
            time.sleep(max(0, next_request - time.monotonic()))
            next_request = time.monotonic() + 0.18
        try:
            with urlopen(request, timeout=18) as response:
                html = response.read().decode("utf-8")
            file.write_text(html, encoding="utf-8")
            return html
        except HTTPError as error:
            if error.code in (404, 410):
                return ""
            if error.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
            retry_after = error.headers.get("Retry-After", "")
            pause = int(retry_after) if retry_after.isdecimal() else (attempt + 1) * 3
            with REQUEST_LOCK:
                next_request = max(next_request, time.monotonic() + pause)
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
            time.sleep((attempt + 1) * 2)


def description(html):
    note = re.search(r'<div class="notes">\s*(.*?)\s*</div>', html, re.S)
    return [plain(p) for p in re.findall(r"<p>(.*?)</p>", note[1], re.S)] if note else []


def detail(kind, entry, cache):
    path, name = entry
    item = {"path": path, "name": name}
    html = load(path, cache)
    if not html:
        return item
    section = sections(html)
    if kind == "exercises":
        action = graph(html).get("ExerciseAction", {})
        item.update({
            "summary": action.get("description", ""),
            "steps": html_list(section.get("Technique", "").split("</ol>")[0]),
            "tips": html_list(section.get("Form tips", "").split("</ol>")[0]),
            "muscles": html_list(section.get("Muscles", "").split("</ul>")[0]),
            "equipment": html_list(section.get("Equipment", "").split("</ul>")[0]),
        })
    elif kind == "routines":
        duration = re.search(r"Duration:\s*(\d+)\s*minutes", html)
        item.update({
            "minutes": int(duration[1]) if duration else None,
            "notes": description(html),
            "exercises": [path for path, _ in links(section.get("Exercises", "").split("</ul>")[0], "/datasheet/")],
        })
    else:
        schedule = re.search(r"(\d+)\s+Weeks?,\s*(\d+)x per week", html, re.I)
        item.update({
            "weeks": int(schedule[1]) if schedule else None,
            "perWeek": int(schedule[2]) if schedule else None,
            "notes": description(html),
            "routines": [path for path, _ in links(section.get("Routines", "").split("</ul>")[0], "/routine/")],
        })
    return item


def write(name, items):
    lines = [json.dumps(item, ensure_ascii=False, separators=(",", ":")) for item in items]
    (OUTPUT / ("calistree-" + name + ".json")).write_text(
        "[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    for kind, prefix in (("plans", "/trainingPlan/"), ("routines", "/routine/"), ("exercises", "/datasheet/")):
        index = dict(links(load("/" + kind, args.cache), prefix))
        if not index:
            raise ValueError(f"Empty Calistree {kind} index")
        with ThreadPoolExecutor(max_workers=6) as pool:
            items = list(pool.map(lambda entry: detail(kind, entry, args.cache), index.items()))
        if kind == "exercises":
            middle = len(items) // 2
            write("exercises-a", items[:middle])
            write("exercises-b", items[middle:])
        else:
            write(kind, items)
        print(kind, len(items), "entries,", sum(len(item) > 2 for item in items), "details", flush=True)


if __name__ == "__main__":
    main()
