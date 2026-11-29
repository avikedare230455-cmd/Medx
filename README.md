# Medx - Healthcare & Clinic Management System

Medx is a full-stack Healthcare & Clinic Management System featuring a backend RESTful API and a responsive Frontend Web Portal. It manages user roles (`Admin`, `Receptionist`, `Patient`), doctor consultation schedules, appointment bookings with conflict detection, patient check-in visits, clinical diagnoses, prescriptions, and laboratory test reports with document uploads.

---

## Features

- **Interactive Frontend Web Portal**:
  - Clean, responsive dashboard rendered directly by the Express server.
  - Role-tailored dashboards and permission controls (`Admin`, `Receptionist`, `Patient`).
  - Doctor directory with live specialization filter and search.
  - Interactive appointment booking with doctor selection, date/time pickers, and real-time conflict handling.
  - Consultation check-ins with diagnosis and prescription records.
  - Lab test manager with drag-and-drop / file selector for PDF & image test reports.
  - Admin user management with live account status toggle (`Active`, `Inactive`, `Blocked`) and role switcher.
  - Quick Demo login buttons for instant evaluation.

- **Authentication & RBAC (Role-Based Access Control)**:
  - Roles: `Admin`, `Receptionist`, `Patient`
  - JWT token-based authentication with bcrypt password encryption
  - Profile management & secure password changing
  - Admin controls for user status (`Active`, `Inactive`, `Blocked`) and role assignment

- **Doctor Directory & Scheduling**:
  - Doctor profiles with specializations, email, mobile, and consultation timings
  - Filter and search doctors by specialization and name
  - Active appointment protection prior to doctor deletion

- **Appointment Booking & Conflict Detection**:
  - Patients can book, view, cancel, and reschedule their own appointments
  - Receptionists and Admins can manage all bookings and update statuses (`Pending`, `Confirmed`, `Cancelled`, `Visited`)
  - Automated slot conflict detection to prevent double-booking doctors
  - Email alerts and notifications via Nodemailer on booking creation, status updates, and rescheduling

- **Patient Visits & Consultation Records**:
  - Check-in and record patient visits against existing bookings
  - Automatically transitions booking status to `Visited`
  - Doctor consultation history tracking

- **Diagnoses & Prescriptions**:
  - Record diagnosed diseases and medical prescriptions linked to each visit
  - Prescriptions tracking per consultation

- **Laboratory Tests & Report Uploads**:
  - Prescribe laboratory tests linked to visits and diagnosed conditions
  - Upload PDF/image test reports using `express-fileupload`
  - Static file hosting under `/uploads/reports/` with automatic directory management and cleanup

- **Robust Architecture**:
  - Global centralized error handling (Mongoose validations, duplicate key codes, ObjectId cast errors, JWT errors)
  - Standardized JSON responses (`successResponse` and `errorResponse`)
  - Automated test suite using Node.js native test runner (`node:test`)
  - Auto-seeding default Admin account on initial startup

---

## Tech Stack

- **Runtime**: Node.js (v20+ / v22+)
- **Backend Framework**: Express 5
- **Database**: MongoDB with Mongoose ODM
- **Frontend**: Responsive Single Page Web App (HTML5, CSS3, ES6+ Modular JavaScript)
- **Authentication**: JSON Web Tokens (`jsonwebtoken`) & `bcrypt`
- **File Uploads**: `express-fileupload`
- **Email Notifications**: `nodemailer`
- **Security & Utilities**: `cors`, native environment loader

---

## Project Structure

```text
Medx/
├── Medx.postman_collection.json # Ready-to-import Postman API collection
├── package.json                 # Dependencies and npm scripts
├── server.js                    # Server startup and database bootstrap
├── .env.example                 # Sample environment configuration
├── .gitignore                   # Git ignore rules
├── public/                      # Frontend Web Portal
│   ├── index.html               # Responsive portal shell and modal templates
│   ├── css/
│   │   └── styles.css           # Modern medical-grade CSS design system
│   └── js/
│       ├── api.js               # Unified API client & toast notifications
│       ├── auth.js              # Authentication, profile & role permissions
│       ├── doctors.js           # Doctor directory and CRUD
│       ├── bookings.js          # Appointment scheduling & conflict handling
│       ├── visits.js            # Patient check-ins & clinical prescriptions
│       ├── tests.js             # Lab tests & document uploads
│       ├── users.js             # Admin user management & access control
│       └── app.js               # Application coordinator & stats dashboard
├── src/
│   ├── app.js                   # Express application and route mounting
│   ├── config/
│   │   └── env.js               # Environment variables and configuration defaults
│   ├── controllers/
│   │   ├── authController.js    # Register, login, profile, password change
│   │   ├── bookingController.js # Appointment booking, conflict check, status
│   │   ├── diseaseController.js # Diagnoses and prescriptions
│   │   ├── doctorController.js  # Doctor CRUD and specialization filters
│   │   ├── testController.js    # Lab tests and report file uploads
│   │   ├── userController.js    # User management, role/status updates
│   │   └── visitController.js   # Patient visits and medical history
│   ├── db/
│   │   ├── adminseeder.js       # Admin user initialization
│   │   └── db.js                # MongoDB connection handler
│   ├── middleware/
│   │   ├── auth.js              # Token authentication & role authorization
│   │   └── errorHandler.js      # Global error handling middleware
│   ├── model/
│   │   └── dbmodel.js           # Mongoose schemas (User, Doctor, Booking, Visit, VisitDisease, Test)
│   ├── routes/
│   │   ├── authRoutes.js        # /api/auth
│   │   ├── bookingRoutes.js     # /api/bookings
│   │   ├── diseaseRoutes.js     # /api/diseases
│   │   ├── doctorRoutes.js      # /api/doctors
│   │   ├── testRoutes.js        # /api/tests
│   │   ├── userRoutes.js        # /api/users
│   │   └── visitRoutes.js       # /api/visits
│   └── utils/
│       ├── mailer.js            # Nodemailer integration & notifications
│       └── response.js          # Unified response formatting
├── tests/
│   └── medx.test.js             # Automated unit & integration test suite (33 tests)
└── uploads/
    └── reports/                 # Stored medical report files
```

---

## Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v20 or higher recommended)
- [MongoDB](https://www.mongodb.com/) (running locally on `mongodb://localhost:27017` or MongoDB Atlas URI)

### 2. Configuration
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Default configuration values:
```ini
PORT=3000
MONGO_URI=mongodb://localhost:27017/Medx
JWT_SECRET=medx_super_secret_jwt_key_2026
JWT_EXPIRES_IN=24h

ADMIN_NAME=Avi Kedare
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=admin123
ADMIN_MOBILE=1234567890

EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=no-reply@medx.com
```

### 3. Installation
Dependencies are already installed in `node_modules/`. To reinstall or update:
```bash
npm install
```

### 4. Running the Tests
Execute the native automated test suite:
```bash
npm test
```
All 33 unit, controller, model, middleware, and route integration tests will run.

### 5. Starting the Server & Accessing the Frontend
Start the production server:
```bash
npm start
```
On boot, MongoDB connects and seeds the default administrator account (`admin@example.com` / `admin123`).

- **Open the Web Portal**: Open your browser and navigate to:
  ```text
  http://localhost:3000/
  ```
  *(or `http://localhost:3000/portal`)*

- **Quick Demo Evaluation Logins**:
  - **Admin**: `admin@example.com` / `admin123` (Full clinic management, add doctors, manage roles)
  - **Receptionist**: `reception@medx.com` / `reception123` (Patient check-in, bookings, prescriptions)
  - **Patient**: `patient@medx.com` / `patient123` (Book appointments, view history & lab reports)
  *(Quick-login buttons are also provided right on the top navbar of the portal!)*

---

## API Endpoints Overview

### Health & Information
- `GET /` - API index and available endpoints
- `GET /health` or `GET /api/health` - Server uptime & health status

### Authentication & Profile (`/api/auth`)
- `POST /api/auth/register` - Register a new patient (or Admin/Receptionist if authorized)
- `POST /api/auth/login` - Authenticate using email or mobile and receive JWT
- `GET /api/auth/me` - Get current user profile (requires Bearer token)
- `PUT /api/auth/profile` - Update name, email, or mobile
- `PUT /api/auth/change-password` - Change current password

### User Management (`/api/users`)
- `GET /api/users` - List users with role/status filters and pagination *(Admin, Receptionist)*
- `GET /api/users/:id` - Get user details
- `PATCH /api/users/:id/status` - Update status (`Active`, `Inactive`, `Blocked`) *(Admin)*
- `PATCH /api/users/:id/role` - Update role (`Admin`, `Receptionist`, `Patient`) *(Admin)*
- `DELETE /api/users/:id` - Delete user account *(Admin)*

### Doctors (`/api/doctors`)
- `GET /api/doctors` - List doctors with search and specialization filters
- `GET /api/doctors/:id` - Get doctor profile and upcoming booking stats
- `POST /api/doctors` - Add a doctor profile *(Admin)*
- `PUT /api/doctors/:id` - Update doctor profile *(Admin)*
- `DELETE /api/doctors/:id` - Delete doctor (blocked if active bookings exist) *(Admin)*

### Appointments & Bookings (`/api/bookings`)
- `POST /api/bookings` - Book an appointment (with conflict check & email alert)
- `GET /api/bookings` - List appointments (Patients see their own; Staff sees all)
- `GET /api/bookings/:id` - Get appointment details
- `PATCH /api/bookings/:id/status` - Update status (`Pending`, `Confirmed`, `Cancelled`, `Visited`)
- `PATCH /api/bookings/:id/reschedule` - Reschedule date/time (with conflict check)
- `DELETE /api/bookings/:id` - Delete booking *(Admin)*

### Patient Visits (`/api/visits`)
- `POST /api/visits` - Record a patient visit; automatically marks booking as `Visited` *(Receptionist, Admin)*
- `GET /api/visits` - List visits with pagination & search
- `GET /api/visits/:id` - Get visit details with diagnoses, prescriptions, and tests
- `PUT /api/visits/:id` - Update visit details
- `DELETE /api/visits/:id` - Delete visit and associated records *(Admin)*
- `POST /api/visits/:visitId/diseases` - Add diagnosis and prescription to a visit
- `GET /api/visits/:visitId/diseases` - Get all prescriptions for a visit

### Diagnoses & Prescriptions (`/api/diseases`)
- `POST /api/diseases` - Record disease and prescription
- `PUT /api/diseases/:id` - Update disease/prescription record
- `DELETE /api/diseases/:id` - Delete disease and dependent tests

### Lab Tests & Reports (`/api/tests`)
- `POST /api/tests` - Add test record and upload report file (`multipart/form-data`)
- `GET /api/tests` - List lab tests
- `GET /api/tests/:id` - Get test record and report path
- `PUT /api/tests/:id` - Update test or replace report file
- `DELETE /api/tests/:id` - Delete test record and clean up file on disk

---

## Testing with Postman

Import the file [Medx.postman_collection.json](file:///c:/Practice/training/Medx/Medx.postman_collection.json) directly into Postman.
- Set the `baseUrl` collection variable (default `http://localhost:3000`).
- Execute `Login (Admin)` or `Register Patient` to receive a JWT token.
- Set the `token` collection variable to authenticate subsequent requests automatically.
