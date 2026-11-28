
import { useEffect, useState } from "react"
import "./Reports.css"

function currency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0)
}

function Reports() {
  const [projects, setProjects] = useState([])
  const [quotations, setQuotations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filter, setFilter] = useState("All")

  useEffect(() => {
    loadReports()
  }, [])

  async function loadReports() {
    setLoading(true)
    setError("")

    try {
      const [projectResponse, quotationResponse] = await Promise.all([
        fetch("/api/projects"),
        fetch("/api/quotations")
      ])

      const projectData = await projectResponse.json()
      const quotationData = await quotationResponse.json()

      if (!projectResponse.ok) {
        throw new Error(projectData.error || "Unable to load projects")
      }

      if (!quotationResponse.ok) {
        throw new Error(quotationData.error || "Unable to load quotations")
      }

      setProjects(projectData)
      setQuotations(quotationData)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const totalEstimate = projects.reduce(
    (sum, project) => sum + (Number(project.initial_estimate) || 0),
    0
  )

  const totalPredictedCost = projects.reduce(
    (sum, project) => sum + (Number(project.predicted_cost) || 0),
    0
  )

  const quotationValue = quotations.reduce(
    (sum, quotation) => sum + (Number(quotation.total_amount) || 0),
    0
  )

  const highRisk = projects.filter(
    project => project.predicted_risk === "High"
  ).length

  const mediumRisk = projects.filter(
    project => project.predicted_risk === "Medium"
  ).length

  const lowRisk = projects.filter(
    project => project.predicted_risk === "Low"
  ).length

  const riskTotal = highRisk + mediumRisk + lowRisk

  const filteredProjects = filter === "All"
    ? projects
    : projects.filter(project => project.status === filter)

  function downloadCSV() {
    const headers = [
      "Project Name",
      "Client",
      "Event Type",
      "Initial Estimate",
      "Predicted Cost",
      "Overrun Percent",
      "Predicted Risk",
      "Status"
    ]

    const rows = projects.map(project => [
      project.project_name,
      project.client_name,
      project.event_type,
      project.initial_estimate,
      project.predicted_cost,
      project.overrun_percent,
      project.predicted_risk,
      project.status
    ])

    const csv = [headers, ...rows]
      .map(row =>
        row.map(value =>
          `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
      )
      .join("\n")

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "autofab-project-report.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  function printReport() {
    window.print()
  }

  return (
    <div className="reports-page">
      <div className="reports-heading no-print">
        <div>
          <p className="reports-eyebrow">BUSINESS OVERVIEW</p>
          <h1>Reports & Analytics</h1>
          <p>Track project costs, quotations and predicted project risks.</p>
        </div>

        <div className="reports-actions">
          <button onClick={loadReports} className="reports-secondary-button">
            ↻ Refresh
          </button>
          <button onClick={downloadCSV} className="reports-secondary-button">
            Download CSV
          </button>
          <button onClick={printReport} className="reports-primary-button">
            Print Report
          </button>
        </div>
      </div>

      {error && <div className="reports-error no-print">{error}</div>}

      {loading ? (
        <div className="reports-empty">Loading reports...</div>
      ) : (
        <>
          <section className="reports-summary-grid">
            <div className="reports-summary-card">
              <span>Total Projects</span>
              <strong>{projects.length}</strong>
              <small>Projects saved in AutoFab</small>
            </div>

            <div className="reports-summary-card">
              <span>Total Initial Estimates</span>
              <strong>{currency(totalEstimate)}</strong>
              <small>Combined project estimates</small>
            </div>

            <div className="reports-summary-card">
              <span>Total Predicted Cost</span>
              <strong>{currency(totalPredictedCost)}</strong>
              <small>Sum of available ML predictions</small>
            </div>

            <div className="reports-summary-card">
              <span>Quotation Value</span>
              <strong>{currency(quotationValue)}</strong>
              <small>{quotations.length} saved quotations</small>
            </div>
          </section>

          <section className="reports-main-grid">
            <div className="reports-panel">
              <div className="reports-panel-heading">
                <div>
                  <h2>Predicted Risk Distribution</h2>
                  <p>Based on the risk labels saved with projects</p>
                </div>
                <span>{riskTotal} classified</span>
              </div>

              {riskTotal === 0 ? (
                <div className="reports-empty">
                  No saved risk predictions are available yet.
                </div>
              ) : (
                <div className="reports-risk-content">
                  {[
                    { name: "Low Risk", count: lowRisk, color: "low" },
                    { name: "Medium Risk", count: mediumRisk, color: "medium" },
                    { name: "High Risk", count: highRisk, color: "high" }
                  ].map(item => (
                    <div className="reports-risk-row" key={item.name}>
                      <div className="reports-risk-label">
                        <span>{item.name}</span>
                        <strong>{item.count}</strong>
                      </div>
                      <div className="reports-bar-track">
                        <div
                          className={`reports-bar-fill ${item.color}`}
                          style={{
                            width: `${(item.count / riskTotal) * 100}%`
                          }}
                        />
                      </div>
                      <small>
                        {((item.count / riskTotal) * 100).toFixed(1)}%
                      </small>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="reports-panel">
              <div className="reports-panel-heading">
                <div>
                  <h2>Quotation Overview</h2>
                  <p>Saved quotation status summary</p>
                </div>
              </div>

              <div className="reports-quotation-stats">
                {["Draft", "Sent", "Accepted", "Rejected"].map(status => {
                  const count = quotations.filter(
                    quotation => quotation.status === status
                  ).length

                  return (
                    <div key={status}>
                      <span>{status}</span>
                      <strong>{count}</strong>
                    </div>
                  )
                })}
              </div>

              <div className="reports-quotation-total">
                <span>Total quotation value</span>
                <strong>{currency(quotationValue)}</strong>
              </div>
            </div>
          </section>

          <section className="reports-panel reports-project-panel">
            <div className="reports-table-heading">
              <div>
                <h2>Project Performance</h2>
                <p>Review project estimates and ML prediction results.</p>
              </div>

              <select
                className="reports-filter no-print"
                value={filter}
                onChange={event => setFilter(event.target.value)}
              >
                <option value="All">All Projects</option>
                <option value="Draft">Draft</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {filteredProjects.length === 0 ? (
              <div className="reports-empty">No projects found for this filter.</div>
            ) : (
              <div className="reports-table-wrapper">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Client</th>
                      <th>Event Type</th>
                      <th>Initial Estimate</th>
                      <th>Predicted Cost</th>
                      <th>Overrun</th>
                      <th>Risk</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProjects.map(project => (
                      <tr key={project.id}>
                        <td>{project.project_name}</td>
                        <td>{project.client_name}</td>
                        <td>{project.event_type || "-"}</td>
                        <td>{currency(project.initial_estimate)}</td>
                        <td>
                          {project.predicted_cost
                            ? currency(project.predicted_cost)
                            : "Not predicted"}
                        </td>
                        <td>
                          {project.overrun_percent !== null &&
                          project.overrun_percent !== undefined
                            ? `${project.overrun_percent}%`
                            : "-"}
                        </td>
                        <td>
                          <span className={`reports-risk-badge ${(project.predicted_risk || "unknown").toLowerCase()}`}>
                            {project.predicted_risk || "Not predicted"}
                          </span>
                        </td>
                        <td>{project.status || "Draft"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="reports-panel reports-quotation-panel">
            <div className="reports-panel-heading">
              <div>
                <h2>Recent Quotations</h2>
                <p>Commercial quotations saved in the system.</p>
              </div>
            </div>

            {quotations.length === 0 ? (
              <div className="reports-empty">No quotations are available yet.</div>
            ) : (
              <div className="reports-table-wrapper">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>Quotation Number</th>
                      <th>Project</th>
                      <th>Client</th>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {quotations.map(quotation => (
                      <tr key={quotation.id}>
                        <td>{quotation.quotation_number}</td>
                        <td>{quotation.project_name}</td>
                        <td>{quotation.client_name}</td>
                        <td>{quotation.quote_date}</td>
                        <td>{currency(quotation.total_amount)}</td>
                        <td>{quotation.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="reports-disclaimer">
            ML predictions are estimates generated from the trained model.
            They are not confirmed actual project costs. Quotation values
            represent saved commercial quotations, not necessarily received
            payments.
          </p>
        </>
      )}
    </div>
  )
}

export default Reports
