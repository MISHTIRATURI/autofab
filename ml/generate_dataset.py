import numpy as np
import pandas as pd
from pathlib import Path

np.random.seed(42)

n = 1500

event_types = [
    "Car Launch",
    "Auto Expo",
    "Dealership Activation",
    "Test Drive Event",
    "Brand Promotion"
]

structure_types = [
    "Modular",
    "Custom Fabricated",
    "Truss",
    "Hybrid"
]

material_qualities = [
    "Standard",
    "Premium",
    "Luxury"
]

rows = []

for i in range(n):
    event_type = np.random.choice(event_types)
    structure_type = np.random.choice(structure_types)
    material_quality = np.random.choice(material_qualities)

    width = np.random.uniform(3, 30)
    depth = np.random.uniform(3, 20)
    height = np.random.uniform(2.4, 6)

    area = width * depth
    duration = np.random.randint(1, 8)
    platform_area = area * np.random.uniform(0.1, 0.7)
    vehicles = np.random.randint(0, 9)

    led_area = np.random.uniform(0, min(area * 0.8, 100))
    lighting_points = np.random.randint(4, 101)
    led_load = led_area * 0.18 + lighting_points * 0.025

    branding_area = area * np.random.uniform(0.5, 2.5)
    workers = np.random.randint(4, 45)
    labour_hours = workers * duration * np.random.uniform(7, 12)

    distance = np.random.uniform(5, 1500)
    trips = np.random.randint(1, 9)
    installation_days = np.random.randint(1, 11)
    design_revisions = np.random.randint(0, 6)

    material_rate = {
        "Standard": 900,
        "Premium": 1450,
        "Luxury": 2200
    }[material_quality]

    structure_multiplier = {
        "Modular": 1.0,
        "Custom Fabricated": 1.35,
        "Truss": 1.2,
        "Hybrid": 1.5
    }[structure_type]

    material_cost = (
        area * height * material_rate * structure_multiplier
        + platform_area * material_rate * 0.8
    )

    labour_cost = labour_hours * np.random.uniform(180, 350)
    branding_cost = branding_area * np.random.uniform(250, 650)
    led_cost = led_area * np.random.uniform(1800, 3500) + led_load * 5000
    transport_cost = distance * trips * np.random.uniform(18, 35)
    installation_cost = installation_days * workers * np.random.uniform(900, 1600)
    other_cost = area * np.random.uniform(250, 600) + vehicles * 12000

    estimated_cost = (
        material_cost
        + labour_cost
        + branding_cost
        + led_cost
        + transport_cost
        + installation_cost
        + other_cost
    )

    initial_estimate = estimated_cost * np.random.uniform(1.08, 1.22)

    complexity_factor = (
        design_revisions * 0.012
        + max(0, 4 - installation_days) * 0.018
        + (0.025 if structure_type == "Custom Fabricated" else 0)
        + (0.035 if material_quality == "Luxury" else 0)
    )

    actual_cost = initial_estimate * (
        1 + complexity_factor + np.random.normal(0.015, 0.055)
    )

    actual_cost = max(actual_cost, 0.7 * initial_estimate)

    overrun_percent = (
        (actual_cost - initial_estimate) / initial_estimate
    ) * 100

    if overrun_percent <= 5:
        risk = "Low"
    elif overrun_percent <= 15:
        risk = "Medium"
    else:
        risk = "High"

    rows.append({
        "project_id": f"AF-{i + 1:04d}",
        "event_type": event_type,
        "event_duration_days": duration,
        "booth_width_m": round(width, 2),
        "booth_depth_m": round(depth, 2),
        "booth_height_m": round(height, 2),
        "booth_area_sqm": round(area, 2),
        "structure_type": structure_type,
        "material_quality": material_quality,
        "platform_area_sqm": round(platform_area, 2),
        "vehicle_display_count": vehicles,
        "led_screen_area_sqm": round(led_area, 2),
        "led_load_kw": round(led_load, 2),
        "lighting_points": lighting_points,
        "branding_area_sqm": round(branding_area, 2),
        "planned_workers": workers,
        "planned_labour_hours": round(labour_hours, 2),
        "transport_distance_km": round(distance, 2),
        "transport_trips": trips,
        "planned_installation_days": installation_days,
        "design_revisions_at_quote": design_revisions,
        "estimated_material_cost_inr": round(material_cost, 2),
        "estimated_labour_cost_inr": round(labour_cost, 2),
        "estimated_branding_cost_inr": round(branding_cost, 2),
        "estimated_led_electrical_cost_inr": round(led_cost, 2),
        "estimated_transport_cost_inr": round(transport_cost, 2),
        "estimated_installation_cost_inr": round(installation_cost, 2),
        "estimated_other_cost_inr": round(other_cost, 2),
        "initial_estimate_inr": round(initial_estimate, 2),
        "actual_final_cost_inr": round(actual_cost, 2),
        "overrun_percent": round(overrun_percent, 2),
        "overrun_risk": risk
    })

df = pd.DataFrame(rows)

output_dir = Path(__file__).parent / "data"
output_dir.mkdir(parents=True, exist_ok=True)

output_file = output_dir / "autofab_synthetic_dataset.csv"
df.to_csv(output_file, index=False)

print("Dataset created successfully.")
print(f"Records: {len(df)}")
print(f"Columns: {len(df.columns)}")
print(f"Saved to: {output_file}")
print("\nRisk distribution:")
print(df["overrun_risk"].value_counts())
print("\nDataset preview:")
print(df.head())
