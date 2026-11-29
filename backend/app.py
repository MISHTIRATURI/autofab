
from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import joblib
import sqlite3
import json
import math
from pathlib import Path
from datetime import datetime, date

app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / "ml" / "models"
DB_PATH = BASE_DIR / "backend" / "autofab.db"

cost_model = joblib.load(MODEL_DIR / "cost_prediction_model.pkl")
risk_model = joblib.load(MODEL_DIR / "risk_classification_model.pkl")
feature_columns = joblib.load(MODEL_DIR / "feature_columns.pkl")


def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    connection = get_db()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS stalls (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            stall_name TEXT NOT NULL UNIQUE,
            width REAL NOT NULL,
            depth REAL NOT NULL,
            area REAL NOT NULL,
            location TEXT NOT NULL,
            price_per_day REAL NOT NULL,
            description TEXT
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            stall_id INTEGER NOT NULL,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            event_name TEXT NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            total_price REAL NOT NULL,
            status TEXT DEFAULT 'Confirmed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (stall_id) REFERENCES stalls(id)
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            project_name TEXT NOT NULL,
            client_name TEXT NOT NULL,
            client_email TEXT,
            client_phone TEXT,
            event_type TEXT,
            venue TEXT,
            start_date TEXT,
            end_date TEXT,
            initial_estimate REAL DEFAULT 0,
            predicted_cost REAL DEFAULT 0,
            overrun_percent REAL DEFAULT 0,
            predicted_risk TEXT,
            status TEXT DEFAULT 'Draft',
            project_data TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS quotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            quotation_number TEXT UNIQUE NOT NULL,
            project_id INTEGER NOT NULL,
            quote_date TEXT NOT NULL,
            valid_until TEXT,
            subtotal REAL NOT NULL,
            discount_percent REAL DEFAULT 0,
            discount_amount REAL DEFAULT 0,
            gst_percent REAL DEFAULT 0,
            gst_amount REAL DEFAULT 0,
            total_amount REAL NOT NULL,
            items_json TEXT NOT NULL,
            terms TEXT,
            payment_terms TEXT,
            status TEXT DEFAULT 'Draft',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (project_id) REFERENCES projects(id)
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS company_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            company_name TEXT DEFAULT 'AutoFab',
            tagline TEXT DEFAULT 'Event Fabrication Solutions',
            address TEXT DEFAULT '',
            phone TEXT DEFAULT '',
            email TEXT DEFAULT '',
            gstin TEXT DEFAULT '',
            logo_url TEXT DEFAULT '',
            authorized_signatory TEXT DEFAULT '',
            payment_terms TEXT DEFAULT '50% advance and remaining amount as agreed.',
            quotation_terms TEXT DEFAULT 'This quotation is valid until the date mentioned above. Any additional work or design changes may be charged separately.'
        )
    """)

    connection.execute("""
        INSERT OR IGNORE INTO company_settings (id)
        VALUES (1)
    """)

    stall_count = connection.execute(
        "SELECT COUNT(*) FROM stalls"
    ).fetchone()[0]

    if stall_count == 0:
        stalls = [
            ("Stall A1", 3, 3, 9, "Hall A", 5000, "Compact exhibition stall"),
            ("Stall A2", 3, 6, 18, "Hall A", 8500, "Standard exhibition stall"),
            ("Stall A3", 6, 6, 36, "Hall A", 15000, "Large exhibition stall"),
            ("Stall B1", 6, 9, 54, "Hall B", 22000, "Premium display stall"),
            ("Stall B2", 9, 9, 81, "Hall B", 30000, "Large premium display space"),
            ("Stall C1", 9, 12, 108, "Outdoor Area", 35000, "Outdoor vehicle display space")
        ]

        connection.executemany("""
            INSERT INTO stalls
            (stall_name, width, depth, area, location, price_per_day, description)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, stalls)

    connection.commit()
    connection.close()


initialize_database()


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "success",
        "message": "AutoFab API is running",
        "models_loaded": True
    })


@app.route("/api/company", methods=["GET"])
def get_company():
    connection = get_db()
    company = connection.execute(
        "SELECT * FROM company_settings WHERE id = 1"
    ).fetchone()
    connection.close()
    return jsonify(dict(company))


@app.route("/api/company", methods=["PUT"])
def update_company():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Company details are required"}), 400

    allowed_fields = [
        "company_name",
        "tagline",
        "address",
        "phone",
        "email",
        "gstin",
        "logo_url",
        "authorized_signatory",
        "payment_terms",
        "quotation_terms"
    ]

    updates = {
        field: data[field]
        for field in allowed_fields
        if field in data
    }

    if not updates:
        return jsonify({"error": "No valid company fields provided"}), 400

    query = ", ".join(f"{field} = ?" for field in updates)

    connection = get_db()
    connection.execute(
        f"UPDATE company_settings SET {query} WHERE id = 1",
        list(updates.values())
    )
    connection.commit()

    company = connection.execute(
        "SELECT * FROM company_settings WHERE id = 1"
    ).fetchone()

    connection.close()
    return jsonify(dict(company))


@app.route("/api/projects", methods=["GET"])
def get_projects():
    connection = get_db()

    projects = connection.execute("""
        SELECT id, project_name, client_name, client_email,
               client_phone, event_type, venue, start_date,
               end_date, initial_estimate, predicted_cost,
               overrun_percent, predicted_risk, status,
               project_data, created_at
        FROM projects
        ORDER BY id DESC
    """).fetchall()

    connection.close()

    result = []

    for project in projects:
        project_data = dict(project)

        try:
            project_data["project_data"] = json.loads(
                project_data["project_data"] or "{}"
            )
        except (TypeError, ValueError):
            project_data["project_data"] = {}

        result.append(project_data)

    return jsonify(result)


@app.route("/api/projects", methods=["POST"])
def create_project():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Project details are required"}), 400

    required_fields = ["project_name", "client_name"]

    missing = [
        field for field in required_fields
        if not data.get(field)
    ]

    if missing:
        return jsonify({
            "error": "Project name and client name are required",
            "missing_fields": missing
        }), 400

    connection = get_db()

    cursor = connection.execute("""
        INSERT INTO projects (
            project_name,
            client_name,
            client_email,
            client_phone,
            event_type,
            venue,
            start_date,
            end_date,
            initial_estimate,
            predicted_cost,
            overrun_percent,
            predicted_risk,
            status,
            project_data
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        data["project_name"],
        data["client_name"],
        data.get("client_email", ""),
        data.get("client_phone", ""),
        data.get("event_type", ""),
        data.get("venue", ""),
        data.get("start_date", ""),
        data.get("end_date", ""),
        float(data.get("initial_estimate", 0)),
        float(data.get("predicted_cost", 0)),
        float(data.get("overrun_percent", 0)),
        data.get("predicted_risk", ""),
        data.get("status", "Draft"),
        json.dumps(data.get("project_data", {}))
    ))

    project_id = cursor.lastrowid
    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Project saved successfully",
        "project_id": project_id
    }), 201


@app.route("/api/projects/<int:project_id>/prediction", methods=["POST"])
def save_project_prediction(project_id):
    data = request.get_json(silent=True)

    if not data:
        return jsonify({"error": "Prediction details are required"}), 400

    try:
        predicted_cost = float(data["predicted_cost"])
        overrun_percent = float(data["overrun_percent"])
        predicted_risk = str(data["predicted_risk"])

        if not math.isfinite(predicted_cost) or not math.isfinite(overrun_percent):
            raise ValueError("Prediction values must be valid numbers")

        if predicted_cost < 0 or not predicted_risk.strip():
            raise ValueError("Invalid prediction details")

    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Valid prediction details are required"}), 400

    connection = get_db()

    project = connection.execute(
        "SELECT id FROM projects WHERE id = ?",
        (project_id,)
    ).fetchone()

    if not project:
        connection.close()
        return jsonify({"error": "Project not found"}), 404

    connection.execute("""
        UPDATE projects
        SET predicted_cost = ?,
            overrun_percent = ?,
            predicted_risk = ?
        WHERE id = ?
    """, (
        predicted_cost,
        overrun_percent,
        predicted_risk,
        project_id
    ))

    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Prediction saved successfully"
    })


@app.route("/api/projects/<int:project_id>", methods=["GET"])
def get_project(project_id):
    connection = get_db()
    project = connection.execute(
        "SELECT * FROM projects WHERE id = ?",
        (project_id,)
    ).fetchone()
    connection.close()

    if not project:
        return jsonify({"error": "Project not found"}), 404

    result = dict(project)
    result["project_data"] = json.loads(result["project_data"])
    return jsonify(result)


@app.route("/api/quotations", methods=["GET"])
def get_quotations():
    connection = get_db()

    quotations = connection.execute("""
        SELECT
            quotations.*,
            projects.project_name,
            projects.client_name,
            projects.event_type
        FROM quotations
        JOIN projects ON quotations.project_id = projects.id
        ORDER BY quotations.id DESC
    """).fetchall()

    connection.close()
    return jsonify([dict(quotation) for quotation in quotations])


@app.route("/api/quotations", methods=["POST"])
def create_quotation():
    data = request.get_json()

    if not data:
        return jsonify({"error": "Quotation details are required"}), 400

    project_id = data.get("project_id")

    if not project_id:
        return jsonify({"error": "Project ID is required"}), 400

    items = data.get("items", [])

    if not isinstance(items, list) or not items:
        return jsonify({"error": "At least one quotation item is required"}), 400

    try:
        subtotal = 0

        for item in items:
            quantity = float(item.get("quantity", 0))
            unit_price = float(item.get("unit_price", 0))

            if quantity <= 0 or unit_price < 0:
                raise ValueError("Quantity must be positive and price cannot be negative")

            subtotal += quantity * unit_price

        discount_percent = float(data.get("discount_percent", 0))
        gst_percent = float(data.get("gst_percent", 0))

        if not 0 <= discount_percent <= 100:
            raise ValueError("Discount must be between 0 and 100")

        if not 0 <= gst_percent <= 100:
            raise ValueError("GST must be between 0 and 100")

        discount_amount = subtotal * discount_percent / 100
        taxable_amount = subtotal - discount_amount
        gst_amount = taxable_amount * gst_percent / 100
        total_amount = taxable_amount + gst_amount

    except (TypeError, ValueError) as error:
        return jsonify({"error": str(error)}), 400

    connection = get_db()

    project = connection.execute(
        "SELECT id FROM projects WHERE id = ?",
        (project_id,)
    ).fetchone()

    if not project:
        connection.close()
        return jsonify({"error": "Project not found"}), 404

    quote_date = data.get("quote_date") or date.today().isoformat()
    valid_until = data.get("valid_until", "")

    quote_prefix = datetime.now().strftime("AF-%Y%m%d")
    quote_count = connection.execute(
        "SELECT COUNT(*) FROM quotations WHERE quotation_number LIKE ?",
        (quote_prefix + "-%",)
    ).fetchone()[0] + 1

    quotation_number = f"{quote_prefix}-{quote_count:03d}"

    cursor = connection.execute("""
        INSERT INTO quotations (
            quotation_number,
            project_id,
            quote_date,
            valid_until,
            subtotal,
            discount_percent,
            discount_amount,
            gst_percent,
            gst_amount,
            total_amount,
            items_json,
            terms,
            payment_terms,
            status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        quotation_number,
        project_id,
        quote_date,
        valid_until,
        round(subtotal, 2),
        discount_percent,
        round(discount_amount, 2),
        gst_percent,
        round(gst_amount, 2),
        round(total_amount, 2),
        json.dumps(items),
        data.get("terms", ""),
        data.get("payment_terms", ""),
        data.get("status", "Draft")
    ))

    quotation_id = cursor.lastrowid
    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Quotation created successfully",
        "quotation_id": quotation_id,
        "quotation_number": quotation_number,
        "subtotal": round(subtotal, 2),
        "discount_amount": round(discount_amount, 2),
        "gst_amount": round(gst_amount, 2),
        "total_amount": round(total_amount, 2)
    }), 201


@app.route("/api/quotations/<int:quotation_id>", methods=["GET"])
def get_quotation(quotation_id):
    connection = get_db()

    quotation = connection.execute("""
        SELECT
            quotations.*,
            projects.project_name,
            projects.client_name,
            projects.client_email,
            projects.client_phone,
            projects.event_type,
            projects.venue,
            projects.start_date,
            projects.end_date,
            projects.project_data
        FROM quotations
        JOIN projects ON quotations.project_id = projects.id
        WHERE quotations.id = ?
    """, (quotation_id,)).fetchone()

    company = connection.execute(
        "SELECT * FROM company_settings WHERE id = 1"
    ).fetchone()

    connection.close()

    if not quotation:
        return jsonify({"error": "Quotation not found"}), 404

    result = dict(quotation)
    result["items"] = json.loads(result.pop("items_json"))
    result["project_data"] = json.loads(result["project_data"])
    result["company"] = dict(company)

    return jsonify(result)


@app.route("/api/stalls", methods=["GET"])
def get_stalls():
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")

    connection = get_db()

    if start_date and end_date:
        stalls = connection.execute("""
            SELECT * FROM stalls
            WHERE id NOT IN (
                SELECT stall_id FROM bookings
                WHERE status = 'Confirmed'
                AND start_date <= ?
                AND end_date >= ?
            )
            ORDER BY id
        """, (end_date, start_date)).fetchall()
    else:
        stalls = connection.execute(
            "SELECT * FROM stalls ORDER BY id"
        ).fetchall()

    connection.close()
    return jsonify([dict(stall) for stall in stalls])


@app.route("/api/bookings", methods=["POST"])
def create_booking():
    data = request.get_json()

    required_fields = [
        "stall_id",
        "customer_name",
        "customer_email",
        "event_name",
        "start_date",
        "end_date"
    ]

    if not data:
        return jsonify({"error": "Please provide booking details"}), 400

    missing_fields = [
        field for field in required_fields
        if not data.get(field)
    ]

    if missing_fields:
        return jsonify({
            "error": "Missing required fields",
            "missing_fields": missing_fields
        }), 400

    start_date = data["start_date"]
    end_date = data["end_date"]

    try:
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
    except ValueError:
        return jsonify({"error": "Dates must use YYYY-MM-DD format"}), 400

    if end < start:
        return jsonify({"error": "End date cannot be before start date"}), 400

    connection = get_db()

    stall = connection.execute(
        "SELECT * FROM stalls WHERE id = ?",
        (data["stall_id"],)
    ).fetchone()

    if not stall:
        connection.close()
        return jsonify({"error": "Stall not found"}), 404

    conflict = connection.execute("""
        SELECT id FROM bookings
        WHERE stall_id = ?
        AND status = 'Confirmed'
        AND start_date <= ?
        AND end_date >= ?
    """, (data["stall_id"], end_date, start_date)).fetchone()

    if conflict:
        connection.close()
        return jsonify({"error": "This stall is already booked for these dates"}), 409

    number_of_days = (end - start).days + 1
    total_price = number_of_days * stall["price_per_day"]

    cursor = connection.execute("""
        INSERT INTO bookings (
            stall_id,
            customer_name,
            customer_email,
            event_name,
            start_date,
            end_date,
            total_price
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (
        data["stall_id"],
        data["customer_name"],
        data["customer_email"],
        data["event_name"],
        start_date,
        end_date,
        total_price
    ))

    booking_id = cursor.lastrowid
    connection.commit()
    connection.close()

    return jsonify({
        "status": "success",
        "message": "Stall booked successfully",
        "booking_id": booking_id,
        "total_price": total_price
    }), 201


@app.route("/api/bookings", methods=["GET"])
def get_bookings():
    connection = get_db()

    bookings = connection.execute("""
        SELECT
            bookings.*,
            stalls.stall_name,
            stalls.location,
            stalls.area
        FROM bookings
        JOIN stalls ON bookings.stall_id = stalls.id
        ORDER BY bookings.created_at DESC
    """).fetchall()

    connection.close()
    return jsonify([dict(booking) for booking in bookings])


@app.route("/api/optimise", methods=["POST"])
def optimise():
    try:
        data = request.get_json()

        if not data:
            return jsonify({"error": "Please provide project details"}), 400

        missing_fields = [
            field for field in feature_columns
            if field not in data
        ]

        if missing_fields:
            return jsonify({
                "error": "Missing required fields",
                "missing_fields": missing_fields
            }), 400

        initial_estimate = float(data["initial_estimate_inr"])

        if initial_estimate <= 0:
            return jsonify({
                "error": "Initial estimate must be greater than zero"
            }), 400

        original_input = pd.DataFrame(
            [[data[field] for field in feature_columns]],
            columns=feature_columns
        )

        original_cost = float(cost_model.predict(original_input)[0])
        recommendations = []

        scenarios = []

        if data["material_quality"] == "Premium":
            scenarios.append({
                "field": "material_quality",
                "factor": "Material Quality",
                "reason": "Evaluate Standard material where it meets project requirements.",
                "changes": {"material_quality": "Standard"}
            })
        elif data["material_quality"] == "Luxury":
            scenarios.append({
                "field": "material_quality",
                "factor": "Material Quality",
                "reason": "Evaluate Premium material where it meets project requirements.",
                "changes": {"material_quality": "Premium"}
            })

        if float(data["led_screen_area_sqm"]) > 0:
            scenarios.append({
                "field": "led_screen_area_sqm",
                "factor": "LED Screen Area",
                "reason": "Evaluate a smaller LED display while maintaining event visibility.",
                "changes": {
                    "led_screen_area_sqm": round(float(data["led_screen_area_sqm"]) * 0.8, 2)
                }
            })

        if float(data["branding_area_sqm"]) > 0:
            scenarios.append({
                "field": "branding_area_sqm",
                "factor": "Branding Area",
                "reason": "Evaluate a more efficient branding layout.",
                "changes": {
                    "branding_area_sqm": round(float(data["branding_area_sqm"]) * 0.8, 2)
                }
            })

        if int(data["transport_trips"]) > 1:
            scenarios.append({
                "field": "transport_trips",
                "factor": "Transport Trips",
                "reason": "Evaluate whether logistics can be consolidated into fewer trips.",
                "changes": {"transport_trips": int(data["transport_trips"]) - 1}
            })

        if int(data["design_revisions_at_quote"]) > 0:
            scenarios.append({
                "field": "design_revisions_at_quote",
                "factor": "Design Revisions",
                "reason": "Evaluate a more finalised design before quotation.",
                "changes": {
                    "design_revisions_at_quote": int(data["design_revisions_at_quote"]) - 1
                }
            })

        if int(data["planned_installation_days"]) > 1:
            scenarios.append({
                "field": "planned_installation_days",
                "factor": "Installation Duration",
                "reason": "Evaluate whether installation planning can be made more efficient.",
                "changes": {
                    "planned_installation_days": int(data["planned_installation_days"]) - 1
                }
            })

        for scenario in scenarios:
            suggested_inputs = dict(data)
            suggested_inputs.update(scenario["changes"])

            field = scenario["field"]

            if suggested_inputs[field] == data[field]:
                continue

            scenario_input = pd.DataFrame(
                [[suggested_inputs[column] for column in feature_columns]],
                columns=feature_columns
            )

            predicted_cost = float(
                cost_model.predict(scenario_input)[0]
            )

            predicted_risk = str(
                risk_model.predict(scenario_input)[0]
            )

            recommendations.append({
                "field": field,
                "factor": scenario["factor"],
                "reason": scenario["reason"],
                "original_value": data[field],
                "suggested_value": suggested_inputs[field],
                "predicted_final_cost_inr": round(predicted_cost, 2),
                "predicted_risk": predicted_risk,
                "predicted_savings_inr": round(
                    original_cost - predicted_cost, 2
                ),
                "suggested_inputs": suggested_inputs
            })

        recommendations.sort(
            key=lambda item: item["predicted_savings_inr"],
            reverse=True
        )

        return jsonify({
            "status": "success",
            "recommendations": recommendations,
            "message": (
                "Alternative configurations evaluated using the trained ML models."
                if recommendations else
                "No alternative configurations were available for this project."
            )
        })

    except (TypeError, ValueError, KeyError) as error:
        return jsonify({"error": str(error)}), 400

    except Exception as error:
        return jsonify({"error": str(error)}), 500


@app.route("/api/predict", methods=["POST"])
def predict():
    try:
        data = request.get_json()

        if not data:
            return jsonify({"error": "Please provide project details"}), 400

        missing_fields = [
            field for field in feature_columns
            if field not in data
        ]

        if missing_fields:
            return jsonify({
                "error": "Missing required fields",
                "missing_fields": missing_fields
            }), 400

        initial_estimate = float(data["initial_estimate_inr"])

        if initial_estimate <= 0:
            return jsonify({
                "error": "Initial estimate must be greater than zero"
            }), 400

        input_data = pd.DataFrame(
            [[data[field] for field in feature_columns]],
            columns=feature_columns
        )

        predicted_cost = float(cost_model.predict(input_data)[0])
        predicted_risk = str(risk_model.predict(input_data)[0])

        overrun_amount = predicted_cost - initial_estimate
        overrun_percent = (overrun_amount / initial_estimate) * 100

        probabilities = risk_model.predict_proba(input_data)[0]

        risk_probabilities = {
            str(label): round(float(probability) * 100, 2)
            for label, probability in zip(
                risk_model.classes_,
                probabilities
            )
        }

        return jsonify({
            "status": "success",
            "predicted_final_cost_inr": round(predicted_cost, 2),
            "initial_estimate_inr": round(initial_estimate, 2),
            "predicted_overrun_amount_inr": round(overrun_amount, 2),
            "predicted_overrun_percent": round(overrun_percent, 2),
            "predicted_risk": predicted_risk,
            "risk_probabilities": risk_probabilities
        })

    except (TypeError, ValueError) as error:
        return jsonify({"error": str(error)}), 400

    except Exception as error:
        return jsonify({"error": str(error)}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
