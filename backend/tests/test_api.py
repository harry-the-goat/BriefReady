from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.verifier import verify_single_quote


@pytest.fixture()
def client(monkeypatch):
    # Force deterministic mock mode so tests run without Ollama/GPU
    monkeypatch.setenv("USE_MOCK_ML", "1")

    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(test_engine, "connect")
    def _enable_fk(dbapi_connection, _connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )
    Base.metadata.create_all(bind=test_engine)

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    test_engine.dispose()


def test_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "briefready-backend"}


def test_verifier_handles_exact_normalized_missing_and_blank():
    text = "Need a modern website ASAP."

    exact = verify_single_quote(text, "modern website /no_think")
    assert exact.quote == "modern website"
    assert exact.status == "exact"
    assert (exact.start_offset, exact.end_offset) == (7, 21)

    norm = verify_single_quote(text, "MODERN WEBSITE")
    assert norm.quote == "modern website"
    assert norm.status == "normalized_match"
    assert (norm.start_offset, norm.end_offset) == (7, 21)

    missing = verify_single_quote(text, "budget is 50k")
    assert missing.status == "unverified"
    assert missing.start_offset is None and missing.end_offset is None

    blank = verify_single_quote(text, "/no_think ")
    assert blank.quote == ""
    assert blank.status == "unverified"
    assert blank.start_offset is None and blank.end_offset is None


def test_analyze_and_snapshot_preservation(client):
    r1 = client.post("/api/analyze", json={"text": "Need a modern website ASAP."})
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["engine_source"] == "mock"
    project_id = d1["project_id"]
    snap1_id = d1["snapshot_id"]

    assert any(
        a["phrase"] == "modern"
        and a["evidence"]["start_offset"] == 7
        and a["evidence"]["end_offset"] == 13
        for a in d1["ambiguities"]
    )
    missing_fields = [m["field_name"] for m in d1["missing_information"]]
    assert "Budget" in missing_fields and "Deadline" in missing_fields

    projects = client.get("/api/projects").json()
    assert len(projects) == 1
    assert projects[0]["snapshot_count"] == 1
    assert projects[0]["has_approved_edit"] is False

    edit_payload = {
        "base_snapshot_id": snap1_id,
        "edited_brief": {
            "summary": "Modern marketing website",
            "budget": "₹1.5 lakh",
        },
        "checklist_state": {
            "budget_confirmed": True,
            "deadline_confirmed": False,
        },
        "is_approved": True,
    }
    edit_res = client.put(
        f"/api/projects/{project_id}/approved-edit",
        json=edit_payload,
    )
    assert edit_res.status_code == 200

    r2 = client.post(
        "/api/analyze",
        json={
            "project_id": project_id,
            "text": "Need a modern website ASAP with a contact form.",
        },
    )
    assert r2.status_code == 200
    snap2_id = r2.json()["snapshot_id"]
    assert snap2_id != snap1_id

    detail = client.get(f"/api/projects/{project_id}").json()
    assert [s["id"] for s in detail["snapshots"]] == [snap2_id, snap1_id]
    assert detail["approved_edit"]["edited_brief"]["budget"] == "₹1.5 lakh"

    snap1 = client.get(f"/api/projects/{project_id}/snapshots/{snap1_id}")
    assert snap1.status_code == 200
    assert snap1.json()["original_text"] == "Need a modern website ASAP."


def test_not_found_guards(client):
    assert (
        client.post(
            "/api/analyze",
            json={"project_id": 999, "text": "Build a simple portfolio website."},
        ).status_code
        == 404
    )
    assert client.get("/api/projects/999").status_code == 404

    created = client.post(
        "/api/analyze",
        json={"text": "Build a mobile app for delivery."},
    ).json()
    pid = created["project_id"]

    assert client.get(f"/api/projects/{pid}/snapshots/999").status_code == 404
    bad_edit = client.put(
        f"/api/projects/{pid}/approved-edit",
        json={
            "base_snapshot_id": 999,
            "edited_brief": {},
            "checklist_state": {},
            "is_approved": True,
        },
    )
    assert bad_edit.status_code == 404