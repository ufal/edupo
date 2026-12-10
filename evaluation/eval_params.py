#!/usr/bin/env python3

import json
import re
import argparse
import unicodedata
from pathlib import Path
from collections import defaultdict


from collections import Counter


def print_error_patterns(errors):
    print("\n" + "=" * 75)
    print("ANALÝZA TYPŮ CHYB")
    print("=" * 75)

    for attr in ["metre", "rhyme", "syllables", "verses", "author"]:
        patterns = Counter(
            (error["expected"], error["actual"])
            for error in errors
            if error["attribute"] == attr
        )

        print(f"\nNejčastější záměny – {attr}:")

        if not patterns:
            print("  Žádné chyby.")
            continue

        for (expected, actual), count in patterns.most_common(10):
            print(f"  {expected:<20} → {actual:<20} {count:>5}×")



# Převod zkratek metra na názvy v JSON
METRES = {
    "T": "trochej",
    "J": "jamb",
    "D": "daktyl",
    "N": "volný verš",
}

ATTRIBUTES = ["author", "syllables", "verses", "metre", "rhyme"]


def normalize(text):
    """Normalizace textu pro porovnávání."""
    text = unicodedata.normalize("NFKD", str(text))
    text = "".join(c for c in text if not unicodedata.combining(c))
    return text.casefold().strip()


def parse_filename(path):
    """
    A-lite-S11-Erben-V4-T-ABBA--.json

    Vrací atributy uvedené v názvu souboru.
    """
    parts = path.stem.split("-")

    if len(parts) < 7:
        raise ValueError("Nedostatečný počet atributů v názvu")

    model = parts[1]

    syllables = parts[2]
    syllables = syllables[1:] if syllables.startswith("S") else syllables

    author = parts[3]

    verses = parts[4]
    verses = verses[1:] if verses.startswith("V") else verses

    metre = parts[5]
    rhyme = parts[6]

    return {
        "model": model,
        "author": author,
        "syllables": syllables,
        "verses": verses,
        "metre": metre,
        "rhyme": rhyme,
    }


def extract_values(data):
    """Extrahuje hodnoty z JSON souboru."""
    measures = data["measures"]

    syllables = measures["syllables_in_verses"][0][0]
    verses = measures["verses_in_stanzas"][0]
    metre = measures["poem_metre"]

    rhyme = "".join(measures["rhyme_scheme"][0])

    return {
        "author": data["author_name"],
        "syllables": str(syllables),
        "verses": str(verses),
        "metre": metre,
        "rhyme": rhyme,
    }


def compare(expected, actual, attribute):
    """Porovná očekávanou a skutečnou hodnotu."""

    if not expected:
        return None

    # S0 a V0 znamená libovolný počet slabik / veršů
    if attribute in ["syllables", "verses"] and str(expected) == "0":
        return None

    if attribute == "metre":
        expected = METRES.get(expected, expected)
        return normalize(expected) == normalize(actual)

    if attribute == "author":
        # Např. Erben vs. Karel Jaromír Erben [vygenerováno]
        if ',' in actual:
            actual = actual.split(",")[0]
        else:
            actual = actual.split(" ")[-2]
        return normalize(expected) in normalize(actual)

    return normalize(expected) == normalize(actual)


def add_result(stats, group, attribute, result):
    if result is None:
        return

    stats[group][attribute]["total"] += 1
    stats[group][attribute]["correct"] += int(result)


def new_stats():
    return defaultdict(
        lambda: {
            attr: {"total": 0, "correct": 0}
            for attr in ATTRIBUTES
        }
    )


def print_stats(title, stats):
    print("\n" + "=" * 75)
    print(title)
    print("=" * 75)

    print(
        f"{'Kategorie':<20}"
        f"{'Atribut':<15}"
        f"{'Shoda':>10}"
        f"{'Celkem':>10}"
        f"{'Úspěšnost':>15}"
    )

    for group in sorted(stats):
        for attr in ATTRIBUTES:
            total = stats[group][attr]["total"]
            correct = stats[group][attr]["correct"]

            if total == 0:
                continue

            accuracy = 100 * correct / total

            print(
                f"{group:<20}"
                f"{attr:<15}"
                f"{correct:>10}"
                f"{total:>10}"
                f"{accuracy:>14.1f}%"
            )


def print_constraint_stats(stats):
    print("\n" + "=" * 75)
    print("CHYBOVOST PODLE POČTU ZADANÝCH PARAMETRŮ")
    print("=" * 75)

    print(
        f"{'Parametry':>10}"
        f"{'Soubory':>10}"
        f"{'Chyby':>10}"
        f"{'Kontroly':>12}"
        f"{'Chybovost':>15}"
    )

    for n in sorted(stats):
        files = stats[n]["files"]
        errors = stats[n]["errors"]
        checks = stats[n]["checks"]

        error_rate = 100 * errors / checks if checks else 0

        print(
            f"{n:>10}"
            f"{files:>10}"
            f"{errors:>10}"
            f"{checks:>12}"
            f"{error_rate:>14.1f}%"
        )

def main():
    parser = argparse.ArgumentParser(
        description="Evaluace shody atributů básní s názvy souborů."
    )
    parser.add_argument(
        "directory",
        nargs="?",
        default="/net/projects/EduPo/data/DM_generovane_2026",
        help="Adresář obsahující JSON soubory (default: .)"
    )
    args = parser.parse_args()

    directory = Path(args.directory)
    files = sorted(directory.glob("*.json"))

    overall = new_stats()
    by_model = new_stats()
    by_author = new_stats()
    errors = []
    processed = 0
    by_constraint_count = defaultdict(
        lambda: {"files": 0, "checks": 0, "errors": 0}
    )
    for path in files:
        try:
            expected = parse_filename(path)

            with open(path, encoding="utf-8") as f:
                data = json.load(f)

            actual = extract_values(data)
            for attr in ATTRIBUTES:
                result = compare(expected[attr], actual[attr], attr)

                if result is False:
                    errors.append({
                        "file": path.name,
                        "attribute": attr,
                        "expected": expected[attr],
                        "actual": actual[attr],
                    })
            results = {
                attr: compare(expected[attr], actual[attr], attr)
                for attr in ATTRIBUTES
            }

            # Počet skutečně zadaných parametrů
            n_params = sum(result is not None for result in results.values())

            group = by_constraint_count[n_params]
            group["files"] += 1
            group["checks"] += n_params
            group["errors"] += sum(result is False for result in results.values())

            for attr, result in results.items():

                if result is False:
                    errors.append({
                        "file": path.name,
                        "attribute": attr,
                        "expected": expected[attr],
                        "actual": actual[attr],
                    })

                add_result(overall, "ALL", attr, result)
                add_result(by_model, expected["model"], attr, result)
                add_result(by_author, expected["author"], attr, result)

            processed += 1

            for attr, result in results.items():
                add_result(overall, "ALL", attr, result)
                add_result(by_model, expected["model"], attr, result)
                add_result(by_author, expected["author"], attr, result)

            processed += 1

        except Exception as e:
            print(f"CHYBA: {path.name}: {e}")

    print(f"\nZpracováno souborů: {processed} / {len(files)}")

    print_stats("CELKOVÉ VÝSLEDKY", overall)
    print_stats("VÝSLEDKY PODLE MODELŮ", by_model)
    print_stats("VÝSLEDKY PODLE AUTORŮ", by_author)
    print_error_patterns(errors)
    print_constraint_stats(by_constraint_count)

if __name__ == "__main__":
    main()

