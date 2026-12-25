# Intelligent Credit Scoring System (CreditLens)

A full-stack MCA summer training project demonstrating an AI-powered credit-scoring workflow with React.js, Node.js, Python, FastAPI, scikit-learn, and SQLite.

> **Educational prototype:** The application uses fictional financial scenarios and a synthetic machine-learning model. It does not determine real creditworthiness, predict actual loan default, or make lending decisions. Do not enter real applicant information.

## 1. Technology stack and architecture

| Component | Technology | Local port |
|---|---|---|
| Frontend | React.js + Vite | 5173 (development) |
| Main backend | Node.js HTTP API | 3001 |
| ML backend | Python + FastAPI + Uvicorn | 8000 |
| Machine learning | scikit-learn, logistic regression | Through FastAPI |
| Database | SQLite (built into Node.js) | No separate server |

```text
React frontend
      |
      v
Node.js HTTP API ---------> Python / FastAPI
      |                    scikit-learn model
      v
SQLite database
```

The Node.js backend validates requests, communicates with the Python ML service, and saves synthetic assessments and audit records. FastAPI exposes the Python ML model through HTTP endpoints; it is not a third backend.

## 2. Prerequisites

Install the following:

- [Node.js](https://nodejs.org/) version 22.13 or higher.
- [Python](https://www.python.org/downloads/) version 3.10 or higher.
- [Git](https://git-scm.com/) (for GitHub).
- [Visual Studio Code](https://code.visualstudio.com/) or another editor.
- A modern web browser.

Verify the installations in Windows PowerShell:

```powershell
node -v
npm.cmd -v
python --version
git --version
```

The commands below are written for **Windows PowerShell**. Using `npm.cmd` avoids common PowerShell script-execution restrictions.

## 3. Open and install the project

Extract the source ZIP, open the extracted folder in VS Code, and open **Terminal > New Terminal**. Make sure the terminal is in the folder containing `package.json`, `requirements.txt`, and this README.

Run these commands in order **once**:

```powershell
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd run build
```

| Command | Purpose |
|---|---|
| `npm.cmd ci` | Installs Node.js and React dependencies using the lockfile. |
| `python -m venv .venv` | Creates an isolated Python environment. |
| `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` | Installs FastAPI, Uvicorn, NumPy, and scikit-learn in that environment. |
| `npm.cmd run build` | Generates the production React frontend in `dist/`. |

No separate SQLite installation or database server is needed. The Node.js backend automatically creates `data/credit_demo.sqlite` on first run.

## 4. Start the complete application with ONE command (recommended)

After the initial installation and build:

```powershell
npm.cmd run demo
```

This automatically starts both backend services. Node.js also serves the compiled React frontend.

Open **http://127.0.0.1:3001** in your browser.

Press **Ctrl+C** in the terminal to stop the services.

To run the project again on another day, simply open the project directory and use:

```powershell
npm.cmd run demo
```

If you have changed React source files, rebuild first:

```powershell
npm.cmd run build
npm.cmd run demo
```

## 5. Alternative: run services individually (developer mode)

Use this method for debugging or when editing the React frontend. Open three separate terminals, each in the project root. Do not run the one-command demo at the same time.

### Terminal 1: Python ML backend (FastAPI)

```powershell
.\.venv\Scripts\python.exe -m uvicorn ml_service.app:app --host 127.0.0.1 --port 8000
```

- Python runs the machine-learning code.
- FastAPI provides the API used to call the model.
- Uvicorn is the server that runs the FastAPI application.
- `ml_service.app:app` refers to the FastAPI instance in `ml_service/app.py`.
- `--host 127.0.0.1` restricts access to the local computer.
- `--port 8000` selects the ML API port.

Swagger API documentation: http://127.0.0.1:8000/docs

### Terminal 2: Node.js backend

```powershell
npm.cmd start
```

Alternative command (same backend):

```powershell
npm.cmd run api
```

Node.js API: http://127.0.0.1:3001

If the React build exists, Node.js serves it directly at the same address.

### Terminal 3: React frontend (Vite)

```powershell
npm.cmd run dev
```

Open **http://127.0.0.1:5173** (Vite prints the actual URL if the port is unavailable). Vite forwards API requests to the Node.js backend.

Stop each terminal with Ctrl+C.

## 6. Verify that everything is working

With the services running, open a new PowerShell terminal:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:3001/api/health
Invoke-RestMethod http://127.0.0.1:3001/api/model
```

Test a fictional assessment:

```powershell
$sample = @{
    monthly_income = 62000
    monthly_debt = 18000
    employment_months = 48
    utilization_pct = 40
    late_payments_12m = 1
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:3001/api/assessments" -ContentType "application/json" -Body $sample
Invoke-RestMethod http://127.0.0.1:3001/api/assessments
Invoke-RestMethod http://127.0.0.1:3001/api/audit
```

The sample is fictional and produces a synthetic event probability, a debt-to-income ratio, feature contributions, and a saved assessment/audit record.

### Automated tests

Run in a fresh PowerShell terminal:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py" -v
npm.cmd run build
$env:PYTHON = (Resolve-Path ".\.venv\Scripts\python.exe").Path
npm.cmd test
```

The Node integration tests start temporary backends on ports 3101 and 8101 and use a separate temporary SQLite database. The demo services do not have to be running.

Optional browser UI smoke test (start the demo first):

```powershell
.\.venv\Scripts\python.exe -m pip install playwright
.\.venv\Scripts\python.exe -m playwright install chromium
.\.venv\Scripts\python.exe tests\browser_smoke.py
```

This test creates a fictional assessment and saves screenshots in `docs/`.

## 7. API reference

| Method | Node.js endpoint | Function |
|---|---|---|
| GET | /api/health | Backend, database, and ML connectivity |
| GET | /api/model | Synthetic model methodology and metrics |
| POST | /api/assessments | Create an assessment |
| GET | /api/assessments | List assessments |
| GET | /api/assessments/:id | Retrieve a specific assessment |
| GET | /api/audit | List audit events |

Python/FastAPI provides `GET /health`, `GET /model`, and `POST /score`.

## 8. Separate research experiment (optional)

The research folder contains a separate benchmark using UCI's historical Default of Credit Card Clients dataset. It is **not** the model used by the application.

Download the dataset from the [UCI repository](https://archive.ics.uci.edu/static/public/350/default+of+credit+card+clients.zip), extract `default of credit card clients.xls` into `research/`, and run from the project root:

```powershell
.\.venv\Scripts\python.exe -m pip install -r research/requirements.txt
Push-Location research
..\.venv\Scripts\python.exe credit_benchmark.py
Pop-Location
```

Reference: I.-C. Yeh, *Default of Credit Card Clients*, UCI Machine Learning Repository (2009), [DOI](https://doi.org/10.24432/C55S3H), CC BY 4.0.

## 9. Project structure

```text
src/                     React components and styling
server/
  index.mjs              Node.js backend and SQLite persistence
  demo.mjs               One-command launcher
ml_service/
  app.py                 FastAPI routes and validation
  model.py               Synthetic model training and inference
tests/                   Unit, integration, and optional browser tests
research/                Separate historical dataset benchmark
docs/                    Demonstration screenshots and verification
data/                    Generated local SQLite database
dist/                    Generated React build
package.json             Node.js scripts and dependencies
package-lock.json        Dependency lockfile
requirements.txt         Python dependencies
.gitignore               Files excluded from Git
README.md                Project and setup documentation
```

## 10. Publish source code to GitHub

Create an empty repository at https://github.com/new with the name `intelligent-credit-scoring-system`. Choose public or private visibility. Do not initialize it with a README, license, or .gitignore since the local project already contains files.

Before publishing, inspect the contents of the folder. Do not upload university registration details, private reports, credentials, real applicant records, or any other private data. Public repositories are visible to others. Keep the repository private if you are uncertain about sharing permissions.

### Step 1: Configure Git (one-time setup)

```powershell
git config --global user.name "YOUR_NAME"
git config --global user.email "YOUR_GITHUB_EMAIL"
```

Replace the placeholders with your preferred Git identity, such as your GitHub-provided no-reply email address.

### Step 2: Check .gitignore

Open the existing `.gitignore` file and keep its current entries. Make sure it includes at least the following:

```gitignore
node_modules/
dist/
.venv/
data/
__pycache__/
*.py[cod]
*.db
*.db-*
*.sqlite
*.sqlite-wal
*.sqlite-shm
*.sqlite3
*.sqlite3-*
.env
.env.*
!.env.example
research/default of credit card clients.xls
```

This excludes dependencies, generated build output, local datasets and records, and secret configuration files. Check that the project itself does not contain any credentials, even in tracked files.

### Step 3: Initialize Git and publish the project

Run from the project root:

```powershell
git init
git branch -M main
git add .
git status
```

Review the staged files. If any private or unwanted file appears, update `.gitignore` and unstage the file with `git rm --cached -- "PATH_TO_FILE"` before committing.

Then run the remaining commands (replace `YOUR_USERNAME` with your GitHub username):

```powershell
git commit -m "Initial commit: Intelligent Credit Scoring System"
git remote add origin https://github.com/YOUR_USERNAME/intelligent-credit-scoring-system.git
git push -u origin main
```

Sign in to GitHub when prompted. Refresh the GitHub repository page to verify the code was uploaded.

If the project already has an `origin`, use `git remote -v` to verify it. If you intend to change it, use:

```powershell
git remote set-url origin https://github.com/YOUR_USERNAME/intelligent-credit-scoring-system.git
```

Do not force-push to resolve a rejected upload; first check whether the remote contains an existing commit.

### Step 4: Push future updates

```powershell
git status
git add .
git status
git commit -m "Update project features"
git push
```

Useful Git commands:

```powershell
git status
git log --oneline
git remote -v
git branch
git pull origin main
```

### Step 5: Clone the repository onto another computer

```powershell
git clone https://github.com/YOUR_USERNAME/intelligent-credit-scoring-system.git
cd intelligent-credit-scoring-system
npm.cmd ci
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm.cmd run build
npm.cmd run demo
```

Open http://127.0.0.1:3001.

**GitHub publishing is not application deployment.** The repository stores the source code. Running the full application online would require hosting the Python and Node.js services, data storage, and appropriate security controls.

## 11. macOS/Linux equivalent

If using macOS or Linux instead of Windows, run from the project root:

```bash
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm run build
npm run demo
```

Separate terminals:

```bash
.venv/bin/python -m uvicorn ml_service.app:app --host 127.0.0.1 --port 8000
```

```bash
npm start
```

```bash
npm run dev
```

## 12. Troubleshooting

| Problem | Solution |
|---|---|
| `npm.ps1` execution policy error | Use `npm.cmd` instead of `npm` in PowerShell. |
| Python not recognized | Install Python and make sure it is available in PATH. Reopen the terminal. |
| Python module not found | Repeat the pip installation using the virtual environment interpreter. |
| `node:sqlite` not found | Upgrade Node.js to version 22.13 or newer. |
| React build missing | Run `npm.cmd ci` and `npm.cmd run build`. |
| Python ML service unavailable | Verify that the Python service is running at port 8000. |
| Address already in use | Stop the previous demo or individual service before starting another instance. |
| Git remote already exists | Check `git remote -v` and update the URL only if needed. |

To check the processes listening on the application ports in PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 3001,8000,5173 -ErrorAction SilentlyContinue
```

Generated database records remain on disk across restarts. Do not delete the database unless you intend to clear the saved fictional history.

---

This project is for learning, local demonstrations, and academic evaluation, not real-world financial decisions.
