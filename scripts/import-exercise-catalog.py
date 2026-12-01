"""Merge the two pinned upstream JSON exports into FORM's static catalog."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1]
TO_TRADITIONAL = OpenCC("s2twp")

EQUIPMENT = {
    "bodyweight": ("body weight", "body only"),
    "dumbbell": ("dumbbell",),
    "barbell": ("barbell", "ez barbell", "e-z curl bar", "olympic barbell", "trap bar"),
    "band": ("band", "bands", "resistance band"),
    "kettlebell": ("kettlebell", "kettlebells"),
    "cable": ("cable",),
    "machine": ("machine", "leverage machine", "smith machine", "sled machine",
                "skierg machine", "stepmill machine", "upper body ergometer"),
    "bike": ("stationary bike",),
    "elliptical": ("elliptical machine",),
    "other": ("assisted", "weighted", "stability ball", "exercise ball", "medicine ball",
              "roller", "foam roll", "rope", "bosu ball", "wheel roller", "hammer", "tire", "other"),
}
MUSCLES = {
    "chest": ("chest", "upper chest", "pectorals", "serratus anterior"),
    "back": ("back", "lower back", "middle back", "upper back", "lats", "spine",
             "latissimus dorsi", "rhomboids", "traps", "trapezius"),
    "shoulders": ("shoulders", "delts", "deltoids", "rear deltoids", "rotator cuff"),
    "arms": ("biceps", "triceps", "brachialis"),
    "forearms": ("forearms", "grip muscles", "hands"),
    "wrist": ("wrists", "wrist extensors", "wrist flexors"),
    "core": ("abs", "abdominals", "lower abs", "obliques", "core"),
    "lower_body": ("adductors", "abductors", "groin", "hip flexors", "inner thighs"),
    "calves": ("calves", "ankles", "ankle stabilizers", "feet", "shins", "soleus"),
    "quads": ("quads", "quadriceps"),
    "hamstrings": ("hamstrings",),
    "glutes": ("glutes",),
    "neck": ("neck", "sternocleidomastoid", "levator scapulae"),
    "full_body": ("cardiovascular system",),
}


def reverse(groups):
    return {value: key for key, values in groups.items() for value in values}


EQ = reverse(EQUIPMENT)
PART = reverse(MUSCLES)
COMMON_NAMES = {
    "burpee": "波比跳",
    "jumping jack": "開合跳",
    "mountain climber": "登山式",
    "high knee squat": "高抬膝深蹲",
    "stationary bike walk": "固定式腳踏車",
    "walking on stepmill": "登階機步行",
    "walking on incline treadmill": "跑步機坡度健走",
    "jump rope": "跳繩",
    "skip jump rope": "跳繩",
    "run": "跑步",
    "walking on treadmill": "跑步機健走",
}


def normalize(name):
    return re.sub(r"[^a-z0-9]+", "", name.lower())


def make_entry(origin, source_id, en, zh, original_equipment, primary, secondary,
               kind, level, english_steps, chinese_steps):
    category = {"cardio": "cardio", "stretching": "mobility"}.get(kind, "strength")
    equipment = EQ[original_equipment] if original_equipment else "other"
    if not re.fullmatch(r"[a-zA-Z0-9_-]+", source_id):
        suffix = hashlib.sha256(source_id.encode()).hexdigest()[:10]
        source_id = re.sub(r"[^a-zA-Z0-9_-]", "-", source_id) + "-" + suffix
    primary_parts = list(dict.fromkeys(PART[part] for part in primary))
    secondary_parts = list(dict.fromkeys(PART[part] for part in secondary
                                         if PART[part] not in primary_parts))
    traditional = TO_TRADITIONAL.convert(zh)
    return {
        "id": origin + "-" + source_id,
        "name": {"en": en, "zh-TW": traditional},
        "aliases": list(dict.fromkeys([en, traditional, *([original_equipment] if original_equipment else []), *primary])),
        "type": category,
        "mode": "time" if category != "strength" else "reps",
        "difficulty": "advanced" if level == "expert" else level,
        "primary": primary_parts,
        "secondary": secondary_parts,
        "joints": [],
        "equipment": [equipment],
        "requiredEquipment": [] if equipment == "other" else [equipment],
        "steps": {"en": english_steps, "zh-TW": [TO_TRADITIONAL.convert(s) for s in chinese_steps]},
        "catalogOrigin": origin,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path, help="exercises-dataset/data/exercises.json")
    parser.add_argument("guide", type=Path, help="gym-exercise-guide/data/exercises.zh.json")
    args = parser.parse_args()
    guide = json.loads(args.guide.read_text(encoding="utf-8"))
    upstream = json.loads(args.upstream.read_text(encoding="utf-8"))
    entries = []
    seen = set()

    original = (ROOT / "src/data/catalog.js").read_text(encoding="utf-8")
    builtins = re.findall(r"""\['[^']+', '([^']+)', '[^']+', '[^']+', '([^']+)'""",
                          original.split("const rows = [", 1)[1].split("const originalExercises", 1)[0])
    for name, equipment in builtins:
        seen.update((normalize(name), value) for value in equipment.split(","))

    def add(entry):
        key = (normalize(entry["name"]["en"]), entry["equipment"][0])
        if key not in seen:
            entries.append(entry)
            seen.add(key)

    for row in guide:
        add(make_entry("gym-guide", row["id"], row["name_en"], row["name_zh"], row["equipment"],
                       row["primaryMuscles"], row["secondaryMuscles"], row["category"], row["level"],
                       row["instructions_en"], row["cues_zh"]))
    for row in upstream:
        # Catalog labels distinguish stretching by movement name, not the anatomical category.
        kind = "stretching" if re.search(r"\bstretch\b", row["name"]) else row["category"]
        add(make_entry("exercise-dataset", row["id"], row["name"],
                       COMMON_NAMES.get(row["name"], row["name"]), row["equipment"],
                       [row["target"]], row["secondary_muscles"], kind, "unrated",
                       row["instruction_steps"]["en"], row["instruction_steps"]["zh"]))

    for origin in ("gym-guide", "exercise-dataset"):
        rows = [json.dumps(row, ensure_ascii=False, separators=(",", ":"))
                for row in entries if row["catalogOrigin"] == origin]
        (ROOT / f"src/data/{origin}.json").write_text(
            "[\n" + ",\n".join(rows) + "\n]\n", encoding="utf-8")
    print(dict(Counter(entry["catalogOrigin"] for entry in entries)))


if __name__ == "__main__":
    main()
