"""
app.py
Flask REST API backend for the Attendance Management System.

Provides CRUD endpoints for managing student attendance records in MySQL
and serves the responsive Bootstrap frontend.
"""

import os
from datetime import date, datetime
from flask import Flask, jsonify, render_template, request
from flask_cors import CORS
from mysql.connector import Error as MySQLError

from database import get_db_connection

app = Flask(__name__)
# Preserve JSON key order for readable API responses in Postman and browsers
app.json.sort_keys = False
# Enable Cross-Origin Resource Sharing for API clients
CORS(app)

VALID_STATUSES = ("Present", "Absent")
ALLOWED_SORT_COLUMNS = {
    "id": "id",
    "student_id": "student_id",
    "student_name": "student_name",
    "department": "department",
    "attendance_date": "attendance_date",
    "status": "status",
    "created_at": "created_at",
}


# ---------------------------------------------------------------------------
# Helper Functions
# ---------------------------------------------------------------------------

def serialize_record(row):
    """Convert a MySQL dictionary row into a JSON-serializable dictionary."""
    if row is None:
        return None

    attendance_date = row.get("attendance_date")
    if isinstance(attendance_date, (date, datetime)):
        attendance_date = attendance_date.strftime("%Y-%m-%d")

    created_at = row.get("created_at")
    if isinstance(created_at, datetime):
        created_at = created_at.strftime("%Y-%m-%d %H:%M:%S")
    elif isinstance(created_at, date):
        created_at = created_at.strftime("%Y-%m-%d")

    return {
        "id": row.get("id"),
        "student_id": row.get("student_id"),
        "student_name": row.get("student_name"),
        "department": row.get("department") or "",
        "attendance_date": attendance_date,
        "status": row.get("status"),
        "created_at": created_at,
    }


def validate_attendance_data(data, require_student_id=True):
    """
    Validate request JSON payload for creating or updating attendance.

    Returns:
        tuple: (cleaned_data_dict, errors_dict)
    """
    errors = {}
    cleaned = {}

    if not isinstance(data, dict):
        return {}, {"body": "Request body must be a valid JSON object."}

    # Student ID (required on POST)
    if require_student_id:
        student_id = str(data.get("student_id", "")).strip()
        if not student_id:
            errors["student_id"] = "Student ID cannot be empty."
        elif len(student_id) > 20:
            errors["student_id"] = "Student ID must not exceed 20 characters."
        else:
            cleaned["student_id"] = student_id

    # Student Name (required on POST & PUT)
    student_name = str(data.get("student_name", "")).strip()
    if not student_name:
        errors["student_name"] = "Student Name cannot be empty."
    elif len(student_name) > 100:
        errors["student_name"] = "Student Name must not exceed 100 characters."
    else:
        cleaned["student_name"] = student_name

    # Department (optional, max 100 chars)
    raw_department = data.get("department")
    department = "" if raw_department is None else str(raw_department).strip()
    if len(department) > 100:
        errors["department"] = "Department must not exceed 100 characters."
    else:
        cleaned["department"] = department or None

    # Attendance Date (required on POST & PUT, YYYY-MM-DD)
    attendance_date = str(data.get("attendance_date", "")).strip()
    if not attendance_date:
        errors["attendance_date"] = "Attendance Date cannot be empty."
    else:
        try:
            parsed_date = datetime.strptime(attendance_date, "%Y-%m-%d").date()
            cleaned["attendance_date"] = parsed_date.strftime("%Y-%m-%d")
        except ValueError:
            errors["attendance_date"] = "Attendance Date must be in YYYY-MM-DD format."

    # Status (required, must be 'Present' or 'Absent')
    status = str(data.get("status", "")).strip()
    if not status:
        errors["status"] = "Status cannot be empty."
    elif status not in VALID_STATUSES:
        errors["status"] = "Status must be either 'Present' or 'Absent'."
    else:
        cleaned["status"] = status

    return cleaned, errors


def parse_json_body():
    """Safely parse the incoming request body as JSON."""
    data = request.get_json(silent=True)
    if data is None:
        return None, (
            jsonify(
                {
                    "error": "Invalid or missing JSON body. "
                    "Ensure Content-Type is set to application/json."
                }
            ),
            400,
        )
    return data, None


def close_db(cursor, connection):
    """Safely close database cursor and connection."""
    if cursor is not None:
        try:
            cursor.close()
        except Exception:
            pass
    if connection is not None:
        try:
            if connection.is_connected():
                connection.close()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Frontend Route
# ---------------------------------------------------------------------------

@app.route("/", methods=["GET"])
def index():
    """Render the main Attendance Management System web interface."""
    return render_template("index.html")


# ---------------------------------------------------------------------------
# REST API Endpoints
# ---------------------------------------------------------------------------

@app.route("/attendance", methods=["POST"])
def create_attendance():
    """
    Create a new attendance record.

    Method: POST
    Endpoint: /attendance
    Expected JSON: student_id, student_name, department, attendance_date, status
    """
    data, error_response = parse_json_body()
    if error_response:
        return error_response

    cleaned, validation_errors = validate_attendance_data(data, require_student_id=True)
    if validation_errors:
        return (
            jsonify(
                {
                    "error": "Validation failed",
                    "details": validation_errors,
                }
            ),
            400,
        )

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        query = """
            INSERT INTO attendance (student_id, student_name, department, attendance_date, status)
            VALUES (%s, %s, %s, %s, %s)
        """
        values = (
            cleaned["student_id"],
            cleaned["student_name"],
            cleaned["department"],
            cleaned["attendance_date"],
            cleaned["status"],
        )
        cursor.execute(query, values)
        connection.commit()

        return (
            jsonify(
                {
                    "message": "Attendance added successfully",
                    "id": cursor.lastrowid,
                }
            ),
            201,
        )
    except MySQLError as err:
        if connection is not None:
            connection.rollback()
        return (
            jsonify(
                {
                    "error": "Database error while creating attendance record",
                    "details": str(err),
                }
            ),
            500,
        )
    except Exception as err:
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred",
                    "details": str(err),
                }
            ),
            500,
        )
    finally:
        close_db(cursor, connection)


@app.route("/attendance", methods=["GET"])
def get_all_attendance():
    """
    Retrieve all attendance records with optional filtering and sorting.

    Method: GET
    Endpoint: /attendance
    Optional query params: student_id, student_name, date, status, sort_by, order
    """
    connection = None
    cursor = None
    try:
        student_id_filter = request.args.get("student_id", "").strip()
        student_name_filter = request.args.get("student_name", "").strip()
        date_filter = request.args.get("date", "").strip()
        status_filter = request.args.get("status", "").strip()
        sort_by = request.args.get("sort_by", "attendance_date").strip()
        sort_order = request.args.get("order", "desc").strip().lower()

        # Build WHERE clauses strictly with parameterized values
        clauses = []
        params = []

        if student_id_filter:
            clauses.append("student_id LIKE %s")
            params.append(f"%{student_id_filter}%")

        if student_name_filter:
            clauses.append("student_name LIKE %s")
            params.append(f"%{student_name_filter}%")

        if date_filter:
            try:
                datetime.strptime(date_filter, "%Y-%m-%d")
            except ValueError:
                return (
                    jsonify({"error": "Query parameter 'date' must be in YYYY-MM-DD format."}),
                    400,
                )
            clauses.append("attendance_date = %s")
            params.append(date_filter)

        if status_filter:
            if status_filter not in VALID_STATUSES:
                return (
                    jsonify({"error": "Query parameter 'status' must be 'Present' or 'Absent'."}),
                    400,
                )
            clauses.append("status = %s")
            params.append(status_filter)

        # Restrict ORDER BY column and direction using strict allowlists
        order_column = ALLOWED_SORT_COLUMNS.get(sort_by, "attendance_date")
        order_direction = "ASC" if sort_order == "asc" else "DESC"

        query = (
            "SELECT id, student_id, student_name, department, attendance_date, status, created_at "
            "FROM attendance"
        )
        if clauses:
            query += " WHERE " + " AND ".join(clauses)
        query += f" ORDER BY {order_column} {order_direction}, id DESC"

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(query, tuple(params))
        rows = cursor.fetchall()

        records = [serialize_record(row) for row in rows]
        return jsonify(records), 200
    except MySQLError as err:
        return (
            jsonify(
                {
                    "error": "Database error while fetching attendance records",
                    "details": str(err),
                }
            ),
            500,
        )
    except Exception as err:
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred",
                    "details": str(err),
                }
            ),
            500,
        )
    finally:
        close_db(cursor, connection)


@app.route("/attendance/<int:attendance_id>", methods=["GET"])
def get_attendance_by_id(attendance_id):
    """
    Retrieve a single attendance record by its primary key ID.

    Method: GET
    Endpoint: /attendance/<id>
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        query = """
            SELECT id, student_id, student_name, department, attendance_date, status, created_at
            FROM attendance
            WHERE id = %s
        """
        cursor.execute(query, (attendance_id,))
        row = cursor.fetchone()

        if row is None:
            return jsonify({"error": f"Attendance record with ID {attendance_id} not found"}), 404

        return jsonify(serialize_record(row)), 200
    except MySQLError as err:
        return (
            jsonify(
                {
                    "error": "Database error while fetching attendance record",
                    "details": str(err),
                }
            ),
            500,
        )
    except Exception as err:
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred",
                    "details": str(err),
                }
            ),
            500,
        )
    finally:
        close_db(cursor, connection)


@app.route("/attendance/<int:attendance_id>", methods=["PUT"])
def update_attendance(attendance_id):
    """
    Update an existing attendance record.

    Method: PUT
    Endpoint: /attendance/<id>
    Updatable fields: student_name, department, attendance_date, status
    """
    data, error_response = parse_json_body()
    if error_response:
        return error_response

    cleaned, validation_errors = validate_attendance_data(data, require_student_id=False)
    if validation_errors:
        return (
            jsonify(
                {
                    "error": "Validation failed",
                    "details": validation_errors,
                }
            ),
            400,
        )

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        # Verify record exists first so identical updates still return 200 OK
        cursor.execute("SELECT id FROM attendance WHERE id = %s", (attendance_id,))
        if cursor.fetchone() is None:
            return jsonify({"error": f"Attendance record with ID {attendance_id} not found"}), 404

        query = """
            UPDATE attendance
            SET student_name = %s,
                department = %s,
                attendance_date = %s,
                status = %s
            WHERE id = %s
        """
        values = (
            cleaned["student_name"],
            cleaned["department"],
            cleaned["attendance_date"],
            cleaned["status"],
            attendance_id,
        )
        cursor.execute(query, values)
        connection.commit()

        return jsonify({"message": "Attendance updated successfully"}), 200
    except MySQLError as err:
        if connection is not None:
            connection.rollback()
        return (
            jsonify(
                {
                    "error": "Database error while updating attendance record",
                    "details": str(err),
                }
            ),
            500,
        )
    except Exception as err:
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred",
                    "details": str(err),
                }
            ),
            500,
        )
    finally:
        close_db(cursor, connection)


@app.route("/attendance/<int:attendance_id>", methods=["DELETE"])
def delete_attendance(attendance_id):
    """
    Delete an attendance record by its primary key ID.

    Method: DELETE
    Endpoint: /attendance/<id>
    """
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("DELETE FROM attendance WHERE id = %s", (attendance_id,))
        connection.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": f"Attendance record with ID {attendance_id} not found"}), 404

        return jsonify({"message": "Attendance deleted successfully"}), 200
    except MySQLError as err:
        if connection is not None:
            connection.rollback()
        return (
            jsonify(
                {
                    "error": "Database error while deleting attendance record",
                    "details": str(err),
                }
            ),
            500,
        )
    except Exception as err:
        return (
            jsonify(
                {
                    "error": "An unexpected server error occurred",
                    "details": str(err),
                }
            ),
            500,
        )
    finally:
        close_db(cursor, connection)


# ---------------------------------------------------------------------------
# JSON Error Handlers
# ---------------------------------------------------------------------------

@app.errorhandler(400)
def handle_bad_request(err):
    return jsonify({"error": "Bad Request", "details": str(err)}), 400


@app.errorhandler(404)
def handle_not_found(_err):
    return jsonify({"error": "Resource not found"}), 404


@app.errorhandler(405)
def handle_method_not_allowed(_err):
    return jsonify({"error": "Method not allowed"}), 405


@app.errorhandler(500)
def handle_internal_server_error(_err):
    return jsonify({"error": "Internal server error"}), 500


if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "true").lower() in ("true", "1", "yes")
    app.run(host=host, port=port, debug=debug)
