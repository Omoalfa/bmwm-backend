# API Guide: Education Platform Endpoints

This document lists the endpoints added during the recent development phases, including Quiz Questions, Assessments, Payments, and Enrollment.

## 1. Quiz Questions Module
Manage the question bank for lessons and final exams.

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/questions` | Create a single quiz question. | Instructor/Admin |
| `POST` | `/questions/bulk-upload` | Bulk upload questions via CSV/Excel. Uses query params `courseId` and optional `lessonId`. | Instructor/Admin |
| `GET` | `/questions/lesson/:lessonId` | Get all questions assigned to a specific lesson. | Instructor/Admin |
| `GET` | `/questions/course/:courseId` | Get all questions for a course (includes lesson and course-only questions). | Instructor/Admin |

## 2. Assessment Module
Handle quiz attempts, scoring, and progress tracking.

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/assessments/start` | Start a new attempt. Returns shuffled questions without answers. | Student |
| `POST` | `/assessments/:attemptId/submit` | Submit answers for an attempt and receive the score/result. | Student |
| `GET` | `/lessons/course/:courseId/with-status` | Get all lessons with `isCompleted` and `isLocked` flags. | Student |
| `POST` | `/lessons/:id/access` | Update the student's `currentLesson` progress. | Student |

## 3. Enrollment & Payments
Handle course registration and Paystack integration.

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/enrollment/enroll` | Directly enroll in a **Free** (Price = 0) course. | Student |
| `POST` | `/payments/init` | Initialize a Paystack transaction for a **Paid** course. | Student |
| `POST` | `/payments/paystack/webhook` | Paystack Webhook handler. Automatically enrolls student on success. | Public |

## 4. Administrative / Seeding
Internal tools for system setup.

| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/seed/admin` | Generate the initial system administrator user. | Public |
| `POST` | `/seed/questions` | Populate all existing lessons with 10-15 sample questions each. | Admin |

---

### Implementation Notes:
- **Locking Logic**: A lesson is `isLocked: true` if the student has not yet **attempted** the quiz of the preceding lesson.
- **Final Exam Prerequisite**: A student must have **completed** (passed the quiz) all lessons in a course to start the final exam.
- **Paystack Amount**: Transmits the `course.price` directly. Ensure the database stores values in the correct unit (Kobo for NGN).
