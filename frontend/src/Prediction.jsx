
import { useEffect, useState } from "react"
import "./Prediction.css"

const editableFields = [
  { key: "material_quality", label: "Material Quality", type: "select", options: ["Standard", "Premium", "Luxury"] },
  { key: "booth_width_m", label: "Booth Width (m)", type: "number", min: 1, step: 0.5 },
  { key: "booth_depth_m", label: "Booth Depth (m)", type: "number", min: 1, step: 0.5 },
  { key: "booth_height_m", label: "Booth Height (m)", type: "number", min: 1, step: 0.5 },
  { key: "led_screen_area_sqm", label: "LED Screen Area (sqm)", type: "number", min: 0 },
  { key: "lighting_points", label: "Lighting Points", type: "number", min: 0, step: 1 },
  { key: "branding_area_sqm", label: "Branding Area (sqm)", type: "number", min: 0 },
  { key: "planned_workers", label: "Planned Workers", type: "number", min: 1, step: 1 },
  { key: "planned_labour_hours", label: "Planned Labour Hours", type: "number", min: 1 },
  { key: "transport_distance_km", label: "Transport Distance (km)", type: "number", min: 0 },
  { key: "transport_trips", label: "Transport Trips", type: "number", min: 1, step: 1 },
  { key: "planned_installation_days", label: "Installation Days", type: "number", min: 1, step: 1 },
  { key: "design_revisions_at_quote", label: "Design Revisions", type: "number", min: 0, step: 1 },
  { key: "estimated_material_cost_inr", label: "Material Cost (₹)", type: "number", min: 0 },
  { key: "estimated_labour_cost_inr", label: "Labour Cost (₹)", type: "number", min: 0 },
  { key: "estimated_branding_cost_inr", label: "Branding Cost (₹)", type: "number", min: 0 },
  { key: "estimated_led_electrical_cost_inr", label: "LED and Electrical Cost (₹)", type: "number", min: 0 },
  { key: "estimated_transport_cost_inr", label: "Transport Cost (₹)", type: "number", min: 0 },
  { key: "estimated_installation_cost_inr", label: "Installation Cost (₹)", type: "number", min: 0 },
  { key: "estimated_other_cost_inr", label: "Other Cost (₹)", type: "number", min: 0 }
]

function Prediction() {
  const [projects, setProjects] = useState([])
  const [selectedId, setSelectedId] = useState("")
  const [inputs, setInputs] = useState({})
  const [originalResult, setOriginalResult] = useState(null)
  const [modifiedResult, setModifiedResult] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [optimisationLoading, setOptimisationLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [recommendationMessage, setRecommendationMessage] = useState("")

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

  function getProjectData() {
    const project = projects.find(
      item => String(item.id) === selectedId
    )

    if (!project) {
      throw new Error("Please select a project")
    }

    let data = project.project_data

    if (typeof data === "string") {
      data = JSON.parse(data)
    }

    if (!data || typeof data !== "object") {
      throw new Error("Project details are missing")
    }

    return data
  }

  async function predictCost(data) {
    const response = await fetch("/api/predict", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(
        result.error ||
        `Prediction failed. Missing fields: ${(result.missing_fields || []).join(", ")}`
      )
    }

    return result
  }

  async function fetchRecommendations(data) {
    const response = await fetch("/api/optimise", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    })

    const result = await response.json()

    if (!response.ok) {
      throw new Error(result.error || "Could not generate recommendations")
    }

    return result
  }

  async function runOriginalPrediction() {
    setError("")
    setRecommendationMessage("")
    setOriginalResult(null)
    setModifiedResult(null)
    setRecommendations([])
    setLoading(true)
    setOptimisationLoading(true)

    try {
      const data = getProjectData()
      const result = await predictCost(data)

      setInputs({ ...data })
      setOriginalResult(result)

      try {
        const optimisation = await fetchRecommendations(data)
        setRecommendations(optimisation.recommendations || [])
        setRecommendationMessage(optimisation.message || "")
      } catch (err) {
        setRecommendationMessage(err.message)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
      setOptimisationLoading(false)
    }
  }

  async function runModifiedPrediction() {
    setError("")
    setModifiedResult(null)
    setLoading(true)

    try {
      const result = await predictCost(inputs)
      setModifiedResult(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function applyRecommendation(recommendation) {
    setInputs({ ...recommendation.suggested_inputs })
    setModifiedResult(null)
    setError("")
  }

  function updateInput(key, value, type) {
    setInputs(previous => ({
      ...previous,
      [key]: type === "number"
        ? value === "" ? "" : Number(value)
        : value
    }))

    setModifiedResult(null)
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(value || 0)
  }

  function ResultCard({ title, result }) {
    if (!result) return null

    return (
      <div className="optimisation-result-card">
        <h3>{title}</h3>

        <div className="optimisation-result-item">
          <span>Initial Estimate</span>
          <strong>{formatCurrency(result.initial_estimate_inr)}</strong>
        </div>

        <div className="optimisation-result-item">
          <span>Predicted Final Cost</span>
          <strong>{formatCurrency(result.predicted_final_cost_inr)}</strong>
        </div>

        <div className="optimisation-result-item">
          <span>Predicted Overrun</span>
          <strong>{formatCurrency(result.predicted_overrun_amount_inr)}</strong>
        </div>

        <div className="optimisation-result-item">
          <span>Overrun Percentage</span>
          <strong>{result.predicted_overrun_percent}%</strong>
        </div>

        <div className="optimisation-result-item">
          <span>Risk Level</span>
          <strong className={`risk-label ${result.predicted_risk?.toLowerCase()}`}>
            {result.predicted_risk}
          </strong>
        </div>
      </div>
    )
  }

  const difference = originalResult && modifiedResult
    ? Number(originalResult.predicted_final_cost_inr) -
      Number(modifiedResult.predicted_final_cost_inr)
    : null

  const selectedProject = projects.find(
    item => String(item.id) === selectedId
  )

  return (
    <div className="prediction-page">
      <div className="prediction-heading">
        <div>
          <h2>ML Cost Prediction</h2>
          <p>Predict project costs and optimise expenses using What-If analysis.</p>
        </div>
      </div>

      <div className="prediction-selector">
        <label>Select Saved Project</label>

        <select
          value={selectedId}
          onChange={event => {
            setSelectedId(event.target.value)
            setInputs({})
            setOriginalResult(null)
            setModifiedResult(null)
            setRecommendations([])
            setRecommendationMessage("")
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
          onClick={runOriginalPrediction}
          disabled={loading || optimisationLoading || !selectedId}
        >
          {loading ? "Analysing..." : "Run Original Prediction"}
        </button>
      </div>

      {error && (
        <div className="prediction-error">
          {error}
        </div>
      )}

      {originalResult && (
        <>
          <div className="optimisation-results">
            <ResultCard
              title="Original Project Prediction"
              result={originalResult}
            />
          </div>

          <div className="automatic-recommendations">
            <div className="optimisation-heading">
              <h3>AI Cost Optimisation Recommendations</h3>
              <p>
                Alternative project configurations evaluated using rule-based
                changes and ML predictions.
              </p>
            </div>

            {optimisationLoading ? (
              <p className="prediction-muted">
                Generating recommendations...
              </p>
            ) : recommendations.length > 0 ? (
              <div className="recommendation-list">
                {recommendations.map((item, index) => (
                  <div className="recommendation-card" key={item.field}>
                    <div className="recommendation-top">
                      <h4>{index + 1}. {item.factor}</h4>
                      <span className={`risk-label ${item.predicted_risk?.toLowerCase()}`}>
                        {item.predicted_risk} Risk
                      </span>
                    </div>

                    <p>{item.reason}</p>

                    <div className="recommendation-values">
                      <div>
                        <span>Current Value</span>
                        <strong>{item.original_value}</strong>
                      </div>

                      <div>
                        <span>Suggested Value</span>
                        <strong>{item.suggested_value}</strong>
                      </div>

                      <div>
                        <span>Predicted Final Cost</span>
                        <strong>{formatCurrency(item.predicted_final_cost_inr)}</strong>
                      </div>
                    </div>

                    <div className={`recommendation-savings ${
                      item.predicted_savings_inr > 0
                        ? "cost-reduced"
                        : item.predicted_savings_inr < 0
                          ? "cost-increased"
                          : ""
                    }`}>
                      {item.predicted_savings_inr > 0
                        ? `Predicted savings: ${formatCurrency(item.predicted_savings_inr)}`
                        : item.predicted_savings_inr < 0
                          ? `Predicted increase: ${formatCurrency(Math.abs(item.predicted_savings_inr))}`
                          : "No predicted cost change"}
                    </div>

                    <button
                      className="optimisation-button"
                      onClick={() => applyRecommendation(item)}
                    >
                      Apply Recommendation
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="prediction-muted">
                {recommendationMessage || "No recommendations available for this project."}
              </p>
            )}

            <p className="prediction-disclaimer">
              These are indicative model scenarios, not guaranteed cost savings.
              Confirm technical feasibility before changing project specifications.
            </p>
          </div>

          <div className="optimisation-editor">
            <div className="optimisation-heading">
              <h3>What-If Cost Optimisation</h3>
              <p>
                Change project factors manually or apply an automatic
                recommendation above. These changes will not update your saved project.
              </p>
            </div>

            <div className="optimisation-fields">
              {editableFields.map(field => (
                <div className="optimisation-field" key={field.key}>
                  <label htmlFor={field.key}>
                    {field.label}
                  </label>

                  {field.type === "select" ? (
                    <select
                      id={field.key}
                      value={inputs[field.key] ?? ""}
                      onChange={event =>
                        updateInput(field.key, event.target.value, "select")
                      }
                    >
                      {field.options.map(option => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={field.key}
                      type="number"
                      min={field.min}
                      step={field.step || "any"}
                      value={inputs[field.key] ?? ""}
                      onChange={event =>
                        updateInput(field.key, event.target.value, "number")
                      }
                    />
                  )}
                </div>
              ))}
            </div>

            <button
              className="optimisation-button"
              onClick={runModifiedPrediction}
              disabled={loading}
            >
              {loading ? "Calculating..." : "Predict With Modified Values"}
            </button>
          </div>
        </>
      )}

      {modifiedResult && (
        <div className="optimisation-comparison">
          <h3>Original vs Modified Prediction</h3>

          <div className="optimisation-results">
            <ResultCard
              title="Original Prediction"
              result={originalResult}
            />

            <ResultCard
              title="Modified Prediction"
              result={modifiedResult}
            />
          </div>

          <div className="optimisation-summary">
            <h3>Cost Difference</h3>

            <strong className={difference >= 0 ? "cost-reduced" : "cost-increased"}>
              {difference >= 0 ? "Predicted savings: " : "Predicted increase: "}
              {formatCurrency(Math.abs(difference))}
            </strong>

            <p>
              {difference > 0
                ? "The modified configuration has a lower predicted final cost."
                : difference < 0
                  ? "The modified configuration has a higher predicted final cost."
                  : "The modified configuration has the same predicted final cost."}
            </p>

            <p>
              Risk changed from <strong>{originalResult.predicted_risk}</strong> to{" "}
              <strong>{modifiedResult.predicted_risk}</strong>.
            </p>
          </div>
        </div>
      )}

      {selectedProject && !originalResult && (
        <p className="prediction-muted">
          Run the original prediction to start changing project factors.
        </p>
      )}

      <p className="prediction-disclaimer">
        Predictions are estimates, not guaranteed savings. Modified values
        should be checked for technical and operational feasibility before
        changing the actual project.
      </p>
    </div>
  )
}

export default Prediction
