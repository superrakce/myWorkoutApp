"""Build the searchable FORM food catalog from the upstream corrected CSV."""
import argparse
import csv
import json
import re
from pathlib import Path

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
TO_TRADITIONAL = OpenCC("s2twp")


def number(value):
    # Asterisks mark an energy table footnote. Tr and dashes have no numeric amount.
    value = value.strip().removesuffix("*")
    return float(value) if re.fullmatch(r"\d+(?:\.\d+)?", value) else None


def convert(row):
    code = row["foodCode"]
    name = {"zh-TW": TO_TRADITIONAL.convert(row["foodName"])}
    if row["englishName"]:
        name["en"] = row["englishName"].replace("，", ", ")
    return {
        "id": "cfct6-" + code,
        "code": code,
        "name": name,
        "category": TO_TRADITIONAL.convert(row["category"]),
        "kcal": number(row["energyKCal"]),
        "protein": number(row["protein"]),
        "carbs": number(row["CHO"]),
        "fat": number(row["fat"]),
        "ediblePercent": number(row["edible"]),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    args = parser.parse_args()
    with args.csv.open(encoding="utf-8-sig", newline="") as stream:
        entries = [convert(row) for row in csv.DictReader(stream)]
    if len({entry["code"] for entry in entries}) != len(entries):
        raise ValueError("Duplicate food codes")
    usable = [entry for entry in entries if entry["kcal"] is not None]
    rows = [json.dumps(row, ensure_ascii=False, separators=(",", ":")) for row in usable]
    (ROOT / "src/data/china-food-composition.json").write_text(
        "[\n" + ",\n".join(rows) + "\n]\n", encoding="utf-8")
    print(f"Imported {len(usable)} entries; skipped {len(entries) - len(usable)} without a numeric kcal value.")


if __name__ == "__main__":
    main()
