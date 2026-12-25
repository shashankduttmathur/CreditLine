"""Educational-only inference on synthetic loan data, not a real lending model."""
from dataclasses import dataclass
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss

VERSION = "synthetic-logistic-1.0"
FEATURES = (
    "monthly_income", "monthly_debt", "employment_months",
    "utilization_pct", "late_payments_12m", "debt_to_income",
)
LABELS = (
    "Monthly income", "Monthly debt obligations", "Employment history",
    "Credit utilization", "Recent late payments", "Debt-to-income ratio",
)
RANGES = {
    "monthly_income": (10000, 300000),
    "monthly_debt": (0, 450000),
    "employment_months": (0, 600),
    "utilization_pct": (0, 150),
    "late_payments_12m": (0, 12),
}

def vector(data):
    inc = data["monthly_income"]
    debt = data["monthly_debt"]
    return np.array([[inc, debt, data["employment_months"], data["utilization_pct"],
                      data["late_payments_12m"], debt / inc]], dtype=float)

@dataclass
class DemoModel:
    pipeline: object
    metrics: dict

    def predict(self, data):
        x = vector(data)
        probability = float(self.pipeline.predict_proba(x)[0, 1])
        scaler = self.pipeline.named_steps["standardscaler"]
        classifier = self.pipeline.named_steps["logisticregression"]
        contributions = scaler.transform(x)[0] * classifier.coef_[0]
        factors = sorted(
            [
                {"feature": f, "label": label, "log_odds_contribution": round(float(c), 4),
                 "direction": "increases" if c > 0 else "decreases" if c < 0 else "neutral"}
                for f, label, c in zip(FEATURES, LABELS, contributions)
            ], key=lambda item: abs(item["log_odds_contribution"]), reverse=True
        )
        return {
            "model_version": VERSION,
            "data_source": "synthetic_loan_demo",
            "synthetic_event_probability": round(probability, 6),
            "debt_to_income_pct": round(data["monthly_debt"] / data["monthly_income"] * 100, 2),
            "factors": factors,
            "status": "educational_only_human_review_required",
            "notice": "Simulated data model. Not validated on real loan applicants; no lending decision may be made from this output.",
        }

def train_demo():
    rng = np.random.default_rng(42)
    n = 6000
    income = rng.uniform(10000, 300000, n)
    dti = rng.uniform(0, 1.5, n)
    debt = income * dti
    employment = rng.integers(0, 601, n)
    utilization = rng.uniform(0, 150, n)
    late = rng.integers(0, 13, n)
    # Artificial event formula for teaching; not estimated from real applicants.
    logits = (-3.7 + 2.0 * dti + .011 * utilization + .18 * late
              - .0014 * employment - .000002 * income)
    event_probability = 1 / (1 + np.exp(-logits))
    labels = rng.binomial(1, event_probability)
    X = np.column_stack((income, debt, employment, utilization, late, dti))
    X_train, X_test, y_train, y_test = train_test_split(
        X, labels, test_size=.2, random_state=42, stratify=labels)
    pipeline = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, random_state=42))
    pipeline.fit(X_train, y_train)
    prob = pipeline.predict_proba(X_test)[:, 1]
    metrics = {
        "model_version": VERSION, "dataset": "Generated artificial loan scenarios, random seed 42",
        "sample_count": int(n), "train_count": len(y_train), "test_count": len(y_test),
        "event_rate": round(float(labels.mean()), 4),
        "roc_auc": round(float(roc_auc_score(y_test, prob)), 4),
        "average_precision": round(float(average_precision_score(y_test, prob)), 4),
        "brier": round(float(brier_score_loss(y_test, prob)), 4),
        "notice": "Synthetic holdout metrics only; cannot show real-world creditworthiness.",
        "features": list(FEATURES), "generator_seed": 42,
    }
    return DemoModel(pipeline=pipeline, metrics=metrics)
