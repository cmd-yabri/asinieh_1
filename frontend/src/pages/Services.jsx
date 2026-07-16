import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

const empty = { name: '', base_price_usd: '0', base_price_syp: '0', service_materials: [] }

export default function Services() {
  const [services, setServices] = useState([])
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  const load = () => api.get('services/').then((r) => setServices(r.data)).catch((e) => setError(errorText(e)))
  useEffect(() => {
    load()
    api.get('inventory/').then((r) => setItems(r.data))
  }, [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    const payload = {
      ...form,
      service_materials: form.service_materials
        .filter((m) => m.inventory_item)
        .map((m) => ({ inventory_item: Number(m.inventory_item), quantity_used: m.quantity_used })),
    }
    try {
      if (editingId) await api.put(`services/${editingId}/`, payload)
      else await api.post('services/', payload)
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  function startEdit(s) {
    setEditingId(s.id)
    setForm({
      name: s.name,
      base_price_usd: s.base_price_usd,
      base_price_syp: s.base_price_syp,
      service_materials: s.service_materials.map((m) => ({
        inventory_item: m.inventory_item,
        quantity_used: m.quantity_used,
      })),
    })
  }

  const setMat = (i, patch) =>
    setForm({
      ...form,
      service_materials: form.service_materials.map((m, j) => (j === i ? { ...m, ...patch } : m)),
    })

  return (
    <div>
      <h2>Services (Treatments)</h2>
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <h3>{editingId ? 'Edit service' : 'New service'}</h3>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <div className="row">
            <label>Price USD<input type="number" step="0.01" value={form.base_price_usd} onChange={(e) => setForm({ ...form, base_price_usd: e.target.value })} /></label>
            <label>Price SYP<input type="number" step="0.01" value={form.base_price_syp} onChange={(e) => setForm({ ...form, base_price_syp: e.target.value })} /></label>
          </div>
          <h4>Default materials per treatment</h4>
          {form.service_materials.map((m, i) => (
            <div className="row" key={i}>
              <select value={m.inventory_item} onChange={(e) => setMat(i, { inventory_item: e.target.value })}>
                <option value="">— item —</option>
                {items.map((it) => (
                  <option key={it.id} value={it.id}>{it.name} ({it.unit.toLowerCase()})</option>
                ))}
              </select>
              <input type="number" step="0.01" style={{ width: 90 }} value={m.quantity_used} onChange={(e) => setMat(i, { quantity_used: e.target.value })} />
              <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...form, service_materials: form.service_materials.filter((_, j) => j !== i) })}>✕</button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => setForm({ ...form, service_materials: [...form.service_materials, { inventory_item: '', quantity_used: '1' }] })}>
            + Add material
          </button>
          {error && <div className="error">{error}</div>}
          <div className="row">
            <button className="btn btn-primary">{editingId ? 'Save' : 'Add service'}</button>
            {editingId && <button type="button" className="btn" onClick={() => { setEditingId(null); setForm(empty) }}>Cancel</button>}
          </div>
        </form>

        <div className="card">
          <table>
            <thead>
              <tr><th>Service</th><th>USD</th><th>SYP</th><th>Materials</th><th></th></tr>
            </thead>
            <tbody>
              {services.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>${s.base_price_usd}</td>
                  <td>{Number(s.base_price_syp).toLocaleString()}</td>
                  <td className="muted">
                    {s.service_materials.map((m) => `${m.quantity_used} × ${m.inventory_item_name}`).join(', ') || '—'}
                  </td>
                  <td><button className="btn btn-ghost" onClick={() => startEdit(s)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
