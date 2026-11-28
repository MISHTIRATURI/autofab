
import { useEffect, useState } from "react"
import "./Quotations.css"

function today() {
  return new Date().toISOString().split("T")[0]
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}

function Quotations() {
  const [projects, setProjects] = useState([])
  const [quotations, setQuotations] = useState([])
  const [company, setCompany] = useState({})
  const [selectedProject, setSelectedProject] = useState("")
  const [selectedQuotation, setSelectedQuotation] = useState(null)
  const [items, setItems] = useState([
    { description: "Fabrication and event setup", quantity: 1, unit_price: 0 }
  ])
  const [quoteDate, setQuoteDate] = useState(today())
  const [validUntil, setValidUntil] = useState("")
  const [discountPercent, setDiscountPercent] = useState(0)
  const [gstPercent, setGstPercent] = useState(18)
  const [terms, setTerms] = useState(
    "Any additional work or changes beyond the agreed scope will be charged separately."
  )
  const [paymentTerms, setPaymentTerms] = useState(
    "50% advance payment and remaining 50% before event installation."
  )
  const [status, setStatus] = useState("Draft")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    loadInitialData()
  }, [])

  async function loadInitialData() {
    setLoading(true)
    setError("")

    try {
      const [projectResponse, quotationResponse, companyResponse] =
        await Promise.all([
          fetch("/api/projects"),
          fetch("/api/quotations"),
          fetch("/api/company")
        ])

      const projectData = await projectResponse.json()
      const quotationData = await quotationResponse.json()
      const companyData = await companyResponse.json()

      if (!projectResponse.ok) {
        throw new Error(projectData.error || "Unable to load projects")
      }

      if (!quotationResponse.ok) {
        throw new Error(quotationData.error || "Unable to load quotations")
      }

      if (!companyResponse.ok) {
        throw new Error(companyData.error || "Unable to load company details")
      }

      setProjects(projectData)
      setQuotations(quotationData)
      setCompany(companyData.company || companyData)

      if (projectData.length > 0) {
        setSelectedProject(String(projectData[0].id))
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function updateItem(index, field, value) {
    setItems(current =>
      current.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      )
    )
  }

  function addItem() {
    setItems(current => [
      ...current,
      { description: "", quantity: 1, unit_price: 0 }
    ])
  }

  function removeItem(index) {
    setItems(current => current.filter((_, itemIndex) => itemIndex !== index))
  }

  const subtotal = items.reduce(
    (total, item) =>
      total + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0
  )

  const discountAmount = subtotal * (Number(discountPercent) || 0) / 100
  const taxableAmount = subtotal - discountAmount
  const gstAmount = taxableAmount * (Number(gstPercent) || 0) / 100
  const totalAmount = taxableAmount + gstAmount

  async function createQuotation(event) {
    event.preventDefault()
    setError("")
    setSuccess("")

    if (!selectedProject) {
      setError("Please select a project.")
      return
    }

    if (items.length === 0 || items.some(item => !item.description.trim())) {
      setError("Please provide a description for every quotation item.")
      return
    }

    if (items.some(item =>
      Number(item.quantity) <= 0 || Number(item.unit_price) < 0
    )) {
      setError("Quantity must be positive and unit price cannot be negative.")
      return
    }

    if (validUntil && validUntil < quoteDate) {
      setError("Validity date cannot be earlier than the quotation date.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        project_id: Number(selectedProject),
        quote_date: quoteDate,
        valid_until: validUntil,
        items: items.map(item => ({
          description: item.description.trim(),
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price)
        })),
        discount_percent: Number(discountPercent),
        gst_percent: Number(gstPercent),
        terms,
        payment_terms: paymentTerms,
        status
      }

      const response = await fetch("/api/quotations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to create quotation")
      }

      const quotationId =
        data.quotation_id || data.id || data.quotation?.id

      const listResponse = await fetch("/api/quotations")
      const listData = await listResponse.json()

      if (!listResponse.ok) {
        throw new Error("Quotation was saved, but history could not be refreshed.")
      }

      setQuotations(listData)

      if (quotationId) {
        const detailResponse = await fetch(`/api/quotations/${quotationId}`)
        const detailData = await detailResponse.json()

        if (detailResponse.ok) {
          setSelectedQuotation(detailData)
        }
      }

      setSuccess(
        data.quotation_number
          ? `Quotation ${data.quotation_number} created successfully.`
          : "Quotation created successfully."
      )

      setItems([
        { description: "Fabrication and event setup", quantity: 1, unit_price: 0 }
      ])
      setDiscountPercent(0)
      setStatus("Draft")
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function viewQuotation(id) {
    setError("")
    setSuccess("")

    try {
      const response = await fetch(`/api/quotations/${id}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Unable to open quotation")
      }

      setSelectedQuotation(data)
    } catch (err) {
      setError(err.message)
    }
  }

  function printQuotation() {
    window.print()
  }

  const previewItems = selectedQuotation?.items || []
  const previewSubtotal = Number(selectedQuotation?.subtotal) || 0
  const previewDiscount = Number(selectedQuotation?.discount_amount) || 0
  const previewGst = Number(selectedQuotation?.gst_amount) || 0
  const previewTotal = Number(selectedQuotation?.total_amount) || 0
  const previewCompany = selectedQuotation?.company || company

  return (
    <div className="quotation-page">
      <div className="quotation-heading no-print">
        <div>
          <p className="quotation-eyebrow">COMMERCIAL MANAGEMENT</p>
          <h1>Quotations</h1>
          <p>Create, manage and print professional client quotations.</p>
        </div>

        <button className="quotation-refresh" onClick={loadInitialData}>
          ↻ Refresh
        </button>
      </div>

      {error && <div className="quotation-error no-print">{error}</div>}
      {success && <div className="quotation-success no-print">{success}</div>}

      {loading ? (
        <div className="quotation-empty">Loading quotation information...</div>
      ) : (
        <>
          <div className="quotation-layout no-print">
            <section className="quotation-form-panel">
              <div className="quotation-section-heading">
                <h2>Create New Quotation</h2>
                <p>Enter the commercial details for your client.</p>
              </div>

              {projects.length === 0 ? (
                <div className="quotation-empty">
                  Create a project before generating a quotation.
                </div>
              ) : (
                <form onSubmit={createQuotation}>
                  <div className="quotation-form-grid">
                    <div className="quotation-field full-width">
                      <label>Select Project</label>
                      <select
                        value={selectedProject}
                        onChange={event => setSelectedProject(event.target.value)}
                        required
                      >
                        {projects.map(project => (
                          <option key={project.id} value={project.id}>
                            {project.project_name} - {project.client_name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="quotation-field">
                      <label>Quotation Date</label>
                      <input
                        type="date"
                        value={quoteDate}
                        onChange={event => setQuoteDate(event.target.value)}
                        required
                      />
                    </div>

                    <div className="quotation-field">
                      <label>Valid Until</label>
                      <input
                        type="date"
                        value={validUntil}
                        min={quoteDate}
                        onChange={event => setValidUntil(event.target.value)}
                      />
                    </div>
                  </div>

                  <div className="quotation-items-heading">
                    <div>
                      <h3>Quotation Items</h3>
                      <p>Add the services and products being quoted.</p>
                    </div>

                    <button type="button" onClick={addItem} className="add-item-button">
                      + Add Item
                    </button>
                  </div>

                  <div className="quotation-item-list">
                    {items.map((item, index) => (
                      <div className="quotation-item-row" key={index}>
                        <div className="quotation-field item-description">
                          <label>Description</label>
                          <input
                            type="text"
                            value={item.description}
                            onChange={event =>
                              updateItem(index, "description", event.target.value)
                            }
                            placeholder="e.g. Fabrication work"
                            required
                          />
                        </div>

                        <div className="quotation-field item-quantity">
                          <label>Qty</label>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={item.quantity}
                            onChange={event =>
                              updateItem(index, "quantity", event.target.value)
                            }
                            required
                          />
                        </div>

                        <div className="quotation-field item-price">
                          <label>Unit Price (₹)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={event =>
                              updateItem(index, "unit_price", event.target.value)
                            }
                            required
                          />
                        </div>

                        <div className="quotation-field item-remove">
                          <label>Action</label>
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            disabled={items.length === 1}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="quotation-form-grid quotation-tax-grid">
                    <div className="quotation-field">
                      <label>Discount (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={discountPercent}
                        onChange={event => setDiscountPercent(event.target.value)}
                      />
                    </div>

                    <div className="quotation-field">
                      <label>GST (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={gstPercent}
                        onChange={event => setGstPercent(event.target.value)}
                      />
                    </div>

                    <div className="quotation-field">
                      <label>Quotation Status</label>
                      <select
                        value={status}
                        onChange={event => setStatus(event.target.value)}
                      >
                        <option value="Draft">Draft</option>
                        <option value="Sent">Sent</option>
                        <option value="Accepted">Accepted</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                  </div>

                  <div className="quotation-field quotation-textarea-field">
                    <label>Payment Terms</label>
                    <textarea
                      rows="3"
                      value={paymentTerms}
                      onChange={event => setPaymentTerms(event.target.value)}
                    />
                  </div>

                  <div className="quotation-field quotation-textarea-field">
                    <label>Terms and Conditions</label>
                    <textarea
                      rows="3"
                      value={terms}
                      onChange={event => setTerms(event.target.value)}
                    />
                  </div>

                  <div className="quotation-calculation">
                    <div>
                      <span>Subtotal</span>
                      <strong>{formatCurrency(subtotal)}</strong>
                    </div>
                    <div>
                      <span>Discount ({Number(discountPercent) || 0}%)</span>
                      <strong>- {formatCurrency(discountAmount)}</strong>
                    </div>
                    <div>
                      <span>Taxable Amount</span>
                      <strong>{formatCurrency(taxableAmount)}</strong>
                    </div>
                    <div>
                      <span>GST ({Number(gstPercent) || 0}%)</span>
                      <strong>{formatCurrency(gstAmount)}</strong>
                    </div>
                    <div className="quotation-grand-total">
                      <span>Final Quotation Amount</span>
                      <strong>{formatCurrency(totalAmount)}</strong>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="create-quotation-button"
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Quotation"}
                  </button>
                </form>
              )}
            </section>

            <section className="quotation-history-panel">
              <div className="quotation-section-heading">
                <h2>Quotation History</h2>
                <p>Your previously saved quotations.</p>
              </div>

              {quotations.length === 0 ? (
                <div className="quotation-empty">
                  No quotations have been created yet.
                </div>
              ) : (
                <div className="quotation-history-list">
                  {quotations.map(quotation => (
                    <button
                      type="button"
                      className="quotation-history-card"
                      key={quotation.id}
                      onClick={() => viewQuotation(quotation.id)}
                    >
                      <div className="quotation-history-top">
                        <strong>{quotation.quotation_number}</strong>
                        <span>{quotation.status}</span>
                      </div>
                      <p>{quotation.project_name}</p>
                      <div className="quotation-history-bottom">
                        <span>{quotation.client_name}</span>
                        <strong>{formatCurrency(quotation.total_amount)}</strong>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {selectedQuotation && (
            <section className="quotation-preview-panel">
              <div className="quotation-preview-actions no-print">
                <div>
                  <h2>Quotation Preview</h2>
                  <p>Review the document before printing or saving as PDF.</p>
                </div>

                <button onClick={printQuotation}>
                  Print / Save as PDF
                </button>
              </div>

              <div className="quotation-document" id="quotation-document">
                <div className="quotation-document-header">
                  <div>
                    {previewCompany.logo_url && (
                      <img
                        src={previewCompany.logo_url}
                        alt="Company logo"
                        className="quotation-logo"
                      />
                    )}
                    <h1>{previewCompany.company_name || "AutoFab"}</h1>
                    <p>{previewCompany.tagline || "Automobile Event Fabrication"}</p>
                    <p>{previewCompany.address}</p>
                    <p>{previewCompany.phone} {previewCompany.email}</p>
                    {previewCompany.gstin && <p>GSTIN: {previewCompany.gstin}</p>}
                  </div>

                  <div className="quotation-document-title">
                    <h2>QUOTATION</h2>
                    <strong>{selectedQuotation.quotation_number}</strong>
                    <p>Date: {selectedQuotation.quote_date}</p>
                    <p>Valid Until: {selectedQuotation.valid_until || "Not specified"}</p>
                  </div>
                </div>

                <div className="quotation-client-details">
                  <h3>Quotation Prepared For</h3>
                  <strong>{selectedQuotation.client_name}</strong>
                  <p>{selectedQuotation.project_name}</p>
                  <p>{selectedQuotation.client_email}</p>
                  <p>{selectedQuotation.client_phone}</p>
                  <p>{selectedQuotation.venue}</p>
                </div>

                <div className="quotation-document-table-wrapper">
                  <table className="quotation-document-table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th>Quantity</th>
                        <th>Unit Price</th>
                        <th>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewItems.map((item, index) => (
                        <tr key={index}>
                          <td>{item.description}</td>
                          <td>{item.quantity}</td>
                          <td>{formatCurrency(item.unit_price)}</td>
                          <td>
                            {formatCurrency(
                              Number(item.quantity) * Number(item.unit_price)
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="quotation-document-total">
                  <div>
                    <span>Subtotal</span>
                    <strong>{formatCurrency(previewSubtotal)}</strong>
                  </div>
                  <div>
                    <span>Discount ({selectedQuotation.discount_percent}%)</span>
                    <strong>- {formatCurrency(previewDiscount)}</strong>
                  </div>
                  <div>
                    <span>GST ({selectedQuotation.gst_percent}%)</span>
                    <strong>{formatCurrency(previewGst)}</strong>
                  </div>
                  <div className="quotation-document-grand-total">
                    <span>Grand Total</span>
                    <strong>{formatCurrency(previewTotal)}</strong>
                  </div>
                </div>

                <div className="quotation-document-terms">
                  <h3>Payment Terms</h3>
                  <p>{selectedQuotation.payment_terms}</p>

                  <h3>Terms and Conditions</h3>
                  <p>{selectedQuotation.terms}</p>
                </div>

                <div className="quotation-signature">
                  <div>
                    <p>For {previewCompany.company_name || "AutoFab"}</p>
                    <div className="quotation-signature-space" />
                    <strong>{previewCompany.authorized_signatory || "Authorized Signatory"}</strong>
                    <p>Authorized Signatory</p>
                  </div>
                </div>

                <div className="quotation-document-footer">
                  <p>Thank you for considering our services.</p>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export default Quotations
