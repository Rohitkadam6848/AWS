"""
Synthetic Pune Restaurant & Festival Surplus Dataset Generator.
CLEARLY LABELED SYNTHETIC DATA for hackathon demonstration and baseline ML evaluation.
Do not claim real-world predictive accuracy from this synthetic dataset.
"""
from __future__ import annotations

import numpy as np
import pandas as pd


def generate_synthetic_pune_surplus_data(n_rows: int = 600, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    day_of_week = rng.integers(0, 7, size=n_rows)
    hour_of_day = rng.integers(11, 23, size=n_rows)
    is_weekend = (day_of_week >= 5).astype(int)
    is_festival = rng.choice([0, 1], size=n_rows, p=[0.8, 0.2])
    guest_count = np.where(
        is_festival == 1,
        rng.integers(120, 600, size=n_rows),
        rng.integers(30, 180, size=n_rows),
    )
    rain_mm = rng.exponential(scale=2.0, size=n_rows) * rng.choice([0, 1], size=n_rows, p=[0.7, 0.3])
    restaurant_category_idx = rng.integers(0, 4, size=n_rows)  # 0: Bakery, 1: Casual, 2: Hotel, 3: Caterer

    # True synthetic demand & prepared quantities with realistic noise
    prepared_meals = (
        guest_count * (1.05 + 0.08 * restaurant_category_idx + 0.1 * is_festival)
        + rng.normal(0, 6, size=n_rows)
    ).clip(20, 900)

    demand_factor = (
        0.78
        + 0.08 * is_weekend
        - 0.015 * np.minimum(rain_mm, 12)
        - 0.04 * is_festival
        + 0.03 * (hour_of_day >= 19)
        + rng.normal(0, 0.05, size=n_rows)
    ).clip(0.45, 0.98)

    actual_demand = (prepared_meals * demand_factor).round().clip(5, prepared_meals)
    surplus_meals = np.maximum(0, prepared_meals - actual_demand).round()

    return pd.DataFrame(
        {
            "day_of_week": day_of_week,
            "hour_of_day": hour_of_day,
            "is_weekend": is_weekend,
            "is_festival": is_festival,
            "guest_count": guest_count,
            "rain_mm": np.round(rain_mm, 2),
            "restaurant_category_idx": restaurant_category_idx,
            "prepared_meals": np.round(prepared_meals),
            "actual_demand": actual_demand,
            "surplus_meals": surplus_meals,
        }
    )
