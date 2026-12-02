# AI Usage Log
 
## Tool and approach
 
We used **Claude** (Anthropic's AI assistant, claude.ai chat) as a pair-programming and study aid for the whole project. Claude produced the code and configuration as downloadable files, we ran everything locally with Docker Compose, tested it, reported errors back, and decided what to keep. After the build, we also used Claude as a tutor (quizzes and explanations) so that we can explain every Dockerfile, Compose and Workflow line during the Code Review.
 
## Prompts sent to the AI
 
The prompts below are summarized in order. The full wording is in the chat history, which we can show on request.
 
| # | Stage | What we asked | Outcome |
|---|-------|---------------|---------|
| 1 | Planning | Uploaded the assignment (Track 2) and asked for a step-by-step workflow for working with the AI on it. | An 11-stage plan: repo, API, Redis persistence, dashboard, CI, unique feature, docs, bonus, demo prep. |
| 2 | Setup | Team of 2, Python backend, Windows with Docker and Git installed. Asked to kick off. | Repo setup commands, `.gitignore`, `.gitattributes` (LF line endings), starter README and `AI_USAGE.md`. |
| 3 | Tooling | Asked whether Claude Code can create files directly on our computer on the free plan. | Not included in the free plan; we continued in chat with files delivered as zips. |
| 4 | API | "Pushes worked, continue." | Flask API (`POST /entries`, `GET /entries`, `/health`), Redis sorted set, Dockerfile with gunicorn, first `docker-compose.yml`. |
| 5 | Persistence | "Works, continue." | Redis AOF (`--appendonly yes`) plus a volume so data survives `down` and `up`. |
| 6 | Dashboard | "Works, next step." | Nginx container serving the dashboard, reverse proxy from `/api/` to the API, API healthcheck. |
| 7 | Input form | Said we only need a simple input box in the web interface (instead of a fake camera script). | Add-plate form on the dashboard. |
| 8 | CI | Said we are new to GitHub Actions and asked to be walked through it. | `docker-build.yml` workflow (validates compose, builds all images) with an explanation of events, jobs, runners and steps. |
| 9 | Unique feature | Chose the "release vehicle" button. | `DELETE /entries/<plate>` endpoint and a Release button that shows how long the car stayed. |
| 10 | Design | Asked to make the web page nicer but simple, then said the card layout looked "too AI", then asked for pixel art. | Three redesign rounds, ending with a flat layout, yellow license-plate badges and pixel-art cars. |
| 11 | Cost and layout | Asked for a parking cost calculation and for cars to look like they are parked in spots. | Fee calculation (rate and billing step set by environment variables) and a parking-bay layout with a fee per car. |
| 12 | Study | Told the AI the test is tomorrow and asked for a study plan, then took a baseline quiz. | A study plan, a 10-question quiz, and an architecture diagram. |
| 13 | Understanding | Asked what a healthcheck is, where the named volume is stored, how to reach the data from our computer, and how to run the project. | Explanations of healthchecks, named volume vs bind mount, and the run and stop commands. |
| 14 | Debugging | Pasted our edited `docker-compose.yml` and the error `volumes.volumes must be a mapping or null`. | Explanation that our bind-mount lines were in the wrong place, and a corrected file. We decided to keep the bind mount. |
| 15 | Docs | Asked for help writing this file. | This `AI_USAGE.md`. |
 
## Mistakes and inaccuracies from the AI, and how we fixed them
 
### 1. Commands assumed the wrong project folder
 
The AI's setup and update commands began with `cd $HOME\Documents\smart-parking-tracker`. Our project actually lives in a folder on the OneDrive Desktop, so those commands pointed at a path that did not exist for us.
 
**How we fixed it:** we noticed the real path in our terminal prompt, told the AI, and it confirmed that every command should use our real project folder. We now run all commands from the actual project directory.
 
### 2. The first redesign looked generic
 
The first dashboard redesign used soft rounded cards, shadows, a letter logo and pill badges. It worked, but we judged it to look like default AI output rather than a deliberate design.
 
**How we fixed it:** we rejected it and asked for another attempt, keeping only the license-plate badges we liked. The second version dropped the cards for a flat, ruled layout with a plain top bar, and a third round added the pixel art.
 
### 3. Pixel-art wheels disappeared on the dark background
 
In the pixel-art parking layout, the car wheels were drawn in a near-black color, so they vanished against the dark asphalt background. The AI caught this when it rendered the sprites to an image to check them.
 
**How it was fixed:** the wheel color was changed to a mid-gray and the files were rebuilt before we used them.
 
## What we decided and verified ourselves
 
- We chose the track, the unique feature (release vehicle with a fee calculation) and the design direction, including rejecting the first redesign.
- We ran every stage locally with `docker compose up --build`, reported failures back, and checked behavior ourselves: adding and releasing vehicles, and persistence across `docker compose down` and `docker compose up`.
- We edited `docker-compose.yml` ourselves to switch Redis from a named volume to a bind mount (`./redis-data:/data`), hit a Compose error because the lines were placed in the wrong section, and fixed it with a corrected file.
- We checked the GitHub Actions results in the Actions tab after each push.
- We used the AI as a tutor (quizzes and explanations) to be able to explain the Dockerfiles, the Compose file, the workflow and the code in the Code Review.