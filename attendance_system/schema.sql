-- ============================================================
-- Attendance Management System - MySQL Database Schema
-- ============================================================

-- Create the database if it does not already exist
CREATE DATABASE IF NOT EXISTS attendance_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

-- Select the database
USE attendance_db;

-- Create the attendance table
CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    department VARCHAR(100),
    attendance_date DATE,
    status ENUM('Present', 'Absent'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Optional sample records for quick testing (uncomment to insert)
-- INSERT INTO attendance (student_id, student_name, department, attendance_date, status)
-- VALUES
--     ('101', 'Aarthi', 'CSE AIML', '2026-12-28', 'Present'),
--     ('102', 'Karthik R', 'CSE AIML', '2026-12-28', 'Present'),
--     ('103', 'Priya S', 'IT', '2026-12-28', 'Absent'),
--     ('104', 'Vikram M', 'ECE', '2026-12-27', 'Present');
