
from flask import Flask, request, jsonify
from flask_cors import CORS
import pandas as pd
import joblib
import sqlite3
from pathlib import Path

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

    if end_date < start_date:
        return jsonify({
            "error": "End date cannot be before start date"
        }), 400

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
        return jsonify({
            "error": "This stall is already booked for these dates"
        }), 409

    from datetime import date

    start = date.fromisoformat(start_date)
    end = date.fromisoformat(end_date)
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

@app.route("/api/predict", methods=["POST"])
def predict():
    try:
        data = request.get_json()

        if not data:
            return jsonify({
                "error": "Please provide project details"
            }), 400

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
