import { useEffect, useMemo, useState } from 'react'
import api, { errorText } from '../api.js'

export default function Checkout() {
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [services, setServices] = useState([])
  const [lines, setLines] = useState([{ service_id: '', quantity: 1 }])
  const [patientId, setPatientId] = useState('')
  const [doctorId, setDoctorId] = useState('')
  const [paidUsd, setPaidUsd] = useState('0')
  const [paidSyp, setPaidSyp] = useState('0')
  const [status, setStatus] = useState('PAID')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    api.get('patients/').then((r) => setPatients(r.data))
    api.get('doctors/').then((r) => setDoctors(r.data))
    api.get('services/').then((r) => setServices(r.data))
  }, [])

  const suggested = useMemo(() => {
    let usd = 0
    let syp = 0
    for (const line of lines) {
      const s = services.find((x) => x.id === Number(line.service_id))
      if (s) {
        usd += Number(s.base_price_usd) * line.quantity
        syp += Number(s.base_price_syp) * line.quantity
      }
    }
    return { usd, syp }
  }, [lines, services])

  const selectedPatient = patients.find((p) => p.id === Number(patientId))

  async function submit(e) {
    e.preventDefault()
    setError('')
    setResult(null)
    try {
      const { data } = await api.post('invoices/checkout/', {
        patient_id: Number(patientId),
        doctor_id: Number(doctorId),
        services: lines
          .filter((l) => l.service_id)
          .map((l) => ({ service_id: Number(l.service_id), quantity: Number(l.quantity) })),
        paid_usd: paidUsd || '0',
        paid_syp: paidSyp || '0',
        payment_status: status,
        notes,
      })
      setResult(data)
      setLines([{ service_id: '', quantity: 1 }])
      setPaidUsd('0')
      setPaidSyp('0')
      setNotes('')
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <div>
      <h2>Checkout</h2>
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <label>
            Patient
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
              <option value="">— select —</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.phone})
                </option>
              ))}
            </select>
          </label>
          {selectedPatient?.allergy_warnings && (
            <div className="error">⚠️ Allergies: {selectedPatient.allergy_warnings}</div>
          )}
          <label>
            Doctor
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} required>
              <option value="">— select —</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <h4>Treatments</h4>
          {lines.map((line, i) => (
            <div className="row" key={i}>
              <select
                value={line.service_id}
                onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, service_id: e.target.value } : l)))}
              >
                <option value="">— service —</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (${s.base_price_usd} / {Number(s.base_price_syp).toLocaleString()} SYP)
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                style={{ width: 70 }}
                value={line.quantity}
                onChange={(e) => setLines(lines.map((l, j) => (j === i ? { ...l, quantity: e.target.value } : l)))}
              />
              {lines.length > 1 && (
                <button type="button" className="btn btn-ghost" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                  ✕
                </button>
              )}
            </div>
          ))}
          <button type="button" className="btn" onClick={() => setLines([...lines, { service_id: '', quantity: 1 }])}>
            + Add treatment
          </button>

          <p className="muted">
            List price: ${suggested.usd.toLocaleString()} / {suggested.syp.toLocaleString()} SYP — enter what was
            actually paid below (ledgers stay separate, no conversion).
          </p>
          <div className="row">
            <label>
              Paid USD
              <input type="number" step="0.01" min="0" value={paidUsd} onChange={(e) => setPaidUsd(e.target.value)} />
            </label>
            <label>
              Paid SYP
              <input type="number" step="0.01" min="0" value={paidSyp} onChange={(e) => setPaidSyp(e.target.value)} />
            </label>
            <label>
              Status
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="PAID">Paid</option>
                <option value="PARTIAL">Partial</option>
                <option value="UNPAID">Unpaid</option>
              </select>
            </label>
          </div>
          <label>
            Notes
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="btn btn-primary">Complete checkout</button>
        </form>

        <div className="card">
          <h3>Result</h3>
          {!result && <p className="muted">The invoice summary will appear here after checkout. Stock is deducted and the doctor's commission computed automatically.</p>}
          {result && (
            <div className="stack">
              <p>
                ✅ Invoice <strong>#{result.id}</strong> for <strong>{result.patient_name}</strong>
              </p>
              <table>
                <tbody>
                  <tr><td>Paid</td><td>${result.paid_usd}</td><td>{Number(result.paid_syp).toLocaleString()} SYP</td></tr>
                  <tr><td>Material cost</td><td>${result.material_cost_usd}</td><td>{Number(result.material_cost_syp).toLocaleString()} SYP</td></tr>
                  <tr><td>Doctor commission</td><td>${result.doctor_commission_usd}</td><td>{Number(result.doctor_commission_syp).toLocaleString()} SYP</td></tr>
                </tbody>
              </table>
              <p className="muted">Materials deducted: {result.materials.map((m) => `${m.quantity_used} × ${m.item_name}`).join(', ') || 'none'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
