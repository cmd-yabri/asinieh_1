import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

const empty = { patient: '', doctor: '', service: '', scheduled_at: '', notes: '' }

export default function Appointments() {
  const [appointments, setAppointments] = useState([])
  const [patients, setPatients] = useState([])
  const [doctors, setDoctors] = useState([])
  const [services, setServices] = useState([])
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  const load = () =>
    api.get('appointments/', { params: { date } }).then((r) => setAppointments(r.data)).catch((e) => setError(errorText(e)))

  useEffect(() => { load() }, [date])
  useEffect(() => {
    api.get('patients/').then((r) => setPatients(r.data))
    api.get('doctors/').then((r) => setDoctors(r.data))
    api.get('services/').then((r) => setServices(r.data))
  }, [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('appointments/', { ...form, service: form.service || null })
      setForm(empty)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function setStatus(appt, status) {
    await api.put(`appointments/${appt.id}/`, { status })
    load()
  }

  async function remind(appt) {
    setMsg('Sending reminder…')
    try {
      await api.post('whatsapp/send/', {
        message_type: 'REMINDER',
        patient_id: appt.patient,
        when: new Date(appt.scheduled_at).toLocaleString(),
        service_name: appt.service_name,
      })
      setMsg(`✅ Reminder sent to ${appt.patient_name}.`)
    } catch (err) {
      setMsg(`❌ ${errorText(err)}`)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Appointments</h2>
        <label className="row">Day <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      {msg && <p>{msg}</p>}
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <h3>New appointment</h3>
          <label>Patient
            <select value={form.patient} onChange={(e) => setForm({ ...form, patient: e.target.value })} required>
              <option value="">— select —</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </select>
          </label>
          <label>Doctor
            <select value={form.doctor} onChange={(e) => setForm({ ...form, doctor: e.target.value })} required>
              <option value="">— select —</option>
              {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <label>Service (optional)
            <select value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>
              <option value="">— none —</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Date & time
            <input type="datetime-local" value={form.scheduled_at} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} required />
          </label>
          <label>Notes<textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
          {error && <div className="error">{error}</div>}
          <button className="btn btn-primary">Book</button>
        </form>

        <div className="card">
          <table>
            <thead>
              <tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Service</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                  <td>{a.patient_name}</td>
                  <td>{a.doctor_name}</td>
                  <td>{a.service_name || '—'}</td>
                  <td><span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span></td>
                  <td className="row">
                    <button className="btn btn-ghost" onClick={() => remind(a)}>📲 Remind</button>
                    {a.status === 'SCHEDULED' && (
                      <>
                        <button className="btn btn-ghost" onClick={() => setStatus(a, 'COMPLETED')}>✓</button>
                        <button className="btn btn-ghost" onClick={() => setStatus(a, 'CANCELLED')}>✕</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
