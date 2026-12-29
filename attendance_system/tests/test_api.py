"""
Unit tests for the Attendance Management System REST API.
Uses mocked database connections so tests run cleanly without mutating MySQL.
"""

import os
import sys
import types
from datetime import date, datetime
from unittest.mock import MagicMock

import pytest

# Ensure the project root is importable
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

# Provide lightweight stubs only if optional runtime packages aren't installed
if "flask_cors" not in sys.modules:
    try:
        import flask_cors  # noqa: F401
    except ImportError:
        cors_stub = types.ModuleType("flask_cors")
        cors_stub.CORS = lambda app, **kwargs: app
        sys.modules["flask_cors"] = cors_stub

if "mysql.connector" not in sys.modules:
    try:
        import mysql.connector  # noqa: F401
    except ImportError:
        mysql_pkg = types.ModuleType("mysql")
        connector_mod = types.ModuleType("mysql.connector")

        class FakeMySQLError(Exception):
            pass

        connector_mod.Error = FakeMySQLError
        connector_mod.connect = MagicMock()
        mysql_pkg.connector = connector_mod
        sys.modules["mysql"] = mysql_pkg
        sys.modules["mysql.connector"] = connector_mod

import app as attendance_app  # noqa: E402
from mysql.connector import Error as MySQLError  # noqa: E402


@pytest.fixture
def client():
    attendance_app.app.config["TESTING"] = True
    with attendance_app.app.test_client() as test_client:
        yield test_client


def make_mock_connection(fetchone=None, fetchall=None, rowcount=1, lastrowid=1):
    cursor = MagicMock()
    cursor.fetchone.return_value = fetchone
    cursor.fetchall.return_value = fetchall if fetchall is not None else []
    cursor.rowcount = rowcount
    cursor.lastrowid = lastrowid

    conn = MagicMock()
    conn.cursor.return_value = cursor
    conn.is_connected.return_value = True
    return conn, cursor


def test_index_page_renders(client):
    resp = client.get("/")
    assert resp.status_code == 200
    assert b"Attendance Manager" in resp.data
    assert b"Dashboard" in resp.data
    assert b"Attendance Form" in resp.data
    assert b"Attendance List" in resp.data


def test_create_attendance_success(client, monkeypatch):
    conn, cursor = make_mock_connection(lastrowid=7)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    payload = {
        "student_id": "101",
        "student_name": "Aarthi",
        "department": "CSE AIML",
        "attendance_date": "2026-12-28",
        "status": "Present",
    }
    resp = client.post("/attendance", json=payload)
    assert resp.status_code == 201
    assert resp.get_json() == {
        "message": "Attendance added successfully",
        "id": 7,
    }
    conn.commit.assert_called_once()
    # Ensure parameterized query (%s) is used
    executed_query, executed_values = cursor.execute.call_args[0]
    assert "%s" in executed_query
    assert executed_values == ("101", "Aarthi", "CSE AIML", "2026-12-28", "Present")


def test_create_attendance_validation_errors(client):
    payload = {
        "student_id": "",
        "student_name": "   ",
        "department": "CSE",
        "attendance_date": "invalid-date",
        "status": "Late",
    }
    resp = client.post("/attendance", json=payload)
    assert resp.status_code == 400
    body = resp.get_json()
    assert body["error"] == "Validation failed"
    assert set(body["details"].keys()) == {
        "student_id",
        "student_name",
        "attendance_date",
        "status",
    }


def test_create_attendance_missing_json(client):
    resp = client.post("/attendance", data="not json", content_type="text/plain")
    assert resp.status_code == 400
    assert "error" in resp.get_json()


def test_get_all_attendance(client, monkeypatch):
    sample_rows = [
        {
            "id": 1,
            "student_id": "101",
            "student_name": "Aarthi",
            "department": "CSE AIML",
            "attendance_date": date(2026, 12, 28),
            "status": "Present",
            "created_at": datetime(2026, 12, 28, 10, 0, 0),
        }
    ]
    conn, cursor = make_mock_connection(fetchall=sample_rows)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.get("/attendance?student_id=101&status=Present&sort_by=student_id&order=asc")
    assert resp.status_code == 200
    data = resp.get_json()
    assert len(data) == 1
    assert data[0]["attendance_date"] == "2026-12-28"
    assert data[0]["created_at"] == "2026-12-28 10:00:00"
    executed_query, executed_params = cursor.execute.call_args[0]
    assert "ORDER BY student_id ASC" in executed_query
    assert executed_params == ("%101%", "Present")


def test_get_all_attendance_sql_injection_sort_fallback(client, monkeypatch):
    conn, cursor = make_mock_connection(fetchall=[])
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.get("/attendance?sort_by=id;DROP TABLE attendance;--&order=INVALID")
    assert resp.status_code == 200
    executed_query, _ = cursor.execute.call_args[0]
    assert "DROP TABLE" not in executed_query
    assert "ORDER BY attendance_date DESC" in executed_query


def test_get_attendance_by_id_found(client, monkeypatch):
    row = {
        "id": 1,
        "student_id": "101",
        "student_name": "Aarthi",
        "department": "CSE AIML",
        "attendance_date": date(2026, 12, 28),
        "status": "Present",
        "created_at": datetime(2026, 12, 28, 10, 0, 0),
    }
    conn, _ = make_mock_connection(fetchone=row)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.get("/attendance/1")
    assert resp.status_code == 200
    assert resp.get_json()["student_name"] == "Aarthi"


def test_get_attendance_by_id_not_found(client, monkeypatch):
    conn, _ = make_mock_connection(fetchone=None)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.get("/attendance/999")
    assert resp.status_code == 404
    assert "not found" in resp.get_json()["error"].lower()


def test_update_attendance_success(client, monkeypatch):
    conn, cursor = make_mock_connection(fetchone={"id": 1})
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    payload = {
        "student_name": "Aarthi A",
        "department": "CSE AIML",
        "attendance_date": "2026-12-29",
        "status": "Absent",
    }
    resp = client.put("/attendance/1", json=payload)
    assert resp.status_code == 200
    assert resp.get_json() == {"message": "Attendance updated successfully"}
    conn.commit.assert_called_once()
    assert cursor.execute.call_count == 2


def test_update_attendance_not_found(client, monkeypatch):
    conn, _ = make_mock_connection(fetchone=None)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    payload = {
        "student_name": "Aarthi A",
        "department": "CSE AIML",
        "attendance_date": "2026-12-29",
        "status": "Absent",
    }
    resp = client.put("/attendance/999", json=payload)
    assert resp.status_code == 404


def test_delete_attendance_success(client, monkeypatch):
    conn, _ = make_mock_connection(rowcount=1)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.delete("/attendance/1")
    assert resp.status_code == 200
    assert resp.get_json() == {"message": "Attendance deleted successfully"}
    conn.commit.assert_called_once()


def test_delete_attendance_not_found(client, monkeypatch):
    conn, _ = make_mock_connection(rowcount=0)
    monkeypatch.setattr(attendance_app, "get_db_connection", lambda: conn)

    resp = client.delete("/attendance/999")
    assert resp.status_code == 404


def test_database_error_returns_500(client, monkeypatch):
    def fail_connect():
        raise MySQLError("Connection refused")

    monkeypatch.setattr(attendance_app, "get_db_connection", fail_connect)

    resp = client.get("/attendance")
    assert resp.status_code == 500
    body = resp.get_json()
    assert "error" in body
    assert "Connection refused" in body["details"]
