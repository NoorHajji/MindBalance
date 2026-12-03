"""Generate the demo dataset's aggregate analysis from the original Kaggle CSV."""
import csv
import json
import statistics
import sys
from collections import Counter
from pathlib import Path

fields = {
    "Age": "Age",
    "Avg_Daily_Usage_Hours": "Daily usage",
    "Sleep_Hours_Per_Night": "Sleep",
    "Mental_Health_Score": "Well-being",
    "Conflicts_Over_Social_Media": "Conflicts",
    "Addicted_Score": "Addiction score",
}

with Path(sys.argv[1]).open(encoding="utf-8-sig", newline="") as source:
    students = list(csv.DictReader(source))

def values(rows, field):
    return [float(row[field]) for row in rows]

def mean(rows, field):
    return statistics.mean(values(rows, field))

scores = sorted({int(row["Addicted_Score"]) for row in students})
usage = Counter(int(hours) for hours in values(students, "Avg_Daily_Usage_Hours"))
platforms = Counter(row["Most_Used_Platform"] for row in students)
numeric = [values(students, field) for field in fields]
score_groups = []

for score in scores:
    rows = [row for row in students if int(row["Addicted_Score"]) == score]
    score_groups.append({
        "score": score,
        "count": len(rows),
        "sleep": mean(rows, "Sleep_Hours_Per_Night"),
        "wellbeing": mean(rows, "Mental_Health_Score"),
        "academic": sum(row["Affects_Academic_Performance"] == "Yes" for row in rows) / len(rows) * 100,
        "conflicts": mean(rows, "Conflicts_Over_Social_Media"),
    })

analysis = {
    "count": len(students),
    "usageMean": mean(students, "Avg_Daily_Usage_Hours"),
    "sleepMean": mean(students, "Sleep_Hours_Per_Night"),
    "usage": [{"label": f"{hour}–<{hour + 1} h", "value": usage[hour]}
              for hour in range(min(usage), max(usage) + 1)],
    "platforms": [{"label": label, "value": count} for label, count in platforms.most_common()],
    "scores": score_groups,
    "correlationLabels": list(fields.values()),
    "correlations": [[round(statistics.correlation(left, right), 3) for right in numeric] for left in numeric],
}

output = Path(__file__).resolve().parents[1] / "src" / "data" / "student-analysis.json"
output.parent.mkdir(exist_ok=True)
output.write_text(json.dumps(analysis, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

