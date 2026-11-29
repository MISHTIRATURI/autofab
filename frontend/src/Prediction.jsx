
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

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0)
}

function formatValue(value) {
  if (value === null || value === undefined || value === "") return "Not available"
  return value
}

async function readResponse(response) {
  const contentType = response.headers.get("content-type") || ""

  if (!contentType.includes("application/json")) {
    throw new Error("The server returned an invalid response. Please check the backend deployment.")
  }

  return response.json()
}

function RiskBadge({ risk }) {
  const level = String(risk || "Unknown").toLowerCase()

  return (
    <span className={`risk-badge ${level}`}>
      {risk || "Unknown"} Risk
    </span>
  )
}

function ResultCard({ title, result }) {
  if (!result) return null

  const overrun = Number(result.predicted_overrun_amount_inr) || 0
  const overrunPercent = Number(result.predicted_overrun_percent) || 0

  return (
    <div className="prediction-result-card">
      <div className="result-card-heading">
        <h3>{title}</h3>
        <RiskBadge risk={result.predicted_risk} />
      </div>

      <div className="result-main-cost">
        <span>Predicted Final Cost</span>
        <strong>{formatCurrency(result.predicted_final_cost_inr)}</strong>
      </div>

      <div className="result-detail-list">
        <div>
          <span>Initial Estimate</span>
          <strong>{formatCurrency(result.initial_estimate_inr)}</strong>
        </div>

        <div>
          <span>Predicted Overrun</span>
          <strong className={overrun > 0 ? "negative-value" : "positive-value"}>
            {formatCurrency(overrun)}
          </strong>
        </div>

        <div>
          <span>Overrun Percentage</span>
          <strong>{overrunPercent.toFixed(2)}%</strong>
        </div>
      </div>
    </div>
  )
}

function RiskProbabilities({ probabilities }) {
  if (!probabilities || typeof probabilities !== "object") return null

  const entries = Object.entries(probabilities)

  if (!entries.length) return null

  return (
    <section className="prediction-section">
      <div className="section-heading">
        <div>
          <span className="section-eyebrow">MODEL ANALYSIS</span>
          <h3>Risk Probability Distribution</h3>
          <p>Probability estimates returned by the trained risk classification model.</p>
        </div>
      </div>

      <div className="risk-probability-list">
        {entries.map(([risk, probability]) => {
          const value = Number(probability) * (Number(probability) <= 1 ? 100 : 1)
          const percentage = Math.max(0, Math.min(100, value))

          return (
            <div className="risk-probability-item" key={risk}>
              <div className="risk-probability-heading">
                <span>{risk} Risk</span>
                <strong>{percentage.toFixed(1)}%</strong>
              </div>

              <div className="risk-progress-track">
                <div
                  className={`risk-progress-fill ${risk.toLowerCase()}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Prediction() {
  const [projects, setProjects] = useState([])
  const [selectedId, setSelectedId] = useState("")
  const [inputs, setInputs] = useState({})
  const [originalResult, setOriginalResult] = useState(null)
  const [modifiedResult, setModifiedResult] = useState(null)
  const [recommendations, setRecommendations] = useState([])
  const [recommendationMessage, setRecommendationMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [optimisationLoading, setOptimisationLoading] = useState(false)
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    fetchProjects()
  }, [])

  async function fetchProjects() {
    setProjectsLoading(true)

    try {
      const response = await fetch("/api/projects")
      const data = await readResponse(response)

      if (!response.ok) {
        throw new Error(data.error || "Could not load projects")
      }

      setProjects(data)

      if (data.length > 0) {
        setSelectedId(String(data[0].id))
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setProjectsLoading(false)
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

    const result = await readResponse(response)

    if (!response.ok) {
      throw new Error(
        result.error ||
        `Prediction failed. Missing fields: ${(result.missing_fields || []).join(", ")}`
      )
    }

    return result
  }
async function saveProjectPrediction(result) {
  const response = await fetch(`/api/projects/${selectedId}/prediction`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      predicted_cost: result.predicted_final_cost_inr,
      overrun_percent: result.predicted_overrun_percent,
      predicted_risk: result.predicted_risk
    })
  })

  const saved = await readResponse(response)

  if (!response.ok) {
    throw new Error(saved.error || "Could not save prediction")
  }

  return saved
}
  async function fetchRecommendations(data) {
    const response = await fetch("/api/optimise", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data)
    })

    const result = await readResponse(response)

    if (!response.ok) {
      throw new Error(result.error || "Could not generate recommendations")
    }

    return result
  }

  async function runOriginalPrediction() {
  setError("")
  setOriginalResult(null)
  setModifiedResult(null)
  setRecommendations([])
  setRecommendationMessage("")
  setLoading(true)
  setOptimisationLoading(true)

  try {
    const data = getProjectData()
    const result = await predictCost(data)

    setInputs({ ...data })
    setOriginalResult(result)

    try {
      await saveProjectPrediction(result)
    } catch (saveError) {
      setError(`Prediction calculated, but could not be saved: ${saveError.message}`)
    }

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

    const missingValues = editableFields.filter(field => {
      const value = inputs[field.key]
      return value === "" || value === null || value === undefined || !Number.isFinite(
        field.type === "number" ? Number(value) : 1
      )
    })

    if (missingValues.length > 0) {
      setError(`Please enter valid values for: ${missingValues.map(field => field.label).join(", ")}`)
      return
    }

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
    window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })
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

  function resetInputs() {
    try {
      setInputs({ ...getProjectData() })
      setModifiedResult(null)
      setError("")
    } catch (err) {
      setError(err.message)
    }
  }

  function handleProjectChange(value) {
    setSelectedId(value)
    setInputs({})
    setOriginalResult(null)
    setModifiedResult(null)
    setRecommendations([])
    setRecommendationMessage("")
    setError("")
  }

  const selectedProject = projects.find(
    item => String(item.id) === selectedId
  )

  const difference = originalResult && modifiedResult
    ? Number(originalResult.predicted_final_cost_inr) -
      Number(modifiedResult.predicted_final_cost_inr)
    : null

  return (
    <div className="prediction-page">
      <div className="prediction-hero">
        <div>
          <span className="section-eyebrow">AUTOFAB INTELLIGENCE</span>
          <h2>ML Cost Prediction</h2>
          <p>
            Analyse project costs, identify overrun risk and explore
            alternative configurations using machine learning.
          </p>
        </div>

        <div className="prediction-hero-icon">✦</div>
      </div>

      <section className="prediction-selector prediction-section">
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">PROJECT ANALYSIS</span>
            <h3>Select a Project</h3>
            <p>Choose a saved project to start the ML prediction.</p>
          </div>
        </div>

        <div className="project-selection-row">
          <div className="project-select-wrapper">
            <label htmlFor="prediction-project">Saved Project</label>
            <select
              id="prediction-project"
              value={selectedId}
              onChange={event => handleProjectChange(event.target.value)}
              disabled={projectsLoading}
            >
              <option value="">
                {projectsLoading ? "Loading projects..." : "Choose a project"}
              </option>

              {projects.map(project => (
                <option key={project.id} value={project.id}>
                  {project.project_name} - {project.client_name}
                </option>
              ))}
            </select>
          </div>

          <button
            className="prediction-primary-button"
            onClick={runOriginalPrediction}
            disabled={loading || optimisationLoading || !selectedId}
          >
            {loading ? "Analysing..." : "Run ML Prediction"}
          </button>
        </div>

        {projects.length === 0 && !projectsLoading && (
          <p className="prediction-muted">
            No saved projects found. Create a project first.
          </p>
        )}

        {selectedProject && (
          <div className="selected-project-info">
            <span>Selected Project</span>
            <strong>{selectedProject.project_name}</strong>
            <span>Client: {selectedProject.client_name || "Not specified"}</span>
          </div>
        )}
      </section>

      {error && (
        <div className="prediction-error">
          <strong>Something went wrong</strong>
          <p>{error}</p>
        </div>
      )}

      {originalResult && (
        <>
          <div className="prediction-section-title">
            <div>
              <span className="section-eyebrow">PREDICTION OUTPUT</span>
              <h3>Project Cost Analysis</h3>
            </div>
            <span className="prediction-status">Analysis complete</span>
          </div>

          <div className="prediction-results-grid">
            <ResultCard
              title="Original Project Prediction"
              result={originalResult}
            />
          </div>

          <RiskProbabilities
            probabilities={originalResult.risk_probabilities}
          />

          <section className="prediction-section automatic-recommendations">
            <div className="section-heading">
              <div>
                <span className="section-eyebrow">WHAT-IF ANALYSIS</span>
                <h3>AI Cost Optimisation</h3>
                <p>
                  Alternative project configurations evaluated using
                  the trained ML models.
                </p>
              </div>
              <span className="section-count">
                {recommendations.length} scenarios
              </span>
            </div>

            {optimisationLoading ? (
              <p className="prediction-muted">Generating recommendations...</p>
            ) : recommendations.length > 0 ? (
              <div className="recommendation-list">
                {recommendations.map((item, index) => (
                  <div className="recommendation-card" key={`${item.field}-${index}`}>
                    <div className="recommendation-top">
                      <div className="recommendation-number">
                        {String(index + 1).padStart(2, "0")}
                      </div>

                      <div className="recommendation-title">
                        <h4>{item.factor}</h4>
                        <RiskBadge risk={item.predicted_risk} />
                      </div>
                    </div>

                    <p>{item.reason}</p>

                    <div className="recommendation-values">
                      <div>
                        <span>Current Value</span>
                        <strong>{formatValue(item.original_value)}</strong>
                      </div>

                      <div>
                        <span>Suggested Value</span>
                        <strong>{formatValue(item.suggested_value)}</strong>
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
                      className="prediction-secondary-button"
                      onClick={() => applyRecommendation(item)}
                    >
                      Apply to What-If Analysis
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
              Recommendations are indicative model scenarios, not guaranteed
              savings. Confirm technical feasibility before changing project specifications.
            </p>
          </section>

          <section className="prediction-section optimisation-editor">
            <div className="section-heading">
              <div>
                <span className="section-eyebrow">MANUAL SCENARIO BUILDER</span>
                <h3>What-If Cost Optimisation</h3>
                <p>
                  Modify project inputs and compare the new prediction
                  with the original result.
                </p>
              </div>
              <button
                className="prediction-reset-button"
                onClick={resetInputs}
              >
                Reset Values
              </button>
            </div>

            <div className="optimisation-fields">
              {editableFields.map(field => (
                <div className="optimisation-field" key={field.key}>
                  <label htmlFor={field.key}>{field.label}</label>

                  {field.type === "select" ? (
                    <select
                      id={field.key}
                      value={inputs[field.key] ?? ""}
                      onChange={event =>
                        updateInput(field.key, event.target.value, "select")
                      }
                    >
                      <option value="" disabled>Select an option</option>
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
              className="prediction-primary-button"
              onClick={runModifiedPrediction}
              disabled={loading}
            >
              {loading ? "Calculating..." : "Predict Modified Cost"}
            </button>

            <p className="prediction-disclaimer">
              Changes made here do not update your saved project.
            </p>
          </section>
        </>
      )}

      {modifiedResult && originalResult && (
        <section className="prediction-section optimisation-comparison">
          <div className="section-heading">
            <div>
              <span className="section-eyebrow">SCENARIO COMPARISON</span>
              <h3>Original vs Modified Prediction</h3>
              <p>Compare the model outputs for both configurations.</p>
            </div>
          </div>

          <div className="prediction-results-grid comparison-grid">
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
            <span className="section-eyebrow">PREDICTED COST DIFFERENCE</span>

            <strong className={
              difference > 0
                ? "cost-reduced"
                : difference < 0
                  ? "cost-increased"
                  : ""
            }>
              {difference > 0
                ? `Potential reduction: ${formatCurrency(difference)}`
                : difference < 0
                  ? `Potential increase: ${formatCurrency(Math.abs(difference))}`
                  : "No predicted cost difference"}
            </strong>

            <p>
              {difference > 0
                ? "The modified configuration has a lower predicted final cost."
                : difference < 0
                  ? "The modified configuration has a higher predicted final cost."
                  : "Both configurations have the same predicted final cost."}
            </p>

            <div className="risk-comparison">
              <div>
                <span>Original Risk</span>
                <RiskBadge risk={originalResult.predicted_risk} />
              </div>
              <div>
                <span>Modified Risk</span>
                <RiskBadge risk={modifiedResult.predicted_risk} />
              </div>
            </div>
          </div>

          <RiskProbabilities
            probabilities={modifiedResult.risk_probabilities}
          />
        </section>
      )}

      {!originalResult && !error && !projectsLoading && projects.length > 0 && (
        <div className="prediction-empty-state">
          <div className="empty-state-icon">↗</div>
          <h3>Ready to analyse your project?</h3>
          <p>
            Select a saved project and run the ML prediction to view
            estimated costs, risk classification and optimisation scenarios.
          </p>
        </div>
      )}

      <p className="prediction-disclaimer page-disclaimer">
        Machine learning predictions are estimates based on the trained
        dataset. They are not guaranteed actual project costs or savings.
        Verify recommendations against real project requirements.
      </p>
    </div>
  )
}

export default Prediction
