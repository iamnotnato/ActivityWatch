import random
from datetime import datetime, timedelta

import pytest


@pytest.fixture()
def bucket(flask_client):
    "Context manager for creating and deleting a testing bucket"
    try:
        bucket_id = "test"
        r = flask_client.post(
            f"/api/0/buckets/{bucket_id}",
            json={"client": "test", "type": "test", "hostname": "test"},
        )
        assert r.status_code == 200
        yield bucket_id
    finally:
        r = flask_client.delete(f"/api/0/buckets/{bucket_id}")
        assert r.status_code == 200


def test_info(flask_client):
    r = flask_client.get("/api/0/info")
    assert r.status_code == 200
    assert r.json["testing"]


def test_buckets(flask_client, bucket, benchmark):
    @benchmark
    def list_buckets():
        r = flask_client.get("/api/0/buckets/")
        print(r.json)
        assert r.status_code == 200
        assert len(r.json) == 1


def test_heartbeats(flask_client, bucket, benchmark):
    # FIXME: Currently tests using the memory storage method
    # TODO: Test with a longer data section and see if there's a significant difference
    # TODO: Test with a larger bucket and see if there's a significant difference
    @benchmark
    def heartbeat():
        now = datetime.now()
        r = flask_client.post(
            f"/api/0/buckets/{bucket}/heartbeat?pulsetime=1",
            json={"timestamp": now, "duration": 0, "data": {"random": random.random()}},
        )
        assert r.status_code == 200


def test_get_events(flask_client, bucket, benchmark):
    n_events = 100
    start_time = datetime.now() - timedelta(days=100)
    for i in range(n_events):
        now = start_time + timedelta(hours=i)
        r = flask_client.post(
            f"/api/0/buckets/{bucket}/heartbeat?pulsetime=0",
            json={"timestamp": now, "duration": 0, "data": {"random": random.random()}},
        )
        assert r.status_code == 200

    @benchmark
    def get_events():
        r = flask_client.get(f"/api/0/buckets/{bucket}/events")
        assert r.status_code == 200
        assert r.json
        assert len(r.json) == n_events

        r = flask_client.get(f"/api/0/buckets/{bucket}/events?limit=-1")
        assert r.status_code == 200
        assert r.json
        assert len(r.json) == n_events

        r = flask_client.get(f"/api/0/buckets/{bucket}/events?limit=10")
        assert r.status_code == 200
        assert r.json
        assert len(r.json) == 10

        r = flask_client.get(f"/api/0/buckets/{bucket}/events?limit=100")
        assert r.status_code == 200
        assert r.json
        assert len(r.json) == n_events

        r = flask_client.get(f"/api/0/buckets/{bucket}/events?limit=1000")
        assert r.status_code == 200
        assert r.json
        assert len(r.json) == n_events


# TODO: Add benchmark for basic AFK-filtering query


def test_query_invalid_timeperiod(flask_client):
    """Malformed timeperiods must yield 400 (client error), not 500.

    Regression test: a non-ISO8601 timeperiod previously raised an uncaught
    iso8601.ParseError, surfacing as an Internal Server Error.
    """
    r = flask_client.post(
        "/api/0/query/",
        json={"query": ["RETURN = 1;"], "timeperiods": ["not-a-valid-period"]},
    )
    assert r.status_code == 400
    assert "not-a-valid-period" in r.json["message"]


def test_query_timeperiod_missing_slash(flask_client):
    """A timeperiod without a start/end slash separator must yield 400, not 500.

    Regression test: a single ISO8601 datetime (no slash) previously raised an
    uncaught IndexError when indexing the split result.
    """
    r = flask_client.post(
        "/api/0/query/",
        json={"query": ["RETURN = 1;"], "timeperiods": ["2024-01-01T00:00:00+00:00"]},
    )
    assert r.status_code == 400


def test_query_valid_timeperiod(flask_client):
    """A well-formed query with a valid timeperiod still succeeds."""
    r = flask_client.post(
        "/api/0/query/",
        json={
            "query": ["RETURN = 1;"],
            "timeperiods": ["2024-01-01T00:00:00+00:00/2024-01-02T00:00:00+00:00"],
        },
    )
    assert r.status_code == 200
    assert r.json == [1]


def test_security_headers(flask_client):
    """API responses include defensive security headers."""
    r = flask_client.get("/api/0/info")
    assert r.status_code == 200
    assert r.headers.get("X-Content-Type-Options") == "nosniff"
    assert r.headers.get("X-Frame-Options") == "SAMEORIGIN"
    assert r.headers.get("Referrer-Policy") == "no-referrer"
    assert r.headers.get("Cache-Control") == "no-store"


def test_host_header_ipv6_and_case_insensitive(flask_client):
    """Host header validation accepts IPv6 [::1] and mixed-case localhost, rejects external hosts."""
    assert flask_client.get("/api/0/info", headers={"Host": "[::1]:5600"}).status_code == 200
    assert flask_client.get("/api/0/info", headers={"Host": "LOCALHOST:5600"}).status_code == 200
    assert flask_client.get("/api/0/info", headers={"Host": "evil.example:5600"}).status_code == 400


def test_api_key_authentication():
    """When API key is configured, /api/0/info remains public while other API routes require Bearer auth."""
    from aw_server.server import AWFlask

    app = AWFlask("127.0.0.1", testing=True, api_key="super-secret-key")
    client = app.test_client()

    # /api/0/info is exempt
    assert client.get("/api/0/info").status_code == 200

    # Protected endpoint rejected without header or with wrong key/scheme
    assert client.get("/api/0/buckets/").status_code == 401
    assert (
        client.get(
            "/api/0/buckets/", headers={"Authorization": "Bearer wrong-key"}
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/api/0/buckets/", headers={"Authorization": "Basic super-secret-key"}
        ).status_code
        == 401
    )

    # Valid Bearer token succeeds
    assert (
        client.get(
            "/api/0/buckets/", headers={"Authorization": "Bearer super-secret-key"}
        ).status_code
        == 200
    )


def test_import_invalid_payload_returns_400(flask_client):
    """Malformed import payloads return 400 instead of 500."""
    r = flask_client.post("/api/0/import", json={"wrong": []})
    assert r.status_code == 400


def test_historical_query_caching_and_invalidation(flask_client, bucket):
    """Historical query periods are cached and invalidated on bucket mutation."""
    period = "2023-01-01T00:00:00+00:00/2023-01-02T00:00:00+00:00"
    payload = {
        "query": [f'events = query_bucket("{bucket}"); RETURN = events;'],
        "timeperiods": [period],
    }

    r1 = flask_client.post("/api/0/query/", json=payload)
    assert r1.status_code == 200
    assert r1.json == [[]]

    # Second call should hit cache
    r2 = flask_client.post("/api/0/query/", json=payload)
    assert r2.status_code == 200
    assert r2.json == [[]]

    # Adding an event in that historical window must invalidate the cache
    r_ins = flask_client.post(
        f"/api/0/buckets/{bucket}/events",
        json=[
            {
                "timestamp": "2023-01-01T12:00:00+00:00",
                "duration": 10,
                "data": {"app": "unity"},
            }
        ],
    )
    assert r_ins.status_code == 200

    r3 = flask_client.post("/api/0/query/", json=payload)
    assert r3.status_code == 200
    assert len(r3.json[0]) == 1
