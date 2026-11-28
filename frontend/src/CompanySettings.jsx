
import { useEffect, useState } from "react"
import "./CompanySettings.css"

function CompanySettings() {
  const [company, setCompany] = useState({
    company_name: "",
    tagline: "",
    address: "",
    phone: "",
    email: "",
    gstin: "",
    logo_url: "",
    authorized_signatory: "",
    payment_terms: "",
    quotation_terms: ""
  })

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    fetchCompany()
  }, [])

  async function fetchCompany() {
    try {
      const response = await fetch("/api/company")

      if (!response.ok) {
        throw new Error("Unable to load company details")
      }

      const data = await response.json()

      setCompany({
        company_name: data.company_name || "",
        tagline: data.tagline || "",
        address: data.address || "",
        phone: data.phone || "",
        email: data.email || "",
        gstin: data.gstin || "",
        logo_url: data.logo_url || "",
        authorized_signatory: data.authorized_signatory || "",
        payment_terms: data.payment_terms || "",
        quotation_terms: data.quotation_terms || ""
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function handleChange(e) {
    const { name, value } = e.target

    setCompany(prev => ({
      ...prev,
      [name]: value
    }))
  }

  async function handleSubmit(e) {
    e.preventDefault()

    setSaving(true)
    setMessage("")
    setError("")

    try {
      const response = await fetch("/api/company", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(company)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to save company details")
      }

      setCompany({
        company_name: data.company_name || "",
        tagline: data.tagline || "",
        address: data.address || "",
        phone: data.phone || "",
        email: data.email || "",
        gstin: data.gstin || "",
        logo_url: data.logo_url || "",
        authorized_signatory: data.authorized_signatory || "",
        payment_terms: data.payment_terms || "",
        quotation_terms: data.quotation_terms || ""
      })

      setMessage("Company details saved successfully.")
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="settings-loading">Loading company settings...</div>
  }

  return (
    <div className="company-settings">
      <div className="settings-header">
        <div>
          <h1>Company Settings</h1>
          <p>Manage your business information and quotation details.</p>
        </div>
      </div>

      {message && <div className="settings-success">{message}</div>}
      {error && <div className="settings-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <section className="settings-card">
          <h2>Business Information</h2>
          <p className="settings-description">
            These details identify your company across the application.
          </p>

          <div className="settings-grid">
            <div className="settings-field">
              <label>Company Name *</label>
              <input
                name="company_name"
                value={company.company_name}
                onChange={handleChange}
                placeholder="Enter company name"
                required
              />
            </div>

            <div className="settings-field">
              <label>Tagline</label>
              <input
                name="tagline"
                value={company.tagline}
                onChange={handleChange}
                placeholder="Your company tagline"
              />
            </div>

            <div className="settings-field">
              <label>Phone Number</label>
              <input
                name="phone"
                value={company.phone}
                onChange={handleChange}
                placeholder="Enter phone number"
              />
            </div>

            <div className="settings-field">
              <label>Email Address</label>
              <input
                type="email"
                name="email"
                value={company.email}
                onChange={handleChange}
                placeholder="Enter email address"
              />
            </div>

            <div className="settings-field full-width">
              <label>Business Address</label>
              <textarea
                name="address"
                value={company.address}
                onChange={handleChange}
                placeholder="Enter complete business address"
                rows="3"
              />
            </div>
          </div>
        </section>

        <section className="settings-card">
          <h2>Tax and Branding</h2>
          <p className="settings-description">
            Add your GST information and company logo.
          </p>

          <div className="settings-grid">
            <div className="settings-field">
              <label>GSTIN</label>
              <input
                name="gstin"
                value={company.gstin}
                onChange={handleChange}
                placeholder="Enter GSTIN"
              />
            </div>

            <div className="settings-field">
              <label>Logo URL</label>
              <input
                name="logo_url"
                value={company.logo_url}
                onChange={handleChange}
                placeholder="Paste image URL"
              />
            </div>

            {company.logo_url && (
              <div className="settings-logo-preview full-width">
                <label>Logo Preview</label>
                <img
                  src={company.logo_url}
                  alt="Company logo"
                  onError={e => {
                    e.currentTarget.style.display = "none"
                  }}
                />
              </div>
            )}
          </div>
        </section>

        <section className="settings-card">
          <h2>Quotation Information</h2>
          <p className="settings-description">
            These details can appear on your generated quotations.
          </p>

          <div className="settings-grid">
            <div className="settings-field full-width">
              <label>Authorized Signatory</label>
              <input
                name="authorized_signatory"
                value={company.authorized_signatory}
                onChange={handleChange}
                placeholder="Enter authorized person's name"
              />
            </div>

            <div className="settings-field full-width">
              <label>Payment Terms</label>
              <textarea
                name="payment_terms"
                value={company.payment_terms}
                onChange={handleChange}
                placeholder="Enter payment terms"
                rows="4"
              />
            </div>

            <div className="settings-field full-width">
              <label>Quotation Terms and Conditions</label>
              <textarea
                name="quotation_terms"
                value={company.quotation_terms}
                onChange={handleChange}
                placeholder="Enter quotation terms and conditions"
                rows="5"
              />
            </div>
          </div>
        </section>

        <div className="settings-actions">
          <button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Company Settings"}
          </button>
        </div>
      </form>
    </div>
  )
}

export default CompanySettings
