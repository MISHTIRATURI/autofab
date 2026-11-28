
import { useEffect, useState } from "react"
import "./CostBreakdown.css"

const costFields = [
  {
    key: "estimated_material_cost_inr",
    label: "Material Cost",
    color: "material"
  },
  {
    key: "estimated_labour_cost_inr",
    label: "Labour Cost",
    color: "labour"
  },
  {
    key: "estimated_branding_cost_inr",
    label: "Branding Cost",
    color: "branding"
  },
  {
    key: "estimated_led_electrical_cost_inr",
    label: "LED & Electrical",
    color: "led"
  },
  {
    key: "estimated_transport_cost_inr",
    label: "Transport Cost",
    color: "transport"
  },
  {
    key: "estimated_installation_cost_inr",
    label: "Installation Cost",
    color: "installation"
  },
  {
    key: "estimated_other_cost_inr",
    label: "Other Expenses",
    color: "other"
  }
]

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0)
}

function CostBreakdown() {
  const [projects, setProjects] = useState([])
  const [selectedId, setSelectedId] = useState("")
  const [project, setProject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    loadProjects()
  }, [])

  async function loadProjects() {
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/projects")
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to load projects")
      }

      setProjects(data)

      if (data.length > 0) {
        setSelectedId(String(data[0].id))
        setProject(data[0])
      } else {
        setProject(null)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function selectProject(id) {
    setSelectedId(id)
    setError("")
    setProject(null)

    if (!id) return

    try {
      const response = await fetch(`/api/projects/${id}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to load project details")
      }

      setProject(data)
    } catch (err) {
      setError(err.message)
    }
  }

  let projectData = project?.project_data || {}

  if (typeof projectData === "string") {
    try {
      projectData = JSON.parse(projectData)
    } catch {
      projectData = {}
    }
  }

  const breakdown = costFields.map(item => ({
    ...item,
    amount: Number(projectData[item.key]) || 0
  }))

  const totalCost = breakdown.reduce(
    (total, item) => total + item.amount,
    0
  )

  const initialEstimate = Number(project?.initial_estimate) || 0
  const difference = totalCost - initialEstimate
  const differencePercent = initialEstimate > 0
    ? (difference / initialEstimate) * 100
    : 0

  return (
    <div className="cost-page">
      <div className="cost-page-heading">
        <div>
          <p className="cost-eyebrow">FINANCIAL ANALYSIS</p>
          <h1>Cost Breakdown</h1>
          <p>Review and analyse the estimated expenses of your projects.</p>
        </div>

        <button className="cost-refresh" onClick={loadProjects}>
          ↻ Refresh
        </button>
      </div>

      <section className="cost-project-selector">
        <label htmlFor="cost-project">Select Project</label>

        <select
          id="cost-project"
          value={selectedId}
          onChange={event => selectProject(event.target.value)}
          disabled={loading || projects.length === 0}
        >
          <option value="">Choose a project</option>

          {projects.map(item => (
            <option key={item.id} value={item.id}>
              {item.project_name} - {item.client_name}
            </option>
          ))}
        </select>
      </section>

      {loading && (
        <div className="cost-message">Loading project information...</div>
      )}

      {error && (
        <div className="cost-error">{error}</div>
      )}

      {!loading && projects.length === 0 && (
        <div className="cost-empty">
          <h3>No projects available</h3>
          <p>Create a project first to view its cost breakdown.</p>
        </div>
      )}

      {!loading && project && (
        <>
          <section className="cost-project-info">
            <div>
              <span>Project Name</span>
              <strong>{project.project_name}</strong>
            </div>

            <div>
              <span>Client</span>
              <strong>{project.client_name}</strong>
            </div>

            <div>
              <span>Event Type</span>
              <strong>{project.event_type || "Not specified"}</strong>
            </div>

            <div>
              <span>Project Status</span>
              <strong>{project.status || "Draft"}</strong>
            </div>
          </section>

          <section className="cost-summary-grid">
            <div className="cost-summary-card">
              <span>Initial Estimate</span>
              <h2>{formatCurrency(initialEstimate)}</h2>
            </div>

            <div className="cost-summary-card">
              <span>Component Cost Total</span>
              <h2>{formatCurrency(totalCost)}</h2>
            </div>

            <div className="cost-summary-card">
              <span>Difference</span>
              <h2 className={difference > 0 ? "cost-negative" : "cost-positive"}>
                {difference > 0 ? "+" : ""}
                {formatCurrency(difference)}
              </h2>
              <p>
                {difference > 0
                  ? "Components exceed initial estimate"
                  : difference < 0
                    ? "Components are below initial estimate"
                    : "Components match initial estimate"}
              </p>
            </div>

            <div className="cost-summary-card">
              <span>Difference Percentage</span>
              <h2 className={difference > 0 ? "cost-negative" : "cost-positive"}>
                {differencePercent.toFixed(2)}%
              </h2>
            </div>
          </section>

          <section className="cost-breakdown-panel">
            <div className="cost-section-heading">
              <div>
                <h3>Expense Distribution</h3>
                <p>Share of each expense in the total component cost</p>
              </div>
              <strong>{formatCurrency(totalCost)}</strong>
            </div>

            {breakdown.map(item => {
              const percentage = totalCost > 0
                ? (item.amount / totalCost) * 100
                : 0

              return (
                <div className="cost-item" key={item.key}>
                  <div className="cost-item-heading">
                    <span>{item.label}</span>
                    <div>
                      <strong>{formatCurrency(item.amount)}</strong>
                      <span>{percentage.toFixed(1)}%</span>
                    </div>
                  </div>

                  <div className="cost-progress-track">
                    <div
                      className={`cost-progress-fill ${item.color}`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </section>

          <section className="cost-table-panel">
            <h3>Detailed Cost Statement</h3>

            <div className="cost-table-wrapper">
              <table className="cost-table">
                <thead>
                  <tr>
                    <th>Expense Category</th>
                    <th>Estimated Amount</th>
                    <th>Percentage</th>
                  </tr>
                </thead>

                <tbody>
                  {breakdown.map(item => {
                    const percentage = totalCost > 0
                      ? (item.amount / totalCost) * 100
                      : 0

                    return (
                      <tr key={item.key}>
                        <td>{item.label}</td>
                        <td>{formatCurrency(item.amount)}</td>
                        <td>{percentage.toFixed(2)}%</td>
                      </tr>
                    )
                  })}

                  <tr className="cost-total-row">
                    <td>Total Component Cost</td>
                    <td>{formatCurrency(totalCost)}</td>
                    <td>100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {difference > 0 && (
            <div className="cost-warning">
              <strong>Estimate discrepancy detected</strong>
              <p>
                Your listed cost components exceed the initial estimate by{" "}
                {formatCurrency(difference)}. Review the project inputs before
                generating a quotation.
              </p>
            </div>
          )}

          {difference < 0 && (
            <div className="cost-information">
              <strong>Unallocated estimate amount</strong>
              <p>
                There is an unallocated difference of{" "}
                {formatCurrency(Math.abs(difference))} between the initial
                estimate and the listed cost components.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default CostBreakdown
