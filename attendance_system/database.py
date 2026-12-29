"""
database.py
Handles MySQL database connection and optional schema initialization
for the Attendance Management System.
"""

import os
import mysql.connector
from mysql.connector import Error

# Load environment variables from a .env file if python-dotenv is installed
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def get_db_config(include_database=True):
    """Build the MySQL connection configuration dictionary from environment variables."""
    config = {
        "host": os.getenv("DB_HOST", "localhost"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.getenv("DB_USER", "root"),
        "password": os.getenv("DB_PASSWORD", ""),
    }
    if include_database:
        config["database"] = os.getenv("DB_NAME", "attendance_db")
    return config


def get_db_connection():
    """
    Create and return a new MySQL database connection.

    Raises:
        mysql.connector.Error: If connecting to MySQL fails.
    """
    try:
        connection = mysql.connector.connect(**get_db_config(include_database=True))
        return connection
    except Error as err:
        raise Error(f"Database connection error: {err}") from err


def init_db():
    """
    Create the `attendance_db` database and `attendance` table if they do not exist.
    Can be executed directly via `python database.py`.
    """
    db_name = os.getenv("DB_NAME", "attendance_db")
    connection = None
    cursor = None
    try:
        connection = mysql.connector.connect(**get_db_config(include_database=False))
        cursor = connection.cursor()

        # Identifier names cannot be parameterized with %s, so restrict safely
        if not db_name.replace("_", "").isalnum():
            raise ValueError(f"Invalid database name: {db_name}")

        cursor.execute(
            f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
            "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cursor.execute(f"USE `{db_name}`")

        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS attendance (
                id INT AUTO_INCREMENT PRIMARY KEY,
                student_id VARCHAR(20) NOT NULL,
                student_name VARCHAR(100) NOT NULL,
                department VARCHAR(100),
                attendance_date DATE,
                status ENUM('Present', 'Absent'),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        connection.commit()
        print(f"Database '{db_name}' and table 'attendance' are ready.")
    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


if __name__ == "__main__":
    init_db()
