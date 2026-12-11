# RecoverCare – Post-Surgical Recovery Platform 🏥

**RecoverCare** is a post-surgical recovery and patient monitoring platform designed to support patients during their recovery journey and help healthcare professionals monitor their progress.

The platform provides separate interfaces for patients and medical staff, making post-operative care management, symptom monitoring, medication tracking, and communication easier.

## 🎯 Project Objective

The main objective of RecoverCare is to improve post-surgical follow-up by providing a centralized platform where patients can monitor their recovery and healthcare professionals can review patient updates, track symptoms, and identify cases that may require attention.

## ✨ Key Features

### 1. Patient Portal
- View personal recovery information.
- Monitor post-surgical health status.
- Report symptoms and recovery-related concerns.
- Track prescribed medications.
- Monitor medication doses and missed doses.
- Communicate with the assigned healthcare team.

### 2. Medical Staff Portal
- View patient information and recovery status.
- Monitor patients according to their assigned roles.
- Review reported symptoms and risk levels.
- Track patient recovery progress.
- Communicate with patients and other healthcare professionals.
- Identify cases requiring urgent attention.

### 3. Symptom Assessment & Risk Monitoring
- Collect patient symptom information.
- Assess reported symptoms.
- Categorize cases into Low, Moderate, and Critical risk levels.
- Generate symptom summaries and recommended follow-up actions.
- Support escalation of concerning cases.

### 4. Medication Management
- Maintain medication schedules.
- Display dosage and frequency information.
- Track taken, missed, skipped, and pending doses.
- View medication instructions and schedules.

### 5. Prescription Document Processing
- Upload prescription documents.
- Extract text from PDF and DOCX files.
- Generate structured medication information for review.

### 6. Patient–Healthcare Team Communication
- Enable communication between patients and medical staff.
- Support staff-to-patient and internal team messages.
- Highlight urgent and critical messages.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend development |
| TypeScript | Type-safe development |
| Vite | Development server and build tool |
| Tailwind CSS | UI styling |
| JavaScript | Application logic |
| Flask | Separate AI-service API |
| Python | AI-service development |
| MongoDB Atlas | Planned cloud database integration |
| Mammoth.js | DOCX document text extraction |
| PDF.js | PDF document processing |

## 📂 Project Structure

```text
PostCare/
│
├── index.html
├── package.json
├── vite.config.ts
│
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    │
    └── utils/
        └── cn.ts
```

The React frontend and Python AI service are maintained as separate components.

## ⚙️ Installation & Setup

### Prerequisites

- Node.js
- npm
- Python 3.x (for the separate AI service)
- Visual Studio Code

### Step 1: Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
```

### Step 2: Navigate to the Project

```bash
cd PostCare
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Development Server

```bash
npm run dev
```

### Step 5: Open in Browser

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

## 💡 Future Enhancements

- Complete integration between the React frontend and Flask AI service.
- MongoDB Atlas integration for persistent cloud-based patient records.
- Real-time patient monitoring and notifications.
- Improved AI-based symptom assessment.
- Secure authentication and role-based access control.
- Deployment for real-world accessibility.

## ⚠️ Disclaimer

RecoverCare is an academic software project and is intended for demonstration and development purposes. Its symptom assessment and risk categorization features are not a substitute for professional medical diagnosis, treatment, or emergency medical care.

## 👩‍💻 Project

**Project Name:** RecoverCare – Post-Surgical Recovery Platform

**Domain:** Healthcare Technology | Artificial Intelligence | Web Development

**Purpose:** Improving post-operative patient monitoring and recovery management through technology.
