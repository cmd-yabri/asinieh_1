import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

export default function WhatsApp() {
  const [patients, setPatients] = useState([])
  const [logs, setLogs] = useState([])
  const [type, setType] = useState('CARE_PLAN')
  const [patientId, setPatientId] = useState('')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')

  const loadLogs = () => api.get('whatsapp/logs/').then((r) => setLogs(r.data))
  useEffect(() => {
    api.get('patients/').then((r) => setPatients(r.data))
    loadLogs()
  }, [])

  async function submit(e) {
    e.preventDefault()
    setMsg('Sending…')
    const payload = { message_type: type, patient_id: Number(patientId) }
    if (type === 'CARE_PLAN') payload.care_plan = text
    else payload.text = text
    try {
      await api.post('whatsapp/send/', payload)
      setMsg('✅ Message sent.')
      setText('')
      loadLogs()
    } catch (err) {
      setMsg(`❌ ${errorText(err)}`)
      loadLogs()
    }
  }

  return (
    <div>
      <h2>WhatsApp</h2>
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <h3>Send message</h3>
          <label>Type
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="CARE_PLAN">Post-treatment care plan</option>
              <option value="CUSTOM">Custom message</option>
            </select>
          </label>
          <label>Patient
            <select value={patientId} onChange={(e) => setPatientId(e.target.value)} required>
              <option value="">— select —</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.phone})</option>)}
            </select>
          </label>
          <label>{type === 'CARE_PLAN' ? 'Care plan instructions' : 'Message'}
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} required />
          </label>
          {msg && <p>{msg}</p>}
          <button className="btn btn-primary">📲 Send via WhatsApp</button>
          <p className="muted">Sent through the local Evolution API container on the Admin PC.</p>
        </form>

        <div className="card">
          <h3>Recent messages</h3>
          <table>
            <thead>
              <tr><th>When</th><th>Phone</th><th>Type</th><th>OK</th></tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{new Date(l.created_at).toLocaleString()}</td>
                  <td>{l.phone}</td>
                  <td>{l.message_type}</td>
                  <td>{l.success ? '✅' : '❌'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
