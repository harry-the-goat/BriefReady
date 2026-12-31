from __future__ import annotations

from typing import Any, Literal

ExportFormat = Literal["markdown", "email", "raw"]


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _extract_questions(payload: dict[str, Any]) -> list[str]:
    candidates = (
        payload.get("questions"),
        payload.get("open_questions"),
        payload.get("clarifying_questions"),
        payload.get("client_questions"),
    )
    raw_items: list[Any] = []
    for cand in candidates:
        if isinstance(cand, list) and cand:
            raw_items = cand
            break

    questions: list[str] = []
    for item in raw_items:
        if isinstance(item, str) and item.strip():
            questions.append(item.strip())
        elif isinstance(item, dict):
            text = (
                item.get("question")
                or item.get("text")
                or item.get("prompt")
                or ""
            )
            if str(text).strip():
                questions.append(str(text).strip())
    return questions


def _format_section_line(item: Any) -> str:
    if isinstance(item, str):
        return f"- {item.strip()}"

    if not isinstance(item, dict):
        return f"- {item}"

    text = (
        item.get("value")
        or item.get("text")
        or item.get("summary")
        or item.get("statement")
        or ""
    )
    status = str(item.get("status") or item.get("origin") or "").lower()
    is_inferred = bool(item.get("inferred")) or status in {"inferred", "assumed"}
    is_missing = bool(item.get("missing")) or status in {"missing", "unknown", "tbd"}

    tags: list[str] = []
    if is_missing:
        tags.append("[MISSING]")
    if is_inferred:
        tags.append("[INFERRED]")

    tag_prefix = f"{' '.join(tags)} " if tags else ""
    label = f"{item.get('label')}: " if item.get("label") else ""
    content = str(text).strip() or ("To be confirmed" if is_missing else "")
    return f"- {tag_prefix}{label}{content}".rstrip()


def build_brief_markdown(
    *,
    project_title: str,
    verified_payload: dict[str, Any] | None,
    edited_brief: dict[str, Any] | None = None,
) -> str:
    payload = _as_dict(verified_payload)
    edited = _as_dict(edited_brief)
    merged = {**payload, **edited}

    lines: list[str] = [f"# {project_title}", ""]

    sections = merged.get("sections")
    if isinstance(sections, dict):
        for section_name, section_val in sections.items():
            heading = str(section_name).replace("_", " ").title()
            lines.append(f"## {heading}")
            if isinstance(section_val, list):
                if section_val:
                    lines.extend(_format_section_line(entry) for entry in section_val)
                else:
                    lines.append("- [MISSING] No entries recorded")
            elif isinstance(section_val, dict):
                lines.append(_format_section_line(section_val))
            elif section_val:
                lines.append(str(section_val))
            else:
                lines.append("- [MISSING] Not provided")
            lines.append("")
    elif isinstance(sections, list):
        for sec in sections:
            if isinstance(sec, dict):
                heading = str(sec.get("title") or sec.get("name") or "Section")
                lines.append(f"## {heading}")
                entries = sec.get("items") or sec.get("lines") or []
                if isinstance(entries, list) and entries:
                    lines.extend(_format_section_line(e) for e in entries)
                else:
                    lines.append(_format_section_line(sec))
                lines.append("")
    else:
        # Fallback if sections are stored as top-level keys in verified_payload
        excluded = {"questions", "open_questions", "clarifying_questions", "quotes"}
        for key, val in merged.items():
            if key in excluded:
                continue
            heading = str(key).replace("_", " ").title()
            lines.append(f"## {heading}")
            if isinstance(val, list):
                lines.extend(_format_section_line(e) for e in val)
            else:
                lines.append(str(val) if val else "- [MISSING] Not provided")
            lines.append("")

    questions = _extract_questions(merged)
    if questions:
        lines.append("## Open Questions")
        for idx, q in enumerate(questions, start=1):
            lines.append(f"{idx}. {q}")
        lines.append("")

    return "\n".join(lines).strip() + "\n"


def build_client_questions_email(
    *,
    project_title: str,
    verified_payload: dict[str, Any] | None,
    edited_brief: dict[str, Any] | None = None,
) -> str:
    merged = {**_as_dict(verified_payload), **_as_dict(edited_brief)}
    questions = _extract_questions(merged)

    lines = [
        f"Subject: Quick follow-up questions for {project_title}",
        "",
        "Hi,",
        "",
        f"Thanks for sharing the details for {project_title}. "
        "Before we lock in the brief, could you clarify a few quick items?",
        "",
    ]

    if questions:
        for idx, q in enumerate(questions, start=1):
            lines.append(f"{idx}. {q}")
    else:
        lines.append("1. Could you confirm the target scope, deliverables, and deadline?")

    lines.extend(
        [
            "",
            "Best regards,",
        ]
    )
    return "\n".join(lines)


def build_original_request_text(original_text: str) -> str:
    # Return verbatim so whitespace, line breaks, and pasting fidelity are preserved
    return original_text
