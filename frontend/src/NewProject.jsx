import { useState } from "react"
import "./NewProject.css"

const initialForm = {
  project_name: "",
  client_name: "",
  client_email: "",
  client_phone: "",
  venue: "",
  start_date: "",
  end_date: "",
  event_type: "Car Launch",
  event_duration_days: 1,
  booth_width_m: 0,
  booth_depth_m: 0,
  booth_height_m: 0,
  booth_area_sqm: 0,
  structure_type: "Modular",
  material_quality: "Standard",
  platform_area_sqm: 0,
  vehicle_display_count: 0,
  led_screen_area_sqm: 0,
  led_load_kw: 0,
  lighting_points: 0,
  branding_area_sqm: 0,
  planned_workers: 0,
  planned_labour_hours: 0,
  transport_distance_km: 0,
  transport_trips: 0,
  planned_installation_days: 0,
  design_revisions_at_quote: 0,
  estimated_material_cost_inr: 0,
  estimated_labour_cost_inr: 0,
  estimated_branding_cost_inr: 0,
  estimated_led_electrical_cost_inr: 0,
  estimated_transport_cost_inr: 0,
  estimated_installation_cost_inr: 0,
  estimated_other_cost_inr: 0,
  initial_estimate_inr: 0
}

const sections = [
  {
    title: "Event Details",
    description: "Basic information about the fabrication project.",
    fields: [
      ["event_type", "Event Type", "select", ["Car Launch", "Auto Expo", "Dealership Activation", "Test Drive Event", "Brand Promotion"]],
      ["event_duration_days", "Event Duration (Days)", "number"],
      ["venue", "Event Venue", "text"],
      ["start_date", "Event Start Date", "date"],
      ["end_date", "Event End Date", "date"]
    ]
  },
  {
    title: "Structure and Dimensions",
    description: "Enter booth dimensions and fabrication structure requirements.",
    fields: [
      ["booth_width_m", "Booth Width (m)", "number"],
      ["booth_depth_m", "Booth Depth (m)", "number"],
      ["booth_height_m", "Booth Height (m)", "number"],
      ["booth_area_sqm", "Booth Area (m²)", "number"],
      ["structure_type", "Structure Type", "select", ["Modular", "Custom Fabricated", "Truss", "Hybrid"]],
      ["material_quality", "Material Quality", "select", ["Standard", "Premium", "Luxury"]],
      ["platform_area_sqm", "Platform Area (m²)", "number"]
    ]
  },
  {
    title: "Display, LED and Branding",
    description: "Specify display, electrical and branding requirements.",
    fields: [
      ["vehicle_display_count", "Number of Vehicles", "number"],
      ["led_screen_area_sqm", "LED Screen Area (m²)", "number"],
      ["led_load_kw", "LED Electrical Load (kW)", "number"],
      ["lighting_points", "Lighting Points", "number"],
      ["branding_area_sqm", "Branding Area (m²)", "number"]
    ]
  },
  {
    title: "Labour and Logistics",
    description: "Enter planned manpower, transport and installation details.",
    fields: [
      ["planned_workers", "Planned Workers", "number"],
      ["planned_labour_hours", "Planned Labour Hours", "number"],
      ["transport_distance_km", "Transport Distance (km)", "number"],
      ["transport_trips", "Number of Transport Trips", "number"],
      ["planned_installation_days", "Installation Days", "number"],
      ["design_revisions_at_quote", "Design Revisions at Quotation Stage", "number"]
    ]
  },
  {
    title: "Estimated Cost Components",
    description: "Enter the expected project costs in Indian Rupees.",
    fields: [
      ["estimated_material_cost_inr", "Material Cost (₹)", "number"],
      ["estimated_labour_cost_inr", "Labour Cost (₹)", "number"],
      ["estimated_branding_cost_inr", "Branding Cost (₹)", "number"],
      ["estimated_led_electrical_cost_inr", "LED and Electrical Cost (₹)", "number"],
      ["estimated_transport_cost_inr", "Transport Cost (₹)", "number"],
      ["estimated_installation_cost_inr", "Installation Cost (₹)", "number"],
      ["estimated_other_cost_inr", "Other Costs (₹)", "number"],
      ["initial_estimate_inr", "Initial Project Estimate (₹)", "number"]
    ]
  }
]

const clientFields = [
  ["project_name", "Project Name", "text"],
  ["client_name", "Client / Company Name", "text"],
  ["client_email", "Client Email", "email"],
  ["client_phone", "Client Phone", "tel"]
]

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number(value) || 0)
}

function NewProject({ onSaved }) {
  const [form, setForm] = useState(initialForm)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  function updateField(name, value) {
    setForm(previous => {
      const updated = { ...previous, [name]: value }

      if (name === "booth_width_m" || name === "booth_depth_m") {
        updated.booth_area_sqm = Number(updated.booth_width_m) * Number(updated.booth_depth_m)
      }

      return updated
    })
  }

  function calculateEstimate() {
    const total =
      Number(form.estimated_material_cost_inr) +
      Number(form.estimated_labour_cost_inr) +
      Number(form.estimated_branding_cost_inr) +
      Number(form.estimated_led_electrical_cost_inr) +
      Number(form.estimated_transport_cost_inr) +
      Number(form.estimated_installation_cost_inr) +
      Number(form.estimated_other_cost_inr)

    updateField("initial_estimate_inr", total)
    setMessage("Initial estimate calculated from all cost components.")
    setError("")
  }

  async function saveProject(event) {
    event.preventDefault()
    setError("")
    setMessage("")

    if (!form.project_name.trim() || !form.client_name.trim()) {
      setError("Project name and client name are required.")
      return
    }

    if (Number(form.initial_estimate_inr) <= 0) {
      setError("Please enter or calculate an initial project estimate greater than zero.")
      return
    }

    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      setError("End date cannot be before start date.")
      return
    }

    const numericFields = Object.keys(initialForm).filter(
      key => typeof initialForm[key] === "number"
    )

    const projectData = { ...form }

    numericFields.forEach(field => {
      projectData[field] = Number(projectData[field])
    })

    const payload = {
      project_name: form.project_name.trim(),
      client_name: form.client_name.trim(),
      client_email: form.client_email.trim(),
      client_phone: form.client_phone.trim(),
      event_type: form.event_type,
      venue: form.venue,
      start_date: form.start_date,
      end_date: form.end_date,
      initial_estimate: Number(form.initial_estimate_inr),
      status: "Draft",
      project_data: projectData
    }

    setSaving(true)

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || "Unable to save project.")
      }

      setMessage(`Project saved successfully. Project ID: ${result.project_id}`)
      setForm(initialForm)

      if (onSaved) {
        onSaved()
      }
    } catch (err) {
      setError(err.message || "Unable to connect to the backend.")
    } finally {
      setSaving(false)
    }
  }

  function renderField(field) {
    const [name, label, type, options] = field

    return (
      <div className="project-field" key={name}>
        <label htmlFor={name}>{label}</label>

        {type === "select" ? (
          <select
            id={name}
            value={form[name]}
            onChange={event => updateField(name, event.target.value)}
          >
            {options.map(option => (
              <option value={option} key={option}>{option}</option>
            ))}
          </select>
        ) : (
          <input
            id={name}
            type={type}
            min={type === "number" ? "0" : undefined}
            step={type === "number" ? "any" : undefined}
            value={form[name]}
            onChange={event => updateField(
              name,
              type === "number" ? event.target.value : event.target.value
            )}
            required={name === "project_name" || name === "client_name"}
          />
        )}
      </div>
    )
  }

  return (
    <div className="project-page">
      <div className="project-page-heading">
        <div>
          <p className="eyebrow">PROJECT MANAGEMENT</p>
          <h1>Create New Project</h1>
          <p className="muted">
            Enter client information and fabrication requirements.
          </p>
        </div>
        <div className="project-step-label">PROJECT FORM</div>
      </div>

      <form onSubmit={saveProject}>
        <section className="project-form-card">
          <div className="project-section-heading">
            <div>
              <h2>Client Information</h2>
              <p>Enter the customer and project identification details.</p>
            </div>
          </div>

          <div className="project-form-grid">
            {clientFields.map(renderField)}
          </div>
        </section>

        {sections.map((section, index) => (
          <section className="project-form-card" key={section.title}>
            <div className="project-section-heading">
              <div>
                <span className="project-section-number">0{index + 1}</span>
                <h2>{section.title}</h2>
                <p>{section.description}</p>
              </div>
            </div>

            {section.title === "Event Details" && (
              <div className="project-info-note">
                The event categories match the five categories used to train your current ML model.
              </div>
            )}

            <div className="project-form-grid">
              {section.fields.map(renderField)}
            </div>

            {section.title === "Structure and Dimensions" && (
              <p className="field-hint">
                Booth area is automatically calculated using width × depth.
              </p>
            )}

            {section.title === "Estimated Cost Components" && (
              <div className="estimate-summary">
                <div>
                  <span>Current Initial Estimate</span>
                  <strong>{formatCurrency(form.initial_estimate_inr)}</strong>
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={calculateEstimate}
                >
                  Calculate from Cost Components
                </button>
              </div>
            )}
          </section>
        ))}

        {error && <div className="project-alert error">{error}</div>}
        {message && <div className="project-alert success">{message}</div>}

        <div className="project-submit-row">
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setForm(initialForm)
              setMessage("")
              setError("")
            }}
          >
            Clear Form
          </button>

          <button type="submit" className="primary-button" disabled={saving}>
            {saving ? "Saving Project..." : "Save Project"}
          </button>
        </div>
      </form>
    </div>
  )
}

export default NewProject
