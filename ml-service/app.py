from fastapi import FastAPI
from pydantic import BaseModel, Field

from forecasting.model import predict_surplus, train_surplus_model

app = FastAPI(title="FeastSave ML Forecasting Service", version="1.0.0")
TRAINED_MODEL = train_surplus_model()


class ForecastRequest(BaseModel):
    day_of_week: int = Field(ge=0, le=6)
    hour_of_day: int = Field(ge=0, le=23)
    is_festival: bool = False
    guest_count: int = Field(ge=1, le=5000)
    rain_mm: float = Field(default=0.0, ge=0.0)
    restaurant_category_idx: int = Field(default=1, ge=0, le=3)
    prepared_meals: int = Field(ge=1, le=5000)


@app.get("/health")
def health():
    return {"status": "ok", "model": "GradientBoostingRegressor-SyntheticDemo"}


@app.post("/forecast")
def forecast(req: ForecastRequest):
    return predict_surplus(TRAINED_MODEL, req.model_dump())
