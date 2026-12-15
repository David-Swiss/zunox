#!/usr/bin/env python3
"""Convert an exported Nano/Closed backup into clean JSONL without copying weights."""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote

TEXT_KEYS = {"archive", "corpus", "text", "content", "document", "documents"}
SKIP_KEYS = {"model", "weights", "e", "p", "w1", "w2", "b1", "b2", "localstorage"}
ROLE_MAP = {
    "user": "user",
    "prompter": "user",
    "human": "user",
    "assistant": "assistant",
    "gpt": "assistant",
}
PERCENT_ESCAPE = re.compile(r"%[0-9a-fA-F]{2}")


def clean_text(value: str) -> str:
    value = value.replace("\\r", "\\n")
    if len(PERCENT_ESCAPE.findall(value)) >= 4:
        value = unquote(value)
    value = value.replace("\\x00", " ")
    value = re.sub(r"[\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f]", " ", value)
    value = re.sub(r"[ \\t]+", " ", value)
    value = re.sub(r"\\n{3,}", "\\n\\n", value)
    value = value.strip()
    # Reject strings that still look like URL-encoded storage corruption.
    if len(PERCENT_ESCAPE.findall(value)) >= 4:
        return ""
    return value


def normalize_messages(value) -> list[dict] | None:
    if not isinstance(value, list):
        return None
    messages = []
    for item in value:
        if not isinstance(item, dict):
            continue
        role = ROLE_MAP.get(str(item.get("role", item.get("from", ""))).lower())
        content = item.get("content", item.get("text", item.get("value", "")))
        if role and isinstance(content, str):
            content = clean_text(content)
            if content:
                messages.append({"role": role, "content": content[:8000]})
    if len(messages) >= 2 and any(m["role"] == "user" for m in messages) and any(m["role"] == "assistant" for m in messages):
        return messages
    return None


def extract(root) -> tuple[list[str], list[list[dict]]]:
    texts: list[str] = []
    conversations: list[list[dict]] = []
    seen_objects: set[int] = set()

    def visit(node, key=""):
        if isinstance(node, dict):
            if id(node) in seen_objects:
                return
            seen_objects.add(id(node))
            for k, value in node.items():
                lk = str(k).lower()
                if lk in SKIP_KEYS:
                    # localStorage is handled selectively below, not dumped wholesale.
                    if lk == "localstorage" and isinstance(value, dict):
                        for storage_key, storage_value in value.items():
                            if any(part in str(storage_key).lower() for part in ("archive", "corpus")):
                                visit(storage_value, str(storage_key))
                    continue
                if lk in {"messages", "conversation", "turns"}:
                    messages = normalize_messages(value)
                    if messages:
                        conversations.append(messages)
                        continue
                if lk in TEXT_KEYS and isinstance(value, str):
                    cleaned = clean_text(value)
                    if cleaned:
                        texts.append(cleaned)
                    continue
                visit(value, lk)
        elif isinstance(node, list):
            messages = normalize_messages(node)
            if messages:
                conversations.append(messages)
                return
            for item in node:
                visit(item, key)
        elif isinstance(node, str) and key in TEXT_KEYS:
            cleaned = clean_text(node)
            if cleaned:
                texts.append(cleaned)

    visit(root)
    return texts, conversations


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backup", type=Path, help="JSON backup exported from the Nano/Closed training page")
    parser.add_argument("--output", type=Path, default=Path("data/nano-v2.jsonl"))
    parser.add_argument("--min-chars", type=int, default=40)
    args = parser.parse_args()

    if not args.backup.is_file():
        parser.error(f"Backup nicht gefunden: {args.backup}")
    try:
        raw = json.loads(args.backup.read_text(encoding="utf-8"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        print(f"Backup ist kein gültiges UTF-8-JSON: {exc}", file=sys.stderr)
        return 2

    texts, conversations = extract(raw)
    rows = []
    seen = set()
    for messages in conversations:
        key = json.dumps(messages, ensure_ascii=False, sort_keys=True)
        if key not in seen:
            seen.add(key)
            rows.append({"messages": messages})
    for block in texts:
        # Preserve paragraph/document boundaries; don't fabricate dialogue pairs.
        for paragraph in re.split(r"\\n\\s*\\n+", block):
            paragraph = clean_text(paragraph)
            if len(paragraph) < args.min_chars:
                continue
            key = paragraph.casefold()
            if key in seen:
                continue
            seen.add(key)
            rows.append({"text": paragraph[:12000]})

    if not rows:
        print("Keine geeigneten Texte gefunden. Prüfe, ob du ein vollständiges JSON-Backup exportiert hast.", file=sys.stderr)
        return 1

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as handle:
        for row in rows:
            handle.write(json.dumps(row, ensure_ascii=False) + "\\n")
    print(f"{len(rows)} Beispiele gespeichert: {args.output}")
    print(f"Dialoge: {sum('messages' in row for row in rows)} · reine Textbeispiele: {sum('text' in row for row in rows)}")
    print("Hinweis: Die alte Nano-Modellgewichtung wird nicht konvertiert; sie bleibt im Backup erhalten.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
