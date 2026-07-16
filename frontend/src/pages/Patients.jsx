import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

const TIER_LABELS = { BRONZE: '🥉 Bronze', SILVER: '🥈 Silver', GOLD: '🥇 Gold', ELITE: '👑 VIP Elite' }

const emptyForm = { full_name: '', phone: '+963', medical_history: '', allergy_warnings: '' }

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  function load(q = '') {
    api
      .get('patients/', { params: q ? { search: q } : {} })
      .then((res) => setPatients(res.data))
      .catch((err) => setError(errorText(err)))
  }

  useEffect(() => load(), [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      if (editingId) await api.put(`patients/${editingId}/`, form)
      else await api.post('patients/', form)
      setForm(emptyForm)
      setEditingId(null)
      load(search)
    } catch (err) {
      setError(errorText(err))
    }
  }

  function startEdit(p) {
    setEditingId(p.id)
    setForm({
      full_name: p.full_name,
      phone: p.phone,
      medical_history: p.medical_history,
      allergy_warnings: p.allergy_warnings,
    })
  }

  return (
    <div>
      <h2>Patients</h2>
      <div className="grid-side">
        <div className="card">
          <h3>{editingId ? 'Edit patient' : 'New patient'}</h3>
          <form onSubmit={submit} className="stack">
            <label>
              Full name
              <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
            </label>
            <label>
              Phone (with country code)
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </label>
            <label>
              Medical history
              <textarea value={form.medical_history} onChange={(e) => setForm({ ...form, medical_history: e.target.value })} rows={3} />
            </label>
            <label>
              Allergy warnings
              <textarea value={form.allergy_warnings} onChange={(e) => setForm({ ...form, allergy_warnings: e.target.value })} rows={2} />
            </label>
            {error && <div className="error">{error}</div>}
            <div className="row">
              <button className="btn btn-primary">{editingId ? 'Save changes' : 'Add patient'}</button>
              {editingId && (
                <button type="button" className="btn" onClick={() => { setEditingId(null); setForm(emptyForm) }}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="card">
          <div className="row">
            <input
              placeholder="Search by name or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className="btn" onClick={() => load(search)}>Search</button>
          </div>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone</th>
                <th>Tier</th>
                <th>Lifetime USD</th>
                <th>Lifetime SYP</th>
                <th>Allergies</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id}>
                  <td>{p.full_name}</td>
                  <td>{p.phone}</td>
                  <td>{TIER_LABELS[p.vip_tier] || p.vip_tier}</td>
                  <td>${Number(p.total_paid_usd).toLocaleString()}</td>
                  <td>{Number(p.total_paid_syp).toLocaleString()}</td>
                  <td className="warning">{p.allergy_warnings}</td>
                  <td>
                    <button className="btn btn-ghost" onClick={() => startEdit(p)}>Edit</button>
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
