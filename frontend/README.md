# Cognify Journal Frontend

React + TypeScript + Vite web interface for the [Cognify Journal](..) Spring Boot backend.

## Features

- **Authentication**: Register (`POST /api/users/register`), sign in (`POST /api/auth/login`), and JWT persistence.
- **Journal Workspace**: Create, view, search, sort, edit, and delete entries (`/api/users/me/journals`, `/api/journals/*`), with title limit (`200` chars) and estimated vector chunk count (`500`-char chunks).
- **AI Pattern Assistant**: Objective RAG query panel (`POST /api/assistant/query`) with suggested prompts and analytical framing.
- **Account Settings**: View/update profile (`GET`/`PUT /api/users/me`) and delete account (`DELETE /api/users/me`).
- **Demo Mode**: LocalStorage-backed interactive mode so every flow works even before PostgreSQL, Ollama, and Spring Boot are started locally.

## Running Locally

```bash
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:8080`.
