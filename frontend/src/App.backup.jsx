import { useEffect, useState } from "react"
import "./App.css"

function App() {
  const [eventType, setEventType] = useState("Car Launch")
  const [stalls, setStalls] = useState([])
  const [selectedStall, setSelectedStall] = useState(null)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (eventType === "Exhibition") {
      fetch("/api/stalls")
        .then(res => res.json())
        .then(data => setStalls(data))
        .catch(() => setMessage("Unable to load stalls"))
    }
  }, [eventType])

  return (
    <div className="app">
      <header>
        <h1>AutoFab</h1>
        <p>Smart Event Fabrication Management</p>
      </header>

      <main>
        <section className="panel">
          <h2>Project Details</h2>
          <label>Event Type</label>
          <select value={eventType} onChange={e => {
            setEventType(e.target.value)
            setSelectedStall(null)
            setMessage("")
          }}>
            <option>Car Launch</option>
            <option>Auto Expo</option>
            <option>Dealership Activation</option>
            <option>Test Drive Event</option>
            <option>Brand Promotion</option>
            <option>Exhibition</option>
          </select>
        </section>

        {eventType === "Exhibition" && (
          <section className="panel" id="booking">
            <h2>Exhibition Stall Booking</h2>
            <p>Select an available stall for your event.</p>

            {message && <p>{message}</p>}

            <div className="stall-grid">
              {stalls.map(stall => (
                <div
                  className={`stall-card ${selectedStall?.id === stall.id ? "selected" : ""}`}
                  key={stall.id}
                  onClick={() => setSelectedStall(stall)}
                >
                  <h3>{stall.stall_name}</h3>
                  <p>{stall.description}</p>
                  <p>Location: {stall.location}</p>
                  <p>Dimensions: {stall.width}m × {stall.depth}m</p>
                  <p>Area: {stall.area} m²</p>
                  <h3>₹{stall.price_per_day.toLocaleString("en-IN")} / day</h3>
                  <button type="button" onClick={() => setSelectedStall(stall)}>
                    {selectedStall?.id === stall.id ? "Selected" : "Select Stall"}
                  </button>
                </div>
              ))}
            </div>

            {selectedStall && (
              <div className="booking-form">
                <h3>Book {selectedStall.stall_name}</h3>
                <p>Your selected stall is ready for booking.</p>
                <button type="button" onClick={() => setMessage("Stall selected. Booking form integration is the next step.")}>
                  Continue
                </button>
              </div>
            )}
          </section>
        )}

        <section className="panel">
          <h2>Cost Prediction</h2>
          <p>Enter your project details to estimate fabrication costs and overrun risk.</p>
          <p>ML prediction integration will remain in the next step.</p>
        </section>
      </main>
    </div>
  )
}

export default App
