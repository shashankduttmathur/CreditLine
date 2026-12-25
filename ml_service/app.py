from fastapi import FastAPI
from pydantic import BaseModel, ConfigDict, Field, model_validator
from ml_service.model import train_demo

class LoanScenario(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    monthly_income: float = Field(ge=10000, le=300000)
    monthly_debt: float = Field(ge=0, le=450000)
    employment_months: int = Field(ge=0, le=600)
    utilization_pct: float = Field(ge=0, le=150)
    late_payments_12m: int = Field(ge=0, le=12)

    @model_validator(mode="after")
    def check_dti(self):
        if self.monthly_debt > 1.5 * self.monthly_income:
            raise ValueError("Debt obligations cannot exceed 150% of monthly income in this teaching dataset.")
        return self

model = train_demo()
app = FastAPI(title="CreditLens Synthetic ML Service", version="1.0.0")

@app.get("/health")
def health():
    return {"ok": True, "model_version": model.metrics["model_version"], "educational_only": True}

@app.get("/model")
def info():
    return model.metrics

@app.post("/score")
def score(scenario: LoanScenario):
    return model.predict(scenario.model_dump())
