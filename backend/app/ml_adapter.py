import os
import re
import sys
import threading
import urllib.error
from pathlib import Path

from app.schemas import (
    AmbiguityOut,
    BRIMOutput,
    MissingInfoOut,
    QuestionOut,
    QuoteEvidence,
    RequirementOut,
)

# Add BriefReady/ root (parent of backend/) so `ml.src.brim.inference.engine` is importable
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

VAGUE_TERMS = ("modern", "quickly", "asap", "fast", "soon", "clean", "simple", "affordable")
_INFERENCE_LOCK = threading.Lock()


def _load_brim_analyze():
    """Import Vaibhav's engine.analyze(text) if ml/ is present; return None if missing."""
    try:
        from ml.src.brim.inference.engine import analyze as brim_analyze

        return brim_analyze
    except ModuleNotFoundError as exc:
        if exc.name and (exc.name == "ml" or exc.name.startswith("ml.")):
            return None
        raise RuntimeError(
            f"Found the ml package, but dependency '{exc.name}' is missing in .venv. "
            "Install it or set USE_MOCK_ML=1 for local testing."
        ) from exc


def _mock_analyze(text: str) -> BRIMOutput:
    """Local fallback producing valid BRIMOutput using real substrings from text."""
    lowered = text.lower()

    categories: list[str] = []
    if any(word in lowered for word in ("website", "site", "landing page")):
        categories.append("website")
    if any(word in lowered for word in ("app", "mobile", "ios", "android")):
        categories.append("mobile_app")
    if any(word in lowered for word in ("shop", "store", "ecommerce", "e-commerce")):
        categories.append("ecommerce")
    if not categories:
        categories.append("general")

    first_match = re.search(r"\S(?:.*?\S)?(?=[.!?\n]|$)", text)
    lead_quote = first_match.group(0)[:80].rstrip() if first_match else text.strip()

    requirements = [
        RequirementOut(
            title="Core project request (mock)",
            description="Placeholder requirement extracted while ml/ is not connected.",
            category="objective",
            status="explicit",
            priority="critical",
            evidence=[QuoteEvidence(quote=lead_quote)],
        )
    ]

    ambiguities: list[AmbiguityOut] = []
    questions: list[QuestionOut] = []

    for term in VAGUE_TERMS:
        match = re.search(rf"\b{re.escape(term)}\b", text, re.IGNORECASE)
        if match:
            exact_phrase = match.group(0)
            q_text = f"What specific criteria define '{exact_phrase}' for this project?"
            ambiguities.append(
                AmbiguityOut(
                    phrase=exact_phrase,
                    explanation=f"'{exact_phrase}' is subjective and needs a concrete target.",
                    decision_needed=f"Clarify measurable expectations for '{exact_phrase}'.",
                    suggested_question=q_text,
                    evidence=QuoteEvidence(quote=exact_phrase),
                )
            )
            questions.append(
                QuestionOut(
                    question_text=q_text,
                    priority="important",
                    related_finding_type="ambiguity",
                )
            )

    missing_information: list[MissingInfoOut] = []
    if not any(tok in lowered for tok in ("budget", "₹", "rs.", "inr", "$", "cost", "price")):
        q_text = "What is your approximate budget range for this project?"
        missing_information.append(
            MissingInfoOut(
                field_name="Budget",
                explanation="No budget or cost ceiling was mentioned in the request.",
                importance="critical",
                suggested_question=q_text,
            )
        )
        questions.append(
            QuestionOut(
                question_text=q_text,
                priority="critical",
                related_finding_type="missing_information",
            )
        )

    if not any(tok in lowered for tok in ("deadline", "week", "month", "launch date", "due date")):
        q_text = "What target launch date or deadline are you aiming for?"
        missing_information.append(
            MissingInfoOut(
                field_name="Deadline",
                explanation="No concrete delivery date or timeline was specified.",
                importance="critical",
                suggested_question=q_text,
            )
        )
        questions.append(
            QuestionOut(
                question_text=q_text,
                priority="critical",
                related_finding_type="missing_information",
            )
        )

    return BRIMOutput(
        project_categories=categories,
        requirements=requirements,
        ambiguities=ambiguities,
        missing_information=missing_information,
        contradictions=[],
        questions=questions,
    )


def run_brim_analysis(text: str) -> tuple[BRIMOutput, str]:
    """Run BRIM inference if available, or the mock fallback for local dev.

    Returns (BRIMOutput, engine_source) where engine_source is 'brim' or 'mock'.
    """
    use_mock = os.getenv("USE_MOCK_ML", "0").lower() in ("1", "true", "yes")
    if use_mock:
        return _mock_analyze(text), "mock"

    brim_analyze = _load_brim_analyze()
    if brim_analyze is None:
        return _mock_analyze(text), "mock"

    try:
        with _INFERENCE_LOCK:
            raw = brim_analyze(text)
    except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
        raise RuntimeError(
            "Local Ollama inference server is unreachable or timed out. "
            "Start Ollama (`ollama serve`) and ensure `brim-qwen3-v2` is loaded."
        ) from exc
    if isinstance(raw, BRIMOutput):
        return raw, "brim"
    if hasattr(raw, "model_dump"):
        raw = raw.model_dump()
    if isinstance(raw, str):
        return BRIMOutput.model_validate_json(raw), "brim"
    if isinstance(raw, dict):
        return BRIMOutput.model_validate(raw), "brim"

    raise TypeError(f"Unexpected return type from BRIM engine: {type(raw).__name__}")