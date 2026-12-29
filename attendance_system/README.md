# Attendance Management System

A full-stack **Attendance Management System** built with **Python Flask**, **MySQL**, and **HTML, CSS, JavaScript (Bootstrap 5)**. It provides complete CRUD (Create, Read, Update, Delete) operations via REST APIs using parameterized SQL queries, along with a responsive web interface and ready-to-import Postman collection.

---

## Project Structure

```text
attendance_system/
├── app.py                     # Flask REST API backend & frontend route
├── database.py                # MySQL connection helper & DB initializer
├── requirements.txt           # Python dependencies
├── schema.sql                 # SQL script to create attendance_db & attendance table
├── .env.example               # Environment variables template
├── postman_collection.json    # Importable Postman Collection (v2.1)
├── templates/
│   └── index.html             # Responsive Bootstrap 5 UI (Dashboard, Form, List)
├── static/
│   ├── css/
│   │   └── style.css          # Custom styling
│   ├── js/
│   │   └── app.js             # Fetch API integration, validation, search/filter/sort
│   └── images/
│       └── logo.svg           # Brand icon & favicon
└── tests/
    └── test_api.py            # Automated API unit tests (mocked MySQL)
```

---

## Setup Instructions

### 1. Create the MySQL Database & Table

Open MySQL Workbench or the MySQL CLI and run `schema.sql`:

```bash
mysql -u root -p < schema.sql
```

Or execute the SQL statements manually:

```sql
CREATE DATABASE IF NOT EXISTS attendance_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE attendance_db;

CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    department VARCHAR(100),
    attendance_date DATE,
    status ENUM('Present', 'Absent'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and update your MySQL password:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Edit `.env`:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_NAME=attendance_db

FLASK_HOST=127.0.0.1
FLASK_PORT=5000
FLASK_DEBUG=true
```

### 3. Install Python Dependencies

From inside `attendance_system/`:

```bash
python -m venv venv

# Windows (PowerShell)
.\venv\Scripts\Activate.ps1

# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
```

*(Optional)* You can also verify/create the database and table directly using Python:

```bash
python database.py
```

### 4. Run the Flask Application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

---

## Features

- **Dashboard**: Total records, Present/Absent counts, Attendance Rate, Status distribution bars, Department breakdown, and Recent 5 records.
- **Attendance Form**: Add new records or edit existing ones with inline client-side and server-side validation.
- **Attendance List**: Responsive table with live search by **Student ID** and **Student Name**, filter by **Date** and **Status**, sort by **Student ID** or **Date** (dropdown or clickable column headers), **Refresh** button, and **Delete confirmation modal**.
- **Security**: Parameterized SQL queries (`%s`) everywhere, allowlisted `ORDER BY` columns, input validation, and DOM escaping to prevent XSS.
- **UX**: Loading spinner overlay, dismissible success/error alerts, and zero page reloads on CRUD/filter/sort operations.

---

## Postman API Testing Guide

Base URL: `http://127.0.0.1:5000`

> **Quick Import:** Open Postman → click **Import** → select `postman_collection.json` to load all 5 requests automatically.

### How to Test in Postman

1. Start MySQL and run `python app.py`.
2. Open Postman and click **New → HTTP Request** (or import `postman_collection.json`).
3. Set the HTTP method and endpoint URL from the sections below.
4. For `POST` and `PUT`, go to **Headers** and add `Content-Type: application/json`, then open **Body → raw → JSON** and paste the sample JSON payload.
5. Click **Send** and verify the HTTP status code and JSON response body.

---

### 1. Create Attendance

- **HTTP Method:** `POST`
- **Endpoint URL:** `http://127.0.0.1:5000/attendance`
- **Required Headers:**
  - `Content-Type: application/json`
  - `Accept: application/json`
- **JSON Request Body:**

```json
{
    "student_id": "101",
    "student_name": "Aarthi",
    "department": "CSE AIML",
    "attendance_date": "2026-12-28",
    "status": "Present"
}
```

- **Sample Success Response (`201 Created`):**

```json
{
    "message": "Attendance added successfully",
    "id": 1
}
```

- **Sample Error Response (`400 Bad Request`):**

```json
{
    "error": "Validation failed",
    "details": {
        "student_id": "Student ID cannot be empty.",
        "status": "Status must be either 'Present' or 'Absent'."
    }
}
```

- **Expected HTTP Status Codes:** `201 Created`, `400 Bad Request`, `500 Internal Server Error`

---

### 2. Get All Attendance

- **HTTP Method:** `GET`
- **Endpoint URL:** `http://127.0.0.1:5000/attendance`
- **Optional Query Parameters:** `student_id`, `student_name`, `date` (`YYYY-MM-DD`), `status` (`Present`/`Absent`), `sort_by` (`student_id`/`attendance_date`), `order` (`asc`/`desc`)
- **Required Headers:**
  - `Accept: application/json`
- **JSON Request Body:** None
- **Sample Success Response (`200 OK`):**

```json
[
    {
        "id": 1,
        "student_id": "101",
        "student_name": "Aarthi",
        "department": "CSE AIML",
        "attendance_date": "2026-12-28",
        "status": "Present",
        "created_at": "2026-12-28 17:45:32"
    }
]
```

- **Sample Error Response (`400 Bad Request` — invalid filter query):**

```json
{
    "error": "Query parameter 'status' must be 'Present' or 'Absent'."
}
```

- **Expected HTTP Status Codes:** `200 OK`, `400 Bad Request`, `500 Internal Server Error`

---

### 3. Get Attendance by ID

- **HTTP Method:** `GET`
- **Endpoint URL:** `http://127.0.0.1:5000/attendance/1`
- **Required Headers:**
  - `Accept: application/json`
- **JSON Request Body:** None
- **Sample Success Response (`200 OK`):**

```json
{
    "id": 1,
    "student_id": "101",
    "student_name": "Aarthi",
    "department": "CSE AIML",
    "attendance_date": "2026-12-28",
    "status": "Present",
    "created_at": "2026-12-28 17:45:32"
}
```

- **Sample Error Response (`404 Not Found`):**

```json
{
    "error": "Attendance record with ID 999 not found"
}
```

- **Expected HTTP Status Codes:** `200 OK`, `404 Not Found`, `500 Internal Server Error`

---

### 4. Update Attendance

- **HTTP Method:** `PUT`
- **Endpoint URL:** `http://127.0.0.1:5000/attendance/1`
- **Required Headers:**
  - `Content-Type: application/json`
  - `Accept: application/json`
- **JSON Request Body:**

```json
{
    "student_name": "Aarthi A",
    "department": "CSE AIML",
    "attendance_date": "2026-12-29",
    "status": "Absent"
}
```

- **Sample Success Response (`200 OK`):**

```json
{
    "message": "Attendance updated successfully"
}
```

- **Sample Error Response (`404 Not Found`):**

```json
{
    "error": "Attendance record with ID 999 not found"
}
```

- **Sample Error Response (`400 Bad Request`):**

```json
{
    "error": "Validation failed",
    "details": {
        "attendance_date": "Attendance Date must be in YYYY-MM-DD format."
    }
}
```

- **Expected HTTP Status Codes:** `200 OK`, `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`

---

### 5. Delete Attendance

- **HTTP Method:** `DELETE`
- **Endpoint URL:** `http://127.0.0.1:5000/attendance/1`
- **Required Headers:**
  - `Accept: application/json`
- **JSON Request Body:** None
- **Sample Success Response (`200 OK`):**

```json
{
    "message": "Attendance deleted successfully"
}
```

- **Sample Error Response (`404 Not Found`):**

```json
{
    "error": "Attendance record with ID 999 not found"
}
```

- **Expected HTTP Status Codes:** `200 OK`, `404 Not Found`, `500 Internal Server Error`

---

## Validation Rules

| Field | Rule |
|---|---|
| `student_id` | Required on `POST`, non-empty string, max 20 characters |
| `student_name` | Required on `POST` & `PUT`, non-empty string, max 100 characters |
| `department` | Optional string, max 100 characters |
| `attendance_date` | Required on `POST` & `PUT`, valid `YYYY-MM-DD` date |
| `status` | Required on `POST` & `PUT`, must be `'Present'` or `'Absent'` |

---

## Running Unit Tests

```bash
pytest tests/test_api.py -v
```
