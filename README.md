# Attendance Management System

A full-stack **Attendance Management System** built using **Python Flask**, **MySQL**, **HTML**, **CSS**, **JavaScript**, and **Bootstrap**. The application provides a RESTful API for managing attendance records and a responsive web interface for performing complete CRUD (Create, Read, Update, Delete) operations.

---

##  Features

### Attendance Management
- Add new attendance records
- View all attendance records
- Update existing attendance details
- Delete attendance records with confirmation
- Search by Student ID
- Search by Student Name
- Filter by Attendance Date
- Filter by Attendance Status
- Sort records by Student ID or Attendance Date
- Refresh attendance list
- Display total attendance records

### REST API
- Create Attendance
- Get All Attendance
- Get Attendance by ID
- Update Attendance
- Delete Attendance

### Frontend Features
- Responsive Bootstrap UI
- Dashboard
- Attendance Form
- Attendance Table
- Success & Error Alerts
- Loading Spinner during API requests
- Dynamic table updates without page reload
- Responsive design for desktop and mobile

### Backend Features
- Python Flask REST API
- MySQL Database Integration
- Parameterized SQL Queries (SQL Injection Prevention)
- JSON Responses
- Input Validation
- Exception Handling
- Proper HTTP Status Codes
- Clean and Modular Code Structure

---

# Technologies Used

## Frontend
- HTML5
- CSS3
- Bootstrap 5
- JavaScript (ES6)
- Fetch API

## Backend
- Python 3
- Flask
- Flask-CORS

## Database
- MySQL 8.0
- mysql-connector-python

## API Testing
- Postman

---

# Project Structure

```text
attendance_system/
│
├── app.py
├── database.py
├── schema.sql
├── requirements.txt
├── README.md
├── postman_collection.json
├── .env.example
│
├── templates/
│   └── index.html
│
├── static/
│   ├── css/
│   │    └── style.css
│   │
│   ├── js/
│   │    └── app.js
│   │
│   └── images/
│        └── logo.svg
│
└── tests/
     └── test_api.py
```

---

#  Database Schema

Database Name

```text
attendance_db
```

Table Name

```text
attendance
```

| Column | Type |
|---------|------|
| id | INT AUTO_INCREMENT PRIMARY KEY |
| student_id | VARCHAR(20) |
| student_name | VARCHAR(100) |
| department | VARCHAR(100) |
| attendance_date | DATE |
| status | ENUM('Present','Absent') |
| created_at | TIMESTAMP |

---

#  Installation

## 1. Clone Repository

```bash
git clone <repository-url>
cd attendance_system
```

---

## 2. Create Virtual Environment

```bash
python -m venv venv
```

Activate

Windows

```bash
.\venv\Scripts\Activate.ps1
```

Linux / macOS

```bash
source venv/bin/activate
```

---

## 3. Install Dependencies

```bash
pip install -r requirements.txt
```

---

## 4. Configure Environment Variables

Copy

```text
.env.example
```

Rename to

```text
.env
```

Update

```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=attendance_db
```

---

## 5. Create Database

Run

```bash
mysql -u root -p < schema.sql
```

or

```bash
python database.py
```

---

## 6. Start Flask Server

```bash
python app.py
```

Server

```text
http://127.0.0.1:5000
```

---

#  REST API Endpoints

| Method | Endpoint | Description |
|----------|----------------|-----------------------------|
| POST | /attendance | Create Attendance |
| GET | /attendance | Get All Attendance |
| GET | /attendance/<id> | Get Attendance by ID |
| PUT | /attendance/<id> | Update Attendance |
| DELETE | /attendance/<id> | Delete Attendance |

---

# API Examples

## Create Attendance

### POST

```http
POST /attendance
```

Request

```json
{
    "student_id":"101",
    "student_name":"Aarthi",
    "department":"CSE AIML",
    "attendance_date":"2026-12-28",
    "status":"Present"
}
```

Response

```json
{
    "message":"Attendance added successfully",
    "id":1
}
```

Status Code

```text
201 Created
```

---

## Get All Attendance

### GET

```http
GET /attendance
```

Response

```json
[
   {
      "id":1,
      "student_id":"101",
      "student_name":"Aarthi"
   }
]
```

Status Code

```text
200 OK
```

---

## Get Attendance by ID

### GET

```http
GET /attendance/1
```

Status

```text
200 OK
```

If record not found

```json
{
    "error":"Attendance record not found"
}
```

Status

```text
404 Not Found
```

---

## Update Attendance

### PUT

```http
PUT /attendance/1
```

Request

```json
{
    "student_name":"Aarthi A",
    "department":"CSE AIML",
    "attendance_date":"2026-12-29",
    "status":"Absent"
}
```

Response

```json
{
    "message":"Attendance updated successfully"
}
```

Status

```text
200 OK
```

---

## Delete Attendance

### DELETE

```http
DELETE /attendance/1
```

Response

```json
{
    "message":"Attendance deleted successfully"
}
```

Status

```text
200 OK
```

---

#  API Testing Using Postman

Import

```text
postman_collection.json
```

into Postman.

Test the following endpoints:

### POST

```
POST /attendance
```

### GET

```
GET /attendance
```

### GET by ID

```
GET /attendance/1
```

### PUT

```
PUT /attendance/1
```

### DELETE

```
DELETE /attendance/1
```

Headers

```text
Content-Type: application/json
Accept: application/json
```

---

# Validation

The application validates:

- Student ID cannot be empty
- Student Name cannot be empty
- Attendance Date cannot be empty
- Status must be Present or Absent

Returns

```text
400 Bad Request
```

for invalid input.

---

# HTTP Status Codes

| Status Code | Meaning |
|--------------|----------------------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request |
| 404 | Not Found |
| 500 | Internal Server Error |

---

#  Security

- Parameterized SQL Queries
- SQL Injection Protection
- Input Validation
- Exception Handling
- JSON Response Standardization

---

#  Application Workflow

```text
User
   │
   ▼
Frontend (HTML + Bootstrap + JavaScript)
   │
   ▼
Fetch API
   │
   ▼
Flask REST API
   │
   ▼
MySQL Database
   │
   ▼
JSON Response
   │
   ▼
Frontend Updates Automatically
```

---

#  Future Enhancements

- User Authentication (Login/Register)
- JWT Token Authentication
- Role-Based Access Control
- Export Attendance to Excel/PDF
- Attendance Analytics Dashboard
- Pagination
- Email Notifications
- Docker Deployment
- Cloud Database Integration

---



---

# 📄 License

This project is developed for educational purposes and learning REST API development using Flask and MySQL.
