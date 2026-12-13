# FixMate

FixMate is a local service marketplace. Customers book home and roadside
services. Partners manage availability and jobs. Admins manage users, KYC and
bookings.

The project is now a **modular monolith**:

- `fixmate-backend` — one Spring Boot application that serves the whole API
  under `/api/v1`, holds authentication, roles and all business logic, and
  talks to MySQL.
- `fixmate-frontend` — a React + Vite single page app that calls the backend
  directly.

The old Spring Cloud Gateway and Eureka modules are removed. There is no
service discovery and no separate gateway.

## Local URLs

| Service | URL |
| --- | --- |
| Frontend (Vite dev server) | http://localhost:5173 |
| Backend API | http://localhost:8081/api/v1 |
| Swagger UI | http://localhost:8081/swagger-ui/index.html |
| Health check | http://localhost:8081/actuator/health |
| H2 console (local profile) | http://localhost:8081/h2-console |

Local login: `admin@fixmate.com` / `admin123` (seeded on first start).

## Requirements

- Java 17 or newer (tested with Java 23)
- Maven 3.9+
- Node.js 20 or newer
- MySQL 8 only if you want a real MySQL database locally (the default local
  profile uses in-memory H2 instead)
- Docker only for the MySQL container or the backend image

## Windows: start the app locally

Open **two** terminals in `D:\fixmate-root`.

Terminal 1 — backend (H2 in memory, profile `local`, port 8081):

```bat
cd /d D:\fixmate-root
start-backend.bat
```

Or without the script:

```bat
cd /d D:\fixmate-root\fixmate-backend
mvn spring-boot:run -Dspring-boot.run.profiles=local -Dspring-boot.run.arguments=--server.port=8081
```

Terminal 2 — frontend (port 5173):

```bat
cd /d D:\fixmate-root\fixmate-frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://localhost:5173.

Stop the backend with `stop-backend.bat`, or `Ctrl+C` in its terminal.

Notes:

- The `local` profile uses H2 (`jdbc:h2:mem:fixmatedb`). Data resets when the
  backend stops.
- The `local` profile supplies local-only `JWT_SECRET` and `ADMIN_PASSWORD`
  values in `application-local.properties`. Production must set both as
  environment variables.
- `server.port=${PORT:8081}` means an exported `PORT` wins over 8081. Pass
  `--server.port=8081` (as above) if your shell sets `PORT`.

## Local MySQL with Docker

```bat
cd /d D:\fixmate-root\fixmate-backend
docker compose up --build
```

This starts MySQL on `localhost:3306` and the backend on
http://localhost:8081, with `DB_SSL_MODE=DISABLED` for the local container.
Set `JWT_SECRET`, `ADMIN_PASSWORD` and `CORS_ALLOWED_ORIGINS` in the shell (or
a `.env` file next to `docker-compose.yml`) before you run it. A new, empty
database gets its schema from Hibernate on startup
(`spring.jpa.hibernate.ddl-auto=update`) plus the seeded categories and admin
account. The database name is `fixmate`.

## Configuration reference

Backend environment variables (production):

| Variable | Example | Notes |
| --- | --- | --- |
| `PORT` | `10000` | Injected by Render. The backend uses it automatically. |
| `DB_HOST` | `fixmate-db-xyz.aivencloud.com` | MySQL host |
| `DB_PORT` | `12345` | Aiven MySQL port |
| `DB_USER` | `avnadmin` | MySQL user |
| `DB_PASSWORD` | `<database-password>` | Secret |
| `DB_SSL_MODE` | `REQUIRED` | Keep TLS for Aiven. Use `DISABLED` only for a local container. |
| `JWT_SECRET` | `<base64-secret>` | Secret. Base64 of at least 32 random bytes. |
| `ADMIN_EMAIL` | `admin@fixmate.com` | Admin account created on first start |
| `ADMIN_PASSWORD` | `<admin-password>` | Secret |
| `CORS_ALLOWED_ORIGINS` | `https://fixmate.vercel.app,http://localhost:5173` | Comma separated, no trailing slash |
| `MAIL_USERNAME` | `you@gmail.com` | Optional, for email |
| `MAIL_PASSWORD` | `<gmail-app-password>` | Optional secret |
| `FIXMATE_DEMO_MODE` | `false` | `true` auto-approves partner KYC (demos only) |

Frontend environment variable (Vercel):

| Variable | Example |
| --- | --- |
| `VITE_API_URL` | `https://fixmate-backend.onrender.com/api/v1` |

For local development the frontend defaults to `http://localhost:8081/api/v1`,
so `VITE_API_URL` is optional there.

Create a JWT secret (PowerShell):

```powershell
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

Never commit real secrets. `application-local.properties` holds only
local-only development values.

## Fresh deployment guide

### 1. Aiven MySQL

1. In Aiven, create a **MySQL** service (free plan is fine).
2. Wait until the service is running, then copy **Host**, **Port**, **User**
   and **Password** from the service overview.
3. Download the CA certificate only if your client needs it. The backend uses
   `sslMode=${DB_SSL_MODE}` and needs `DB_SSL_MODE=REQUIRED` for Aiven TLS.
4. Do not create tables by hand. The backend creates the schema on first start
   in an empty database and seeds categories and the admin account.
5. Keep the Aiven service reachable from Render. Aiven allows public
   connections by default; no IP allowlist is needed.

### 2. Render Web Service (backend)

1. Push this repository to GitHub (you do this yourself).
2. In Render: **New → Web Service**, connect the repository.
3. Set:
   - **Runtime**: Docker
   - **Dockerfile Path**: `fixmate-backend/Dockerfile`
   - **Docker Context**: `fixmate-backend`
   - **Health Check Path**: `/actuator/health`
4. Add the environment variables from the table above:
   `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_SSL_MODE=REQUIRED`,
   `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`,
   `CORS_ALLOWED_ORIGINS`.
   Do not set `PORT`; Render supplies it and the backend reads it.
5. Deploy. The first start can take a few minutes. Check
   `https://<service>.onrender.com/actuator/health`.
6. Note the public URL. The API base is
   `https://<service>.onrender.com/api/v1`.

`render.yaml` in the repository root describes the same service for Render
Blueprints. Secret values use `sync: false`, so Render asks for them in the
dashboard.

### 3. Vercel (frontend)

1. In Vercel: **Add New → Project**, import the repository.
2. Set **Root Directory** to `fixmate-frontend`.
   Framework preset: Vite. Build command `npm run build`, output `dist`.
3. Add the environment variable `VITE_API_URL` with the Render API base, for
   example `https://fixmate-backend.onrender.com/api/v1`.
4. Deploy and open the Vercel URL.
5. Add that exact Vercel origin (for example
   `https://fixmate.vercel.app`) to `CORS_ALLOWED_ORIGINS` on Render, then
   redeploy or restart the Render service. Origins must match exactly: scheme,
   host, no trailing slash.
6. `fixmate-frontend/vercel.json` rewrites all paths to `index.html` so client
   routes work on refresh.

### Deployment checklist

- [ ] Aiven database is running and `DB_SSL_MODE=REQUIRED`
- [ ] Render service is healthy at `/actuator/health`
- [ ] `JWT_SECRET` and `ADMIN_PASSWORD` are set on Render, not in Git
- [ ] `CORS_ALLOWED_ORIGINS` contains the exact Vercel origin
- [ ] `VITE_API_URL` on Vercel ends with `/api/v1`
- [ ] Login works from the Vercel site

## Checks

Backend tests (H2):

```bat
cd /d D:\fixmate-root\fixmate-backend
mvn test
```

Frontend build and unit tests:

```bat
cd /d D:\fixmate-root\fixmate-frontend
npm run build
npm test
```
