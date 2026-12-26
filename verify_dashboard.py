"""Validate MachineCare's exported metrics and optionally the training CSV."""
import csv
import json
import math
import sys
from collections import Counter
from pathlib import Path


def check(label, actual, expected):
    if not math.isclose(actual, expected, abs_tol=0.00005):
        raise SystemExit(f"{label}: got {actual}, expected {expected}")


def main():
    data = json.loads(Path(__file__).with_name("dashboard_data.json").read_text())
    summary = data["summary"]
    (tn, fp), (fn, tp) = data["confusion_matrix"]
    total = tn + fp + fn + tp
    check("test rows", total, summary["test_rows"])
    check("failure rate", summary["failures"] / summary["rows"], summary["failure_rate"])
    for name, value in {
        "accuracy": (tp + tn) / total,
        "precision": tp / (tp + fp),
        "recall": tp / (tp + fn),
        "f1": 2 * tp / (2 * tp + fp + fn),
    }.items():
        check(name, value, data["metrics"][name])
    for key, h in data["histograms"].items():
        check(key + " failed", sum(h["failed"]), summary["failures"])
        check(key + " total", sum(h["failed"]) + sum(h["fine"]), summary["rows"])
    if len(sys.argv) > 1:
        with open(sys.argv[1], newline="", encoding="utf-8-sig") as source:
            rows = list(csv.DictReader(source))
        check("CSV rows", len(rows), summary["rows"])
        counts = Counter(r["machine_type"] for r in rows)
        failures = Counter(r["machine_type"] for r in rows if r["failure"] == "1")
        check("CSV failures", sum(failures.values()), summary["failures"])
        for group in data["by_type"]:
            key = group["type"]
            check(key, counts[key], group["count"])
            check(key + " rate", failures[key] / counts[key], group["failure_rate"])
    print("MachineCare checks passed.")


if __name__ == "__main__":
    main()
