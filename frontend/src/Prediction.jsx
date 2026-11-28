
import { useEffect, useState } from "react"
import "./Prediction.css"

function Prediction() {
  const [projects, setProjects] = useState([])
  const [selectedId, setSelectedId] = useState("")
  const [result, setResult] = useState(null)
  const [predictionInputs, setPredictionInputs] = useState(null)
  const [completedActions, setCompletedActions] = useState({})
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
    setPredictionInputs(null)
    setCompletedActions({})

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
      setPredictionInputs(projectData)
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

  function getRecommendations(inputs, prediction) {
    const suggestions = []
    const estimate = Number(inputs.initial_estimate_inr) || 0

    const costFactors = [
      {
        key: "estimated_material_cost_inr",
        title: "Control material costs",
        reason: "Material expenses are a significant part of the estimated budget.",
        action: "Compare 2–3 supplier quotations, negotiate bulk rates and check material wastage before ordering."
      },
      {
        key: "estimated_labour_cost_inr",
        title: "Optimise labour expenses",
        reason: "Labour costs need careful monitoring.",
        action: "Prepare worker schedules, assign clear responsibilities and minimise unnecessary overtime."
      },
      {
        key: "estimated_branding_cost_inr",
        title: "Review branding expenses",
        reason: "Branding costs can increase with additional design and production requirements.",
        action: "Finalise branding artwork early, standardise print sizes and avoid last-minute changes."
      },
      {
        key: "estimated_led_electrical_cost_inr",
        title: "Optimise LED and electrical costs",
        reason: "LED and electrical requirements can increase project expenses.",
        action: "Review screen dimensions, lighting requirements and power consumption before confirming equipment."
      },
      {
        key: "estimated_transport_cost_inr",
        title: "Reduce transportation expenses",
        reason: "Transportation is an important cost component.",
        action: "Combine deliveries, plan routes in advance and confirm vehicle requirements before dispatch."
      },
      {
        key: "estimated_installation_cost_inr",
        title: "Plan installation efficiently",
        reason: "Installation expenses should be controlled before the event begins.",
        action: "Prepare an installation schedule, confirm equipment availability and avoid repeated setup work."
      },
      {
        key: "estimated_other_cost_inr",
        title: "Review miscellaneous expenses",
        reason: "Other expenses can contain unexpected or overlooked costs.",
        action: "Review miscellaneous purchases, vendor charges and additional event requirements."
      }
    ]

    costFactors.forEach(factor => {
      const amount = Number(inputs[factor.key]) || 0

      if (estimate > 0 && amount / estimate >= 0.2) {
        suggestions.push({
          ...factor,
          priority: "High"
        })
      }
    })

    if (Number(inputs.design_revisions_at_quote) >= 3) {
      suggestions.push({
        title: "Minimise design revisions",
        reason: "Multiple design revisions can increase fabrication time and expenses.",
        action: "Get client approval on the final design, dimensions and branding before starting fabrication.",
        priority: "High"
      })
    }

    if (Number(inputs.transport_distance_km) >= 100 ||
        Number(inputs.transport_trips) >= 4) {
      suggestions.push({
        title: "Improve transportation planning",
        reason: "Long-distance transport or multiple trips can increase logistics costs.",
        action: "Consolidate deliveries, coordinate supplier dispatches and plan the most efficient route.",
        priority: "Medium"
      })
    }

    if (
      Number(inputs.planned_workers) > 0 &&
      Number(inputs.planned_labour_hours) >
      Number(inputs.planned_workers) *
      8 *
      Math.max(1, Number(inputs.event_duration_days) || 1)
    ) {
      suggestions.push({
        title: "Review workforce allocation",
        reason: "Planned labour hours may require extended shifts or overtime.",
        action: "Distribute tasks across workers, prepare realistic shifts and monitor overtime requirements.",
        priority: "Medium"
      })
    }

    if (
      Number(inputs.planned_installation_days) <= 1 &&
      Number(inputs.booth_area_sqm) >= 50
    ) {
      suggestions.push({
        title: "Review installation timeline",
        reason: "A large display area with limited installation time can create execution pressure.",
        action: "Prepare a detailed installation schedule, arrange backup workers and confirm materials before setup.",
        priority: "High"
      })
    }

    if (prediction.predicted_risk === "High") {
      suggestions.unshift({
        title: "Conduct an immediate budget review",
        reason: "The model has classified this project as high risk.",
        action: "Review all cost components, obtain updated vendor quotations and get management approval before committing expenses.",
        priority: "Critical"
      })
    } else if (prediction.predicted_risk === "Medium") {
      suggestions.unshift({
        title: "Create a cost control plan",
        reason: "The model has identified a moderate possibility of cost overrun.",
        action: "Monitor major expenses regularly and maintain a contingency reserve based on business policy.",
        priority: "High"
      })
    }

    if (suggestions.length === 0) {
      suggestions.push({
        title: "Maintain regular cost monitoring",
        reason: "No major cost driver was identified by the current recommendation rules.",
        action: "Track supplier invoices, labour expenses and project changes against the initial estimate throughout execution.",
        priority: "Medium"
      })
    }

    return suggestions
  }

  const riskClass = result?.predicted_risk
    ? result.predicted_risk.toLowerCase()
    : ""

  const recommendations =
    result && predictionInputs
      ? getRecommendations(predictionInputs, result)
      : []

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
            setPredictionInputs(null)
            setCompletedActions({})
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

          <div className="recommendations-section">
            <div className="recommendations-heading">
              <div>
                <h3>Cost Overrun Prevention & Recommendations</h3>
                <p>
                  Suggested actions based on this project's cost inputs and predicted risk.
                </p>
              </div>
            </div>

            <div className="recommendation-progress">
              <span>
                Actions completed: {
                  Object.values(completedActions).filter(Boolean).length
                } / {recommendations.length}
              </span>

              <div className="recommendation-progress-track">
                <div
                  className="recommendation-progress-fill"
                  style={{
                    width: `${
                      recommendations.length
                        ? Object.values(completedActions).filter(Boolean).length /
                          recommendations.length * 100
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>

            <div className="recommendation-list">
              {recommendations.map((item, index) => (
                <div
                  className={`recommendation-card ${
                    completedActions[index] ? "completed" : ""
                  }`}
                  key={`${item.title}-${index}`}
                >
                  <div className="recommendation-top">
                    <label className="recommendation-checkbox">
                      <input
                        type="checkbox"
                        checked={!!completedActions[index]}
                        onChange={event =>
                          setCompletedActions(previous => ({
                            ...previous,
                            [index]: event.target.checked
                          }))
                        }
                      />
                      <span>{item.title}</span>
                    </label>

                    <span
                      className={`recommendation-priority ${item.priority.toLowerCase()}`}
                    >
                      {item.priority}
                    </span>
                  </div>

                  <p>{item.reason}</p>

                  <div className="recommendation-action">
                    <strong>What to do:</strong>
                    <span>{item.action}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="prediction-disclaimer">
            These are model-generated estimates, not guaranteed final costs.
            Recommendations are rule-based suggestions using project inputs
            and predicted risk. Review them against actual project requirements
            before taking action.
          </p>
        </div>
      )}
    </div>
  )
}

export default Prediction
