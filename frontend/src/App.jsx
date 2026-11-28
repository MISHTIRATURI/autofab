
import { useEffect, useState } from "react"
import "./App.css"

import NewProject from "./NewProject"
import CostBreakdown from "./CostBreakdown"
import Prediction from "./Prediction"
import Quotations from "./Quotations"
import Reports from "./Reports"
import CompanySettings from "./CompanySettings"

function App() {
  const [activePage, setActivePage] = useState("dashboard")
  const [projects, setProjects] = useState([])
  const [quotations, setQuotations] = useState([])
  const [company, setCompany] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  async function loadDashboard() {
    setLoading(true)
    setError("")

    try {
      const [projectsResponse, quotationsResponse, companyResponse] =
        await Promise.all([
          fetch("/api/projects"),
          fetch("/api/quotations"),
          fetch("/api/company")
        ])

      if (!projectsResponse.ok || !quotationsResponse.ok || !companyResponse.ok) {
        throw new Error("Unable to load dashboard information")
      }

      const projectsData = await projectsResponse.json()
      const quotationsData = await quotationsResponse.json()
      const companyData = await companyResponse.json()

      setProjects(Array.isArray(projectsData) ? projectsData : [])
      setQuotations(Array.isArray(quotationsData) ? quotationsData : [])
      setCompany(companyData.company || companyData || {})
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  function formatCurrency(value) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(Number(value) || 0)
  }

  const totalProjectValue = projects.reduce(
    (total, project) => total + Number(project.initial_estimate || 0),
    0
  )

  const totalQuotationValue = quotations.reduce(
    (total, quotation) => total + Number(quotation.total_amount || 0),
    0
  )

  const highRiskProjects = projects.filter(
    project => project.predicted_risk === "High"
  ).length

  const recentProjects = projects.slice(0, 5)
  const recentQuotations = quotations.slice(0, 5)

  const navigation = [
    { id: "dashboard", label: "Dashboard", icon: "▦" },
    { id: "project", label: "New Project", icon: "+" },
    { id: "cost", label: "Cost Breakdown", icon: "₹" },
    { id: "prediction", label: "ML Prediction", icon: "⌁" },
    { id: "quotations", label: "Quotations", icon: "▤" },
    { id: "reports", label: "Reports", icon: "▥" },
    { id: "settings", label: "Company Settings", icon: "⚙" }
  ]

  function renderDashboard() {
    if (loading) {
      return <div className="dashboard-loading">Loading dashboard...</div>
    }

    return (
      <div className="dashboard">
        <div className="dashboard-heading">
          <div>
            <h1>Dashboard</h1>
            <p>Overview of your automobile event fabrication business.</p>
          </div>

          <button
            className="refresh-button"
            onClick={loadDashboard}
          >
            Refresh Data
          </button>
        </div>

        {error && <div className="dashboard-error">{error}</div>}

        <div className="stats-grid">
          <div className="stat-card">
            <span>Total Projects</span>
            <h2>{projects.length}</h2>
            <p>All saved projects</p>
          </div>

          <div className="stat-card">
            <span>Estimated Project Value</span>
            <h2>{formatCurrency(totalProjectValue)}</h2>
            <p>Based on initial estimates</p>
          </div>

          <div className="stat-card">
            <span>Total Quotations</span>
            <h2>{quotations.length}</h2>
            <p>Created quotations</p>
          </div>

          <div className="stat-card">
            <span>Quotation Value</span>
            <h2>{formatCurrency(totalQuotationValue)}</h2>
            <p>Total quotation amounts</p>
          </div>

          <div className="stat-card">
            <span>High Risk Projects</span>
            <h2>{highRiskProjects}</h2>
            <p>Based on saved ML predictions</p>
          </div>
        </div>

        <div className="dashboard-section">
          <div className="section-heading">
            <h2>Quick Actions</h2>
          </div>

          <div className="quick-actions">
            <button onClick={() => setActivePage("project")}>
              + Create New Project
            </button>

            <button onClick={() => setActivePage("cost")}>
              View Cost Breakdown
            </button>

            <button onClick={() => setActivePage("prediction")}>
              Run ML Prediction
            </button>

            <button onClick={() => setActivePage("quotations")}>
              Create Quotation
            </button>
          </div>
        </div>

        <div className="dashboard-section">
          <div className="section-heading">
            <h2>Recent Projects</h2>
            <button onClick={() => setActivePage("reports")}>
              View Reports
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <p className="empty-message">No projects created yet.</p>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Event Type</th>
                    <th>Initial Estimate</th>
                    <th>Predicted Cost</th>
                    <th>Risk</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {recentProjects.map(project => (
                    <tr key={project.id}>
                      <td>{project.project_name}</td>
                      <td>{project.client_name}</td>
                      <td>{project.event_type || "-"}</td>
                      <td>{formatCurrency(project.initial_estimate)}</td>
                      <td>
                        {project.predicted_cost
                          ? formatCurrency(project.predicted_cost)
                          : "-"}
                      </td>
                      <td>
                        <span className={`risk-label ${(project.predicted_risk || "").toLowerCase()}`}>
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
        </div>

        <div className="dashboard-section">
          <div className="section-heading">
            <h2>Recent Quotations</h2>
            <button onClick={() => setActivePage("quotations")}>
              View Quotations
            </button>
          </div>

          {recentQuotations.length === 0 ? (
            <p className="empty-message">No quotations created yet.</p>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Quotation Number</th>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {recentQuotations.map(quotation => (
                    <tr key={quotation.id}>
                      <td>{quotation.quotation_number}</td>
                      <td>{quotation.project_name || "-"}</td>
                      <td>{quotation.client_name || "-"}</td>
                      <td>{formatCurrency(quotation.total_amount)}</td>
                      <td>{quotation.status || "Draft"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    )
  }

  function renderPage() {
    switch (activePage) {
      case "dashboard":
        return renderDashboard()

      case "project":
        return <NewProject onSaved={loadDashboard} />

      case "cost":
        return <CostBreakdown />

      case "prediction":
        return <Prediction />

      case "quotations":
        return <Quotations />

      case "reports":
        return <Reports />

      case "settings":
        return <CompanySettings />

      default:
        return renderDashboard()
    }
  }

  const activeNavigation = navigation.find(
    item => item.id === activePage
  )

  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-logo">AF</div>
          <div>
            <h2>AutoFab</h2>
            <p>Management System</p>
          </div>
        </div>

        <div className="sidebar-menu">
          <p className="menu-label">MAIN MENU</p>

          {navigation.map(item => (
            <button
              key={item.id}
              className={`nav-item ${activePage === item.id ? "active" : ""}`}
              onClick={() => setActivePage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="sidebar-footer">
          <p>AutoFab</p>
          <span>Project & Cost Management</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <h2>{activeNavigation?.label || "Dashboard"}</h2>
            <p>{company.company_name || "Automobile Event Fabrication"}</p>
          </div>

          <button
            className="topbar-button"
            onClick={() => setActivePage("settings")}
          >
            Company Profile
          </button>
        </header>

        <div className="page-content">
          {renderPage()}
        </div>
      </main>
    </div>
  )
}

export default App
