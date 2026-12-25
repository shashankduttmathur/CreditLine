# Implementation verification and observations

Tested in an isolated local development environment on 25 December 2026. No real applicant data was used.

## Environment

- Node.js v24.24.0, npm 11.21.3
- Python 3.12.16
- FastAPI 0.141.1, uvicorn 0.52.1
- NumPy 2.3.5, scikit-learn 1.8.0, Pydantic 2.13.4
- Vite 6.4.6
- Headless Chromium, Playwright smoke script

The provided requirements declare compatible version ranges. Numerical outputs may vary slightly with package versions or numerical libraries.

## Results

| Check | Observed result |
|---|---|
| npm dependency install | Completed |
| React production build | Completed |
| Python unittest | 7 passed; 0 failed |
| Node integration tests | 9 passed; 0 failed; 0 skipped |
| Local convenience launcher | Health endpoint confirmed Node, SQLite and Python; served built React HTML |
| Browser smoke workflow | Passed: connected status, assessment, persistence/history, audit, reopen, model details, invalid DTI, reset, mobile viewport width; no uncaught page errors |

Raw build and test logs are included. The browser screenshots are actual screenshots of the running React app connected to Node, SQLite and Python. The independent API sample is from a separate run, so UUIDs/timestamps can differ.

- `01_assessment.png`: successful scenario and factor contributions.
- `02_history.png`: retrieved local assessment and creation audit event.
- `03_model.png`: synthetic training summary.
- `04_validation.png`: explicit out-of-domain debt-to-income validation.
- `05_mobile.png`: responsive view after reset.

## Observed sample

Inputs: monthly income ₹62,000, monthly obligations ₹18,000, employment 48 months, utilization 40%, one late payment. Output from live POST: DTI 29.03%; synthetic event probability 0.064017 (6.4017%); model version synthetic-logistic-1.0. Audit and assessment JSON responses are preserved. Output is educational only and **not** an estimated real applicant default probability, risk classification or approval recommendation.

Synthetic held-out dataset: 1,200 of 6,000 artificial scenarios, event rate 0.3177 across all 6,000, ROC-AUC 0.7837, average precision 0.6306 and Brier score 0.1688. The actual UCI credit card experiment resides separately in research/. There is no claim of production readiness, fairness or performance on real loan applicants.

This is a local demo without authentication or encryption of the demo database, and all data must be fictional. The tests are not security, regulatory, fairness or real-world predictive-validation certifications.
