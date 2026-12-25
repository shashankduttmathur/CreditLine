import math
import unittest
from pydantic import ValidationError
from ml_service.app import LoanScenario
from ml_service.model import train_demo, FEATURES

SAMPLE=dict(monthly_income=62000,monthly_debt=18000,employment_months=48,utilization_pct=40,late_payments_12m=1)

class TestTeachingModel(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.model=train_demo()
    def test_valid_schema(self):
        self.assertEqual(LoanScenario(**SAMPLE).employment_months,48)
    def test_reject_outside_demo_dti(self):
        with self.assertRaises(ValidationError):
            LoanScenario(**(SAMPLE | {"monthly_debt":100000}))
    def test_reject_protected_or_unknown_field(self):
        with self.assertRaises(ValidationError):
            LoanScenario(**(SAMPLE | {"gender":"X"}))
    def test_reject_missing_nonfinite_and_bool(self):
        for bad in [SAMPLE | {"monthly_income":float("inf")}, SAMPLE | {"monthly_income":True}, {k:v for k,v in SAMPLE.items() if k!="monthly_income"}]:
            with self.subTest(bad=bad):
                with self.assertRaises(ValidationError): LoanScenario(**bad)
    def test_prediction_deterministic_and_bounded(self):
        p=self.model.predict(SAMPLE)
        self.assertEqual(p,self.model.predict(SAMPLE))
        self.assertGreaterEqual(p["synthetic_event_probability"],0)
        self.assertLessEqual(p["synthetic_event_probability"],1)
        self.assertEqual(p["debt_to_income_pct"],29.03)
        self.assertEqual(p["data_source"],"synthetic_loan_demo")
        self.assertEqual(len(p["factors"]),len(FEATURES))
        self.assertEqual(set(f["feature"] for f in p["factors"]),set(FEATURES))
    def test_explanation_reconstructs_probability(self):
        p=self.model.predict(SAMPLE)
        logit=self.model.pipeline.named_steps["logisticregression"].intercept_[0] + sum(f["log_odds_contribution"] for f in p["factors"])
        self.assertAlmostEqual(float(1/(1+math.exp(-logit))),p["synthetic_event_probability"],places=4)
    def test_artificial_holdout_counts(self):
        self.assertEqual(self.model.metrics["sample_count"],6000)
        self.assertEqual(self.model.metrics["train_count"],4800)
        self.assertEqual(self.model.metrics["test_count"],1200)
        self.assertEqual(self.model.metrics["generator_seed"],42)

if __name__=="__main__": unittest.main()
