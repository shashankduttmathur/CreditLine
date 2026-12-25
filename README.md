# Intelligent Credit Scoring System — CreditLens

**MCA Summer Training Submission**  
Shashank Dutt Mathur · Registration 324102225

A runnable, local educational prototype using React.js, Node.js, Python and SQLite. It illustrates how a financial feature vector can be passed to machine learning, how a synthetic estimate can be explained, and how an assessment can be saved with an audit record.

> **Important:** Use only fictional scenarios. This application does not assess actual creditworthiness, approve/deny loans, recommend loan terms, or prioritize real borrowers. The online inference model is trained on generated data with an artificial event definition, and the output is **not** a real probability of default. It has not been validated for lending, fairness, security or legal compliance. It is intentionally a local single-user teaching demo, not production-ready.

## 1. Architecture

```
React.js UI (browser)
     │ HTTP JSON
     ▼
Node.js HTTP API (127.0.0.1:3001)
     ├── input validation and routing
     ├── SQLite local database
     │      ├── assessments
     │      └── audit_events
     └── HTTP request to Python (127.0.0.1:8000)
            FastAPI + scikit-learn
            StandardScaler + LogisticRegression
            Synthetic event probability and log-odds contributions
```

The separate research experiment in `research/` uses the public UCI *Default of Credit Card Clients* benchmark. That historical credit-card dataset lacks income, current loan obligations and employment history, so it is **not** used for online loan-scenario scoring. Do not substitute its results for the synthetic app model.

## 2. Install prerequisites

- Node.js 22.13 or newer (Node 24 LTS recommended; needed for built-in `node:sqlite`).
- Python 3.10 or newer (tested with Python 3.12).
- npm (bundled with Node).
- A web browser.
- Internet for first-time package installation; no network needed for normal app use after installing.

Download Node.js from https://nodejs.org/ and Python from https://www.python.org/downloads/ if your computer does not already have them.

Unzip the submitted project and open a terminal in the folder containing `package.json`, `requirements.txt` and this README. Run:

```sh
npm ci
python -m venv .venv
```

Activate Python environment:

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm run build
```

If PowerShell blocks activation, you can use the virtual environment without activation:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm run build
```

**macOS/Linux:**

```sh
source .venv/bin/activate
python -m pip install -r requirements.txt
npm run build
```

## 3. Run the full stack

Open **two terminals** in this project directory, using the same virtual environment.

Terminal A — Python service:

```sh
python -m uvicorn ml_service.app:app --host 127.0.0.1 --port 8000
```

On Windows without activation, substitute `.\.venv\Scripts\python.exe` for `python`. Python service API documentation is at http://127.0.0.1:8000/docs.

Terminal B — Node API + built React website:

```sh
npm start
```

Open **http://127.0.0.1:3001** in the browser. A green indicator says services connected. No sign-in is needed. Stop each service using Ctrl+C.

For convenience, after installing Python packages and running `npm run build`, the two services can also be launched together in the same terminal with `npm run demo`. It automatically tries the local virtual environment's Python and forwards Ctrl+C to both processes. Open the URL above once both services start.

The local database is automatically created at `data/credit_demo.sqlite` on first run. To reset the sample history, stop both processes and remove the `data/` folder only if you no longer need those fictional records. Do not enter personal data. SQLite is not encrypted or configured for remote use.

For frontend development while editing React files, run `npm run dev` in a third terminal and open http://127.0.0.1:5173. Vite forwards `/api` calls to Node on port 3001.

If a port is already in use, stop the process on that port, or set `PORT` and `ML_URL` for Node and pass a different `--port` to uvicorn; the Vite proxy defaults to port 3001. `DB_PATH` can override the SQLite file path. Applications bind to the loopback address, not a network-facing interface.

## 4. Demonstration workflow

1. Open **Assessment**. Example values are prefilled: ₹62,000 monthly income, ₹18,000 monthly debt, 48 months employment, 40% credit utilization, 1 late payment. No names, ages, genders, addresses or other personal attributes are collected.
2. Observe derived debt-to-income ratio (DTI ≈ 29.03%).
3. Click **Run synthetic assessment**. A simulated event probability and six signed feature contributions appear, and a new database record and audit event are created atomically.
4. Open **History & audit** to view saved fictional assessments. Click **View** on an assessment to reopen it.
5. Open **Model details** to see model version, synthetic dataset size and experimental metrics.
6. Try debt greater than 150% of income: the form and API reject out-of-domain input. Invalid requests do not create records.

The synthetic model uses five supplied features plus derived DTI. Income must be ₹10,000–₹300,000; debt ₹0–₹450,000 and ≤150% of monthly income; employment history 0–600 months (integer); utilization 0–150%; late payments 0–12 (integer). The restrictions define the artificial dataset domain, not real-world lending rules.

## 5. ML method

The online demo generates 6,000 artificial independent scenarios (seed 42). An invented logistic function assigns event probabilities and random Bernoulli events generate labels. It is not an empirically established definition of loan default.

The split is stratified 80/20 (4,800 train and 1,200 held-out test). A standardization transformer and logistic regression are fitted to the training set. The service trains on startup and returns probability from the fitted model. Explanation for feature i is its standardized input times its fitted coefficient, a signed additive contribution on the log-odds scale relative to the training mean. Correlation among income, debt and DTI means contributions are not separate causal effects. No absolute risk category, cutoff, or approval decision is implemented.

Synthetic holdout metrics are generated by `/api/model` and should be described only as synthetic results. The `docs/model_summary.json` snapshot is included after the development run.

## 6. REST API

All routes are JSON, except the React static build.

| Method and endpoint | Purpose |
|---|---|
| GET /api/health | Node, SQLite, Python connectivity |
| GET /api/model | Model version, synthetic methodology and metrics |
| POST /api/assessments | Validate, invoke Python /score and persist result + audit |
| GET /api/assessments | Up to 100 most recent assessments |
| GET /api/assessments/:id | Retrieve by generated opaque case ID |
| GET /api/audit | Up to 100 most recent creation audit events |

Example request body:

```json
{
  "monthly_income": 62000,
  "monthly_debt": 18000,
  "employment_months": 48,
  "utilization_pct": 40,
  "late_payments_12m": 1
}
```

A valid POST returns HTTP 201 with generated UUID, timestamp, input and result JSON. The result includes `synthetic_event_probability`, `debt_to_income_pct`, factors, model version, synthetic source and explicit educational notice. Validation errors return 422; malformed JSON returns 400; unavailable Python service returns 503. Unknown fields are rejected. Python validates independently.

Python endpoints: GET /health, GET /model, POST /score.

Example API call (macOS/Linux, or use curl.exe in Windows with shell-appropriate quoting):

```sh
curl -X POST http://127.0.0.1:3001/api/assessments \
  -H "Content-Type: application/json" \
  -d '{"monthly_income":62000,"monthly_debt":18000,"employment_months":48,"utilization_pct":40,"late_payments_12m":1}'
```

## 7. SQLite schema and project files

`assessments`: id (TEXT PRIMARY KEY UUID), created_at (TEXT ISO timestamp), input_json (TEXT), result_json (TEXT).

`audit_events`: id (INTEGER PRIMARY KEY), assessment_id (TEXT FOREIGN KEY to assessments.id), action (TEXT), created_at (TEXT).

Parameterized SQL, foreign keys, transaction for the assessment and audit event, and a private loopback service reduce basic operational errors. The audit table records successful artificial scenario creation; it is not a tamper-proof production compliance log. Real deployment would require access control, encryption, secure secret management, data-retention policy, human review workflows, legal review and independent validation on representative data.

```
src/                 React interface and styling
server/index.mjs     Node HTTP API and SQLite persistence
server/demo.mjs      convenience local launcher
ml_service/app.py    FastAPI request validation and inference
ml_service/model.py  reproducible synthetic model
tests/               Python, Node integration and optional UI smoke tests
research/            separate UCI research script and measured benchmark summary
docs/                screenshots (if available), verification and example JSON
package.json         npm scripts and dependencies
package-lock.json    pinned frontend dependency tree
requirements.txt     Python runtime dependencies
```

## 8. Tests and verification

With Python dependencies installed and virtual environment activated:

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
npm run build
npm test
```

The Node tests launch independent Python and Node services on test ports 8101/3101 and use a temporary SQLite database, so stop other services using these test ports first. They verify real endpoints and persistence. Set the environment variable `PYTHON` if the Python interpreter is not available as `python`.

Optional browser UI test requires `python -m pip install playwright`, `python -m playwright install chromium`, and running the services at their default URLs. Then execute:

```sh
python tests/browser_smoke.py
```

This script checks interaction, navigation, validation and viewport width, saves screenshots to `docs/`, and creates a fictional assessment in the running app database. Use a fresh demo database if you want a clean screenshot. It cannot be interpreted as usability certification.

## 9. Separate public credit card benchmark

The UCI dataset is licensed CC BY 4.0. Reference: I.-C. Yeh, *Default of Credit Card Clients*, UCI Machine Learning Repository, 2009. DOI https://doi.org/10.24432/C55S3H. Research comparison includes baseline, logistic regression, random forest and histogram gradient boosting on historical credit-card default records. This historical task is distinct from modern loan underwriting; it does not establish real-world loan-system validity.

Download the public archive from https://archive.ics.uci.edu/static/public/350/default+of+credit+card+clients.zip and extract `default of credit card clients.xls` into the `research/` directory (dataset is not bundled). Install the extra dependencies and run:

```sh
python -m pip install -r research/requirements.txt
cd research
python credit_benchmark.py
```

This regenerates the figures and JSON result summary from the public dataset. Model code and reported metrics are provided for study; independently reproduce results and ensure any declaration of original work accurately describes your own work.

## 10. Troubleshooting

- “Python ML service unavailable”: confirm terminal A is running, then browse http://127.0.0.1:8000/health.
- `node:sqlite` not found: upgrade Node to 22.13+ (Node 24 recommended).
- React build missing: run `npm ci` and `npm run build` in the project folder.
- Invalid scenario: use the allowed numeric ranges; DTI cannot exceed 150% of income.
- Python import error: confirm virtual environment and run `python -m pip install -r requirements.txt`.
- The ZIP excludes `node_modules/`, the virtual environment, the generated SQLite database, and the original research dataset; recreate these with the above commands.
"# CreditLine" 
