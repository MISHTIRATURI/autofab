
import { useEffect, useState } from "react"
import "./Prediction.css"

function Prediction() {
  const [projects, setProjects] = useState([])
  const [selectedId, setSelectedId] = useState("")
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    fetchProjects()
  }, [])

  async function fetchProjects() {
    try {
      const response = await fetch("/api/projects")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Could not load projects")
      }

      setProjects(data)

      if (data.length > 0) {
        setSelectedId(String(data[0].id))
      }
    } catch (err) {
      setError(err.message)
    }
  }

  async function runPrediction() {
    setError("")
    setResult(null)

    const project = projects.find(
      item => String(item.id) === selectedId
    )

    if (!project) {
      setError("Please select a project")
      return
    }

    let projectData = project.project_data

    if (typeof projectData === "string") {
      try {
        projectData = JSON.parse(projectData)
      } catch {
        setError("Project data is not valid JSON")
        return
      }
    }

    if (!projectData || typeof projectData !== "object") {
      setError("Project details are missing")
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(projectData)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error ||
          `Prediction failed. Missing fields: ${(data.missing_fields || []).join(", ")}`
        )
      }

      setResult(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(value || 0)
  }

  const riskClass = result?.predicted_risk
    ? result.predicted_risk.toLowerCase()
    : ""

  return (
    <div className="prediction-page">
      <div className="prediction-heading">
        <div>
          <h2>ML Cost Prediction</h2>
          <p>Predict project cost and identify possible cost overrun risks.</p>
        </div>
      </div>

      <div className="prediction-selector">
        <label>Select Saved Project</label>

        <select
          value={selectedId}
          onChange={event => {
            setSelectedId(event.target.value)
            setResult(null)
            setError("")
          }}
        >
          <option value="">Choose a project</option>

          {projects.map(project => (
            <option key={project.id} value={project.id}>
              {project.project_name} - {project.client_name}
            </option>
          ))}
        </select>

        {projects.length === 0 && (
          <p className="prediction-muted">
            No saved projects found. Create a project first.
          </p>
        )}

        <button
          onClick={runPrediction}
          disabled={loading || !selectedId}
        >
          {loading ? "Analysing Project..." : "Run ML Prediction"}
        </button>
      </div>

      {error && (
        <div className="prediction-error">
          {error}
        </div>
      )}

      {result && (
        <div className="prediction-results">
          <h3>Prediction Results</h3>

          <div className="prediction-cards">
            <div className="prediction-card">
              <span>Initial Estimate</span>
              <h2>{formatCurrency(result.initial_estimate_inr)}</h2>
            </div>

            <div className="prediction-card">
              <span>Predicted Final Cost</span>
              <h2>{formatCurrency(result.predicted_final_cost_inr)}</h2>
            </div>

            <div className="prediction-card">
              <span>Predicted Overrun</span>
              <h2>{formatCurrency(result.predicted_overrun_amount_inr)}</h2>
              <p>{result.predicted_overrun_percent}%</p>
            </div>

            <div className="prediction-card">
              <span>Risk Classification</span>
              <h2 className={`risk-label ${riskClass}`}>
                {result.predicted_risk}
              </h2>
            </div>
          </div>

          <div className="risk-probability-section">
            <h3>Risk Probability Analysis</h3>

            {Object.entries(result.risk_probabilities || {}).map(
              ([risk, probability]) => (
                <div className="probability-row" key={risk}>
                  <div className="probability-heading">
                    <span>{risk}</span>
                    <strong>{probability}%</strong>
                  </div>

                  <div className="probability-track">
                    <div
                      className={`probability-fill ${risk.toLowerCase()}`}
                      style={{ width: `${probability}%` }}
                    />
                  </div>
                </div>
              )
            )}
          </div>

          <p className="prediction-disclaimer">
            These are model-generated estimates, not guaranteed final costs.
            Predictions should be reviewed against actual project requirements.
          </p>
        </div>
      )}
    </div>
  )
}

export default Prediction
