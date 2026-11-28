import pandas as pd
import numpy as np
import joblib

from pathlib import Path
from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix

BASE_DIR = Path(__file__).parent
DATA_PATH = BASE_DIR / "data" / "autofab_synthetic_dataset.csv"
MODEL_DIR = BASE_DIR / "models"
MODEL_DIR.mkdir(parents=True, exist_ok=True)

df = pd.read_csv(DATA_PATH)

excluded_columns = [
    "project_id",
    "actual_final_cost_inr",
    "overrun_percent",
    "overrun_risk"
]

feature_columns = [
    column for column in df.columns
    if column not in excluded_columns
]

X = df[feature_columns]

categorical_columns = X.select_dtypes(include=["object"]).columns.tolist()
numerical_columns = X.select_dtypes(exclude=["object"]).columns.tolist()

preprocessor = ColumnTransformer(
    transformers=[
        ("categorical", OneHotEncoder(handle_unknown="ignore"), categorical_columns),
        ("numerical", StandardScaler(), numerical_columns)
    ]
)

X_train, X_test, y_cost_train, y_cost_test = train_test_split(
    X,
    df["actual_final_cost_inr"],
    test_size=0.2,
    random_state=42
)

cost_pipeline = Pipeline([
    ("preprocessor", preprocessor),
    ("model", RandomForestRegressor(
        n_estimators=200,
        random_state=42,
        min_samples_leaf=2,
        n_jobs=-1
    ))
])

cost_pipeline.fit(X_train, y_cost_train)

cost_predictions = cost_pipeline.predict(X_test)

mae = mean_absolute_error(y_cost_test, cost_predictions)
rmse = np.sqrt(mean_squared_error(y_cost_test, cost_predictions))
r2 = r2_score(y_cost_test, cost_predictions)

print("\nCOST PREDICTION RESULTS")
print("MAE:", round(mae, 2))
print("RMSE:", round(rmse, 2))
print("R2 Score:", round(r2, 4))

X_train_risk, X_test_risk, y_risk_train, y_risk_test = train_test_split(
    X,
    df["overrun_risk"],
    test_size=0.2,
    random_state=42,
    stratify=df["overrun_risk"]
)

risk_pipeline = Pipeline([
    ("preprocessor", ColumnTransformer(
        transformers=[
            ("categorical", OneHotEncoder(handle_unknown="ignore"), categorical_columns),
            ("numerical", StandardScaler(), numerical_columns)
        ]
    )),
    ("model", RandomForestClassifier(
        n_estimators=200,
        random_state=42,
        class_weight="balanced",
        min_samples_leaf=2,
        n_jobs=-1
    ))
])

risk_pipeline.fit(X_train_risk, y_risk_train)

risk_predictions = risk_pipeline.predict(X_test_risk)

print("\nRISK CLASSIFICATION RESULTS")
print("Accuracy:", round(accuracy_score(y_risk_test, risk_predictions), 4))
print("\nClassification Report:")
print(classification_report(y_risk_test, risk_predictions, zero_division=0))
print("Confusion Matrix:")
print(confusion_matrix(
    y_risk_test,
    risk_predictions,
    labels=["Low", "Medium", "High"]
))

joblib.dump(cost_pipeline, MODEL_DIR / "cost_prediction_model.pkl")
joblib.dump(risk_pipeline, MODEL_DIR / "risk_classification_model.pkl")
joblib.dump(feature_columns, MODEL_DIR / "feature_columns.pkl")

print("\nModels saved successfully.")
print("Location:", MODEL_DIR)
