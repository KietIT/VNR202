"""Import a saved Quizlet page. Only card content is included in the public JSON."""
import argparse
import json
import re
from pathlib import Path

LABEL = re.compile(r"^[ \t]*([A-FΑΒa-f])[.)/:][ \t]*", re.M)
GREEK = str.maketrans("ΑΒ", "AB")
REVIEW = {
    1826491851645091: "Nguồn chọn A và ghi thêm cách diễn đạt đáp án đầy đủ.",
    1826491851645156: "Câu hỏi phụ trong ghi chú có bốn phương án nhưng nguồn không đánh dấu đáp án cho câu phụ.",
    1826491851645171: "Phương án A và D trùng nội dung. Khóa chấm của nguồn chọn D.",
    1826491851645192: "Nguồn chọn A cho câu hiện tại và ghi AB cho biến thể chọn hai.",
    1826491851645212: "Nguồn chọn B cho câu hiện tại và ghi ABC cho biến thể chọn ba.",
    1839955327348736: "Nguồn chọn D (5), nhưng lời giải ghi 6. Giá trị 6 không có trong các phương án.",
    1861252398764033: "Nguồn chọn B, còn ghi chú nêu đáp án có phạm vi rộng hơn phương án B.",
}


def read_text(media):
    plain = media["plainText"].replace("\r\n", "\n")
    rich = media.get("richText")
    marks = []
    if rich:
        parts = []
        cursor = 0
        for index, paragraph in enumerate(rich["content"]):
            if index:
                parts.append("\n")
                cursor += 1
            for run in paragraph.get("content", []):
                value = run.get("text", "")
                if not value:
                    continue
                pos = cursor
                parts.append(value)
                types = [m["type"] for m in run.get("marks", []) if m["type"] in ("b", "i", "u", "bgY")]
                if types:
                    marks.append((pos, pos + len(value), types))
                cursor = pos + len(value)
        plain = "".join(parts)
    return plain, marks


def fragment(text, marks, begin=0, end=None):
    end = len(text) if end is None else end
    value = text[begin:end]
    begin += len(value) - len(value.lstrip())
    value = value.strip()
    end = begin + len(value)
    runs = [[max(i, begin) - begin, min(j, end) - begin, styles]
            for i, j, styles in marks if max(i, begin) < min(j, end)]
    return {"text": value, **({"marks": runs} if runs else {})}


def convert(card, number):
    sides = {s["label"]: s["media"] for s in card["cardSides"]}
    question, qm = read_text(next(m for m in sides["word"] if m["type"] == 1))
    answer, am = read_text(next(m for m in sides["definition"] if m["type"] == 1))
    labels = list(LABEL.finditer(question))
    options = []
    for idx, match in enumerate(labels):
        key = match[1].translate(GREEK).upper()
        if key != chr(65 + idx):
            raise ValueError(f"Unexpected option sequence at {number}")
        end = labels[idx + 1].start() if idx + 1 < len(labels) else len(question)
        options.append({"id": key, **fragment(question, qm, match.end(), end)})
    head = re.match(r"^([A-Fa-f]+)(?=\s|$)", answer)
    if options:
        if not head or not set(head[1].upper()) <= {o["id"] for o in options}:
            raise ValueError(f"Unresolved answer at {number}")
        correct = list(head[1].upper())
        explanation = fragment(answer, am, head.end())
    else:
        correct = [answer.splitlines()[0].strip()]
        explanation = fragment(answer, am, len(answer.splitlines()[0]))
    images = {side: [m["url"] for m in media if m["type"] == 2] for side, media in sides.items()}
    return {"id": str(card["id"]), "prompt": fragment(question, qm, end=labels[0].start() if labels else None),
            "options": options, "correct": correct, "explanation": explanation,
            "type": ("multi" if len(correct) > 1 else "single") if options else "short",
            **({"review": REVIEW[card["id"]]} if card["id"] in REVIEW else {}),
            **({"images": images} if any(images.values()) else {})}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path("public/data/questions.json"))
    parser.add_argument("--expected", type=int, default=454)
    args = parser.parse_args()
    html = args.source.read_text(encoding="utf-8-sig")
    script = re.search(r'<script[^>]*id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
    props = json.loads(script[1])["props"]["pageProps"]
    state = json.loads(props["dehydratedReduxStateKey"])
    order = state["setPage"]["originalOrder"]
    items = {c["id"]: c for c in state["studyModesCommon"]["studiableData"]["studiableItems"]}
    if len(set(order)) != len(order) or set(order) != set(items) or len(order) != args.expected:
        raise ValueError(f"Expected {args.expected}, found {len(order)} positions and {len(items)} cards")
    cards = [convert(items[key], number) for number, key in enumerate(order, 1)]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(cards, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(cards)} cards imported")


if __name__ == "__main__":
    main()
