# Lawyer Registration Platform (BE Project)

A full-stack legal case management platform that connects **clients** and **lawyers**, with AI-assisted workflows for case chat, **Vakalatnama** document generation, and **Indian Bare Acts** legal Q&A via local RAG.

---

## Overview

| Layer | Technology | Purpose |
|-------|------------|---------|
| Frontend | Next.js 16, React 19, Tailwind CSS | Client & lawyer dashboards, registration, chat UI |
| Main API | Spring Boot 4, Java 21, PostgreSQL | Auth, case requests, messaging, vakalatnama storage |
| OTP service | Spring Boot (`phoneAndEmail`) | Email/phone OTP verification |
| Vakalatnama NER | FastAPI + Ollama (`gemma3:1b`) | Extract case fields from chat, generate PDF |
| Legal assistant | Flask + ChromaDB + Ollama (`Local-RAG`) | RAG over Bare Acts PDFs |

---

## Architecture

```text
┌─────────────────────────────────────────────────────────────────┐
│  Next.js Frontend (port 3000)                                   │
│  - Client / Lawyer dashboards                                   │
│  - Bottom-right AI chat (Bare Acts assistant)                   │
│  - Vakalatnama extraction panel                                 │
└────────────┬───────────────────────┬────────────────────────────┘
             │                       │
             ▼                       ▼
┌────────────────────────┐  ┌──────────────────────────────────────┐
│ Spring Boot (8081)     │  │ Python microservices                 │
│ Lawyer_Registration    │  │ - Vedant FastAPI (3001) — NER + PDF  │
│ + PostgreSQL           │  │ - Local-RAG Flask (5000) — Bare Acts │
└────────────────────────┘  └──────────────┬───────────────────────┘
                                           │
                                           ▼
                              ┌────────────────────────┐
                              │ Ollama (11434)         │
                              │ gemma3:1b              │
                              └────────────────────────┘

Optional: phoneAndEmail service (8082) + PostgreSQL DB `EmailAndPhone`
```

---

## Project structure

```text
BE_Project/
└── Lawyer_Registration/
    ├── beproject_frontend/          # Next.js web app
    ├── Backend/
    │   ├── Lawyer_Registration_backend/   # Main Spring Boot API (8081)
    │   └── phoneAndEmail/                 # OTP microservice (8082)
    └── vedant_project/
        ├── temlet_filler-new_branch/      # Vakalatnama NER + PDF (FastAPI, 3001)
        └── Local-RAG/                     # Bare Acts RAG chatbot (Flask, 5000)
```

> **Note:** `Local-RAG` may have its own nested Git repository. Commit and push it separately if needed.

---

## Prerequisites

- **Node.js** 18+ and npm
- **Java** 21 and **Maven**
- **PostgreSQL** 15+ (running on `localhost:5432`)
- **Python** 3.10+
- **Ollama** — [https://ollama.com/download](https://ollama.com/download)

Pull the Ollama model used across AI services:

```powershell
ollama pull gemma3:1b
```

---

## Services & ports

| Service | Port | Path |
|---------|------|------|
| Next.js frontend | 3000 | `Lawyer_Registration/beproject_frontend` |
| Main Spring Boot API | 8081 | `Lawyer_Registration/Backend/Lawyer_Registration_backend` |
| OTP service | 8082 | `Lawyer_Registration/Backend/phoneAndEmail` |
| Vakalatnama / NER API | 3001 | `Lawyer_Registration/vedant_project/temlet_filler-new_branch` |
| Local-RAG (Bare Acts) | 5000 | `Lawyer_Registration/vedant_project/Local-RAG` |
| Ollama | 11434 | System service |
| PostgreSQL | 5432 | — |

---

## Database setup

### Main backend (`lawyer_registration_db`)

Create the database in PostgreSQL:

```sql
CREATE DATABASE lawyer_registration_db;
```

Configure credentials in:

`Lawyer_Registration/Backend/Lawyer_Registration_backend/src/main/resources/application.properties`

Or set environment variables before starting:

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://localhost:5432/lawyer_registration_db"
$env:SPRING_DATASOURCE_USERNAME = "postgres"
$env:SPRING_DATASOURCE_PASSWORD = "your_password"
```

Start PostgreSQL (Windows example):

```powershell
Start-Service postgresql-x64-15
```

### OTP service (`EmailAndPhone`)

Separate database for the `phoneAndEmail` microservice. See `Backend/phoneAndEmail/src/main/resources/application.properties`.

---

## Installation

### 1. Frontend

```powershell
cd Lawyer_Registration/beproject_frontend
npm install
```

Create `.env.local` (optional overrides):

```env
BACKEND_URL=http://127.0.0.1:8081
VEDANT_SERVICE_URL=http://127.0.0.1:3001
BARE_ACTS_BOT_URL=http://127.0.0.1:5000
```

### 2. Main Spring Boot backend

```powershell
cd Lawyer_Registration/Backend/Lawyer_Registration_backend
mvn clean install
```

### 3. Vakalatnama / NER service

```powershell
cd Lawyer_Registration/vedant_project/temlet_filler-new_branch
pip install -r requirements.txt
```

Uses **Ollama** at `http://localhost:11434` with model **`gemma3:1b`** (see `python-pdf-service/extraction_service.py`).

### 4. Local-RAG (Bare Acts assistant)

```powershell
cd Lawyer_Registration/vedant_project/Local-RAG
pip install -r requirements.txt
```

**Build the vector index** (one-time, or when PDFs in `Bare Acts/` change):

```powershell
python build_index.py
```

This reads PDFs from `Bare Acts/`, chunks them, embeds with **InLegalBERT**, and stores vectors in `bare_acts_index/`.

---

## Running the application

Start services in separate terminals. Order matters: database and Ollama first, then backends, then frontend.

### Terminal 1 — PostgreSQL

Ensure PostgreSQL is running and databases exist.

### Terminal 2 — Ollama

```powershell
ollama serve
```

### Terminal 3 — Main Spring Boot API

```powershell
cd Lawyer_Registration/Backend/Lawyer_Registration_backend
mvn spring-boot:run
```

Verify: [http://localhost:8081](http://localhost:8081)

### Terminal 4 — Vakalatnama NER + PDF (optional)

```powershell
cd Lawyer_Registration/vedant_project/temlet_filler-new_branch
npm run dev
```

Or directly:

```powershell
cd Lawyer_Registration/vedant_project/temlet_filler-new_branch/python-pdf-service
python -m uvicorn main:app --reload --host 0.0.0.0 --port 3001
```

### Terminal 5 — Local-RAG (optional)

```powershell
cd Lawyer_Registration/vedant_project/Local-RAG
python api_server.py
```

Verify: [http://127.0.0.1:5000/api/health](http://127.0.0.1:5000/api/health)

Standalone RAG UI: [http://127.0.0.1:5000/](http://127.0.0.1:5000/)

### Terminal 6 — Frontend

```powershell
cd Lawyer_Registration/beproject_frontend
npm run dev
```

Open: [http://localhost:3000](http://localhost:3000)

### Terminal 7 — OTP service (optional, for registration flows)

```powershell
cd Lawyer_Registration/Backend/phoneAndEmail
mvn spring-boot:run
```

---

## Key features

### Client dashboard
- Register and log in
- Request lawyers for cases
- Case chat with assigned lawyer
- AI extraction of Vakalatnama fields from conversation (Vedant service)
- Approve extracted data and generate PDF

### Lawyer dashboard
- Register and log in
- View and respond to client requests
- Case chat with clients
- View approved Vakalatnama extractions

### Bare Acts AI assistant
- Floating chat button (bottom-right) on client and lawyer dashboards
- Powered by **Local-RAG** — retrieval over Indian Bare Acts PDFs
- Streams answers via Server-Sent Events (SSE)

---

## API quick reference

### Main backend (8081)
- `POST /clientRegistration` — client signup
- `POST /clientLogin` — client login
- `POST /Lawyers/lawyerRegistrate` — lawyer signup
- `POST /Lawyers/login` — lawyer login
- `GET/POST /Lawyers/requests/{id}/chat` — case messaging
- Vakalatnama endpoints under `/Lawyers/requests/{id}/vakalatnama`

### Vakalatnama service (3001)
- `POST /api/extract` — extract entities from text
- `POST /api/clarify` — follow-up clarification
- `POST /api/generate-pdf` — generate Vakalatnama PDF

### Local-RAG (5000)
- `GET /api/health` — health check
- `POST /api/chat` — `{ "message": "..." }` → SSE stream

---

## Environment variables

| Variable | Default | Used by |
|----------|---------|---------|
| `BACKEND_URL` | `http://127.0.0.1:8081` | Next.js API routes |
| `VEDANT_SERVICE_URL` | `http://127.0.0.1:3001` | Vakalatnama NER/PDF |
| `BARE_ACTS_BOT_URL` | `http://127.0.0.1:5000` | Bare Acts chat FAB |
| `OLLAMA_MODEL` | `gemma3:1b` | NER extraction service |
| `MODEL` | `gemma3:1b` | Local-RAG generation |

---

## Troubleshooting

| Issue | Likely cause | Fix |
|-------|--------------|-----|
| `Connection to localhost:5432 refused` | PostgreSQL not running | Start `postgresql-x64-*` service |
| `404` on `mvn spring-boot : run` | Spaces in Maven goal | Use `mvn spring-boot:run` |
| `500` from Ollama | Model crash / OOM | Use `gemma3:1b` instead of larger models |
| `404` on `/v1/chat/completions` | Old Ollama or wrong endpoint | Update Ollama; check model is pulled |
| Bare Acts chat unavailable | Local-RAG not running | Start `python api_server.py` on port 5000 |
| No RAG results | Index not built | Run `python build_index.py` in `Local-RAG` |
| Vakalatnama extraction fails | Vedant service or Ollama down | Start FastAPI on 3001 + `ollama serve` |

---

## Security notes

- Do **not** commit real database passwords, SMTP credentials, or API keys.
- Prefer environment variables over hardcoding secrets in `application.properties`.
- Review `.gitignore` before pushing — exclude `.env`, `.env.local`, and large index/model artifacts if appropriate.

---

## Git

Check connected remote:

```powershell
cd D:\BE_Project
git remote -v
```

Commit and push:

```powershell
git add .
git commit -m "Your message"
git push -u origin HEAD
```

If `Local-RAG` is a separate repo:

```powershell
cd Lawyer_Registration/vedant_project/Local-RAG
git remote -v
git add .
git commit -m "Your message"
git push
```

---

## License

Academic / BE project — add license details as needed.
