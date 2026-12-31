from app.schemas import (
    AnalyzeResponse,
    BRIMOutput,
    VerifiedAmbiguityOut,
    VerifiedContradictionOut,
    VerifiedQuote,
    VerifiedRequirementOut,
)


def clean_quote(raw_quote: str) -> str:
    """Strip accidental /no_think token leaks and outer whitespace."""
    return raw_quote.replace("/no_think", "").strip()


def verify_single_quote(original_text: str, raw_quote: str) -> VerifiedQuote:
    """Verify one quote against original_text and compute character offsets."""
    cleaned = clean_quote(raw_quote)

    # Guard against empty strings matching at index 0 in Python's str.find()
    if not cleaned:
        return VerifiedQuote(
            quote="",
            status="unverified",
            start_offset=None,
            end_offset=None,
        )

    # 1. Exact substring match (primary)
    idx = original_text.find(cleaned)
    if idx != -1:
        return VerifiedQuote(
            quote=cleaned,
            status="exact",
            start_offset=idx,
            end_offset=idx + len(cleaned),
        )

    # 2. Case-insensitive fallback (preserve real casing from original_text)
    lower_idx = original_text.lower().find(cleaned.lower())
    if lower_idx != -1:
        end_idx = lower_idx + len(cleaned)
        return VerifiedQuote(
            quote=original_text[lower_idx:end_idx],
            status="normalized_match",
            start_offset=lower_idx,
            end_offset=end_idx,
        )

    # 3. Not found in original_text
    return VerifiedQuote(
        quote=cleaned,
        status="unverified",
        start_offset=None,
        end_offset=None,
    )


def verify_brim_output(original_text: str, brim_output: BRIMOutput) -> AnalyzeResponse:
    """Convert a raw BRIMOutput into a verified AnalyzeResponse with offsets."""
    verified_requirements = [
        VerifiedRequirementOut(
            title=req.title,
            description=req.description,
            category=req.category,
            status=req.status,
            priority=req.priority,
            evidence=[verify_single_quote(original_text, ev.quote) for ev in req.evidence],
        )
        for req in brim_output.requirements
    ]

    verified_ambiguities = [
        VerifiedAmbiguityOut(
            phrase=amb.phrase,
            explanation=amb.explanation,
            decision_needed=amb.decision_needed,
            suggested_question=amb.suggested_question,
            evidence=verify_single_quote(original_text, amb.evidence.quote),
        )
        for amb in brim_output.ambiguities
    ]

    verified_contradictions = [
        VerifiedContradictionOut(
            explanation=con.explanation,
            severity=con.severity,
            evidence_a=verify_single_quote(original_text, con.evidence_a.quote),
            evidence_b=verify_single_quote(original_text, con.evidence_b.quote),
        )
        for con in brim_output.contradictions
    ]

    return AnalyzeResponse(
        original_text=original_text,
        project_categories=brim_output.project_categories,
        requirements=verified_requirements,
        ambiguities=verified_ambiguities,
        missing_information=brim_output.missing_information,
        contradictions=verified_contradictions,
        questions=brim_output.questions,
    )