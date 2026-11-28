
import pytest


def get_project_data():
    return {
        "project_name": "Automated Test Project",
        "client_name": "Test Motors",
        "client_email": "test@example.com",
        "client_phone": "9999999999",
        "event_type": "Car Launch",
        "venue": "Test Venue",
        "start_date": "2026-12-01",
        "end_date": "2026-12-03",
        "initial_estimate": 500000,
        "project_data": {}
    }


def get_prediction_data():
    return {
        "event_type": "Car Launch",
        "event_duration_days": 3,
        "booth_width_m": 7,
        "booth_depth_m": 7,
        "booth_height_m": 9,
        "booth_area_sqm": 49,
        "structure_type": "Modular",
        "material_quality": "Standard",
        "platform_area_sqm": 20,
        "vehicle_display_count": 2,
        "led_screen_area_sqm": 30,
        "led_load_kw": 10,
        "lighting_points": 20,
        "branding_area_sqm": 40,
        "planned_workers": 10,
        "planned_labour_hours": 100,
        "transport_distance_km": 100,
        "transport_trips": 2,
        "planned_installation_days": 2,
        "design_revisions_at_quote": 2,
        "estimated_material_cost_inr": 200000,
        "estimated_labour_cost_inr": 50000,
        "estimated_branding_cost_inr": 30000,
        "estimated_led_electrical_cost_inr": 40000,
        "estimated_transport_cost_inr": 20000,
        "estimated_installation_cost_inr": 30000,
        "estimated_other_cost_inr": 10000,
        "initial_estimate_inr": 500000
    }


def create_project(client):
    response = client.post(
        "/api/projects",
        json=get_project_data()
    )

    assert response.status_code == 201

    return response.get_json()["project_id"]


def test_health_api(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.get_json()["status"] == "success"
    assert response.get_json()["models_loaded"] is True


def test_get_company(client):
    response = client.get("/api/company")

    assert response.status_code == 200
    assert "company_name" in response.get_json()


def test_update_company(client):
    response = client.put(
        "/api/company",
        json={
            "company_name": "AutoFab Test Company",
            "phone": "9999999999",
            "email": "test@autofab.com"
        }
    )

    assert response.status_code == 200
    assert response.get_json()["company_name"] == "AutoFab Test Company"

    saved = client.get("/api/company").get_json()

    assert saved["phone"] == "9999999999"
    assert saved["email"] == "test@autofab.com"


def test_update_company_without_data(client):
    response = client.put("/api/company", json={})

    assert response.status_code == 400


def test_create_project(client):
    response = client.post(
        "/api/projects",
        json=get_project_data()
    )

    assert response.status_code == 201
    assert response.get_json()["status"] == "success"
    assert response.get_json()["project_id"] > 0


def test_create_project_without_required_fields(client):
    response = client.post(
        "/api/projects",
        json={"project_name": "Incomplete Project"}
    )

    assert response.status_code == 400


def test_get_projects(client):
    create_project(client)

    response = client.get("/api/projects")

    assert response.status_code == 200
    assert len(response.get_json()) == 1
    assert response.get_json()[0]["project_name"] == "Automated Test Project"


def test_get_single_project(client):
    project_id = create_project(client)

    response = client.get(f"/api/projects/{project_id}")

    assert response.status_code == 200
    assert response.get_json()["client_name"] == "Test Motors"


def test_get_missing_project(client):
    response = client.get("/api/projects/99999")

    assert response.status_code == 404


def test_ml_prediction(client):
    response = client.post(
        "/api/predict",
        json=get_prediction_data()
    )

    assert response.status_code == 200

    result = response.get_json()

    assert result["status"] == "success"
    assert result["predicted_final_cost_inr"] > 0
    assert result["predicted_risk"] in ["Low", "Medium", "High"]

    probabilities = result["risk_probabilities"]

    assert set(probabilities.keys()) == {"Low", "Medium", "High"}
    assert sum(probabilities.values()) == pytest.approx(100, abs=0.1)


def test_prediction_with_missing_fields(client):
    response = client.post(
        "/api/predict",
        json={"event_type": "Car Launch"}
    )

    assert response.status_code == 400


def test_prediction_with_zero_estimate(client):
    data = get_prediction_data()
    data["initial_estimate_inr"] = 0

    response = client.post("/api/predict", json=data)

    assert response.status_code == 400


def test_create_quotation(client):
    project_id = create_project(client)

    response = client.post(
        "/api/quotations",
        json={
            "project_id": project_id,
            "items": [
                {
                    "description": "Fabrication",
                    "quantity": 2,
                    "unit_price": 5000
                }
            ],
            "discount_percent": 0,
            "gst_percent": 10,
            "status": "Draft"
        }
    )

    assert response.status_code == 201

    result = response.get_json()

    assert result["subtotal"] == 10000
    assert result["gst_amount"] == 1000
    assert result["total_amount"] == 11000
    assert result["quotation_id"] > 0


def test_get_quotations(client):
    project_id = create_project(client)

    client.post(
        "/api/quotations",
        json={
            "project_id": project_id,
            "items": [
                {
                    "description": "LED Setup",
                    "quantity": 1,
                    "unit_price": 20000
                }
            ],
            "gst_percent": 18
        }
    )

    response = client.get("/api/quotations")

    assert response.status_code == 200
    assert len(response.get_json()) == 1


def test_get_single_quotation(client):
    project_id = create_project(client)

    create_response = client.post(
        "/api/quotations",
        json={
            "project_id": project_id,
            "items": [
                {
                    "description": "Stage Setup",
                    "quantity": 1,
                    "unit_price": 10000
                }
            ],
            "gst_percent": 18
        }
    )

    quotation_id = create_response.get_json()["quotation_id"]

    response = client.get(f"/api/quotations/{quotation_id}")

    assert response.status_code == 200
    assert response.get_json()["project_name"] == "Automated Test Project"
    assert response.get_json()["total_amount"] == 11800
    assert "company" in response.get_json()


def test_quotation_with_invalid_project(client):
    response = client.post(
        "/api/quotations",
        json={
            "project_id": 99999,
            "items": [
                {
                    "description": "Test Item",
                    "quantity": 1,
                    "unit_price": 1000
                }
            ]
        }
    )

    assert response.status_code == 404


def test_quotation_with_invalid_discount(client):
    project_id = create_project(client)

    response = client.post(
        "/api/quotations",
        json={
            "project_id": project_id,
            "items": [
                {
                    "description": "Test Item",
                    "quantity": 1,
                    "unit_price": 1000
                }
            ],
            "discount_percent": 150
        }
    )

    assert response.status_code == 400


def test_quotation_without_items(client):
    project_id = create_project(client)

    response = client.post(
        "/api/quotations",
        json={
            "project_id": project_id,
            "items": []
        }
    )

    assert response.status_code == 400
