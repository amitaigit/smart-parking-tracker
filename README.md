# Smart Parking License Plate Tracker
 
![Docker Build](https://github.com/amitaigit/smart-parking-tracker/actions/workflows/docker-build.yml/badge.svg)
 
A small microservices system for a smart parking lot, built with Docker Compose (Track 2, Full Stack DevOps). A camera reports license plates entering the lot, the data is stored in Redis, and a live web dashboard shows every parked vehicle with its running parking fee. Vehicles can be released from the dashboard, and the final fee is shown.
 
## Team
 
- <Team member 1>
- <Team member 2>
## Architecture
 
Three containers run on one Docker Compose network:
 
```mermaid
flowchart LR
    B[Browser] -->|localhost:8080| W[web - Nginx]
    W -->|/api/ proxied| A[api - Flask + gunicorn]
    A -->|redis:6379| R[(redis)]
    R --- D[./redis-data on the host]
```
 
| Service | Image | Role |
|---------|-------|------|
| `web` | built from `web/Dockerfile` (Nginx) | Serves the dashboard and proxies `/api/` to the API |
| `api` | built from `api/Dockerfile` (Python, Flask, gunicorn) | REST API: records, lists and releases vehicles, calculates fees |
| `redis` | `redis:7-alpine` | Stores the vehicles currently in the lot |
 
Key points:
 
- **Service discovery:** containers reach each other by service name (`api`, `redis`) through Docker's internal DNS. Redis has no published port and is only reachable inside the Compose network.
- **Startup order:** healthchecks on `redis` and `api`, combined with `depends_on` and `condition: service_healthy`, make `redis` start first, then `api`, then `web`.
- **Reverse proxy:** the browser only talks to Nginx. Requests to `/api/...` are forwarded to `http://api:5000/...`, which avoids cross-origin problems.
- **Data model:** the vehicles in the lot are a Redis sorted set (`parked`), where the member is the license plate and the score is the entry time. A counter (`total_entries`) tracks every entry ever recorded.
## Data persistence
 
Redis runs with AOF enabled (`--appendonly yes`), so every write is logged to disk. Its `/data` directory is a bind mount to `./redis-data` next to `docker-compose.yml`. The data therefore survives `docker compose down` and `docker compose up`. The `redis-data/` folder is listed in `.gitignore`.
 
## Features
 
- Add a vehicle by license plate from the dashboard (the same call a camera would make).
- Live dashboard that polls the API every 2 seconds, with counters for vehicles in the lot and total entries.
- **Unique feature:** release a vehicle with one click, with a parking fee calculated from the time it stayed.
- Parking-lot view: each vehicle is drawn as a pixel-art car in its own painted bay, with its plate, running fee and time parked.
- Light and dark appearance that follows the operating system setting.
## Parking fee
 
The fee is charged per started billing step, with a minimum of one step. With the defaults (10 per hour, billed per started hour), 30 minutes costs 10, 1 hour costs 10, and 1 hour and 1 second costs 20.
 
Both values are configured in `docker-compose.yml` and can be overridden when starting the project:
 
| Variable | Default | Meaning |
|----------|---------|---------|
| `HOURLY_RATE` | `10` | Price per hour |
| `BILLING_STEP_MINUTES` | `60` | Length of one billing step in minutes |
 
For example, to charge 1 per started minute (useful for a demo):
 
```powershell
$env:HOURLY_RATE = "60"
$env:BILLING_STEP_MINUTES = "1"
docker compose up -d
```
 
## How to run
 
Requirements: Docker Desktop and Git.
 
```powershell
git clone https://github.com/YOUR-USER/smart-parking-tracker.git
cd smart-parking-tracker
docker compose up --build -d
docker compose ps
```
 
Wait until `redis` and `api` show `(healthy)`, then open **http://localhost:8080**.
 
Useful commands:
 
```powershell
docker compose logs -f api      # follow the API logs
docker compose down             # stop and remove containers (data is kept)
docker compose up -d            # start again; the vehicles are still there
```
 
## API
 
The API is published on port 5000 for direct testing. Through the dashboard it is reached at `/api/...` on port 8080.
 
| Method | Path | Description | Responses |
|--------|------|-------------|-----------|
| `GET` | `/health` | Checks that the API can reach Redis | `200`, `503` |
| `POST` | `/entries` | A vehicle enters. Body: `{"plate": "12-345-67"}` | `201` created, `400` invalid plate, `409` already in the lot |
| `GET` | `/entries` | Vehicles currently in the lot with time parked and running fee, plus the rate settings | `200` |
| `DELETE` | `/entries/<plate>` | Releases a vehicle and returns its stay and final fee | `200`, `404` not in the lot |
 
Example (PowerShell):
 
```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:5000/entries -ContentType "application/json" -Body '{"plate":"12-345-67"}'
Invoke-RestMethod http://localhost:5000/entries
Invoke-RestMethod -Method Delete -Uri http://localhost:5000/entries/12-345-67
```
 
## CI: GitHub Actions
 
The workflow in `.github/workflows/docker-build.yml` runs on every push (and can be started manually from the Actions tab). On a fresh Ubuntu runner it:
 
1. checks out the repository,
2. validates `docker-compose.yml` with `docker compose config --quiet`,
3. builds all images with `docker compose build`.
A red mark on a commit means the Compose file is invalid or an image fails to build.
 
## Project structure
 
```
smart-parking-tracker/
├── api/
│   ├── app.py              Flask API
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .dockerignore
├── web/
│   ├── index.html          Dashboard page
│   ├── style.css
│   ├── app.js              Polling, add and release logic
│   ├── nginx.conf          Static files and /api/ reverse proxy
│   └── Dockerfile
├── .github/workflows/
│   └── docker-build.yml    CI workflow
├── docker-compose.yml
├── AI_USAGE.md             How AI was used, with prompts and mistakes
├── .gitattributes          Forces LF line endings
├── .gitignore
└── README.md
```
 
## Live demo script
 
1. `docker compose up --build -d` and open `http://localhost:8080`.
2. Add a few plates and show the live counters and fees.
3. Release one vehicle and show the final fee.
4. Run `docker compose down`, then `docker compose up -d`, and reload the page. The remaining vehicles are still there.
5. Open the Actions tab and show the green build.
## AI usage
 
See [AI_USAGE.md](AI_USAGE.md) for the prompts we used and the mistakes we found and fixed.