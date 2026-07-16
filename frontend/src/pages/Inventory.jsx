import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

const UNITS = ['VIALS', 'ML', 'UNITS', 'PIECES']
const empty = { name: '', stock_quantity: '0', unit: 'UNITS', cost_price_usd: '0', cost_price_syp: '0', minimum_threshold: '0' }

export default function Inventory() {
  const [items, setItems] = useState([])
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')

  const load = () => api.get('inventory/').then((r) => setItems(r.data)).catch((e) => setError(errorText(e)))
  useEffect(() => { load() }, [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      if (editingId) await api.put(`inventory/${editingId}/`, form)
      else await api.post('inventory/', form)
      setForm(empty)
      setEditingId(null)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  return (
    <div>
      <h2>Inventory</h2>
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <h3>{editingId ? 'Edit item' : 'New item'}</h3>
          <label>Name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></label>
          <div className="row">
            <label>Stock<input type="number" step="0.01" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} /></label>
            <label>Unit
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                {UNITS.map((u) => <option key={u} value={u}>{u.toLowerCase()}</option>)}
              </select>
            </label>
          </div>
          <div className="row">
            <label>Cost USD<input type="number" step="0.01" value={form.cost_price_usd} onChange={(e) => setForm({ ...form, cost_price_usd: e.target.value })} /></label>
            <label>Cost SYP<input type="number" step="0.01" value={form.cost_price_syp} onChange={(e) => setForm({ ...form, cost_price_syp: e.target.value })} /></label>
          </div>
          <label>Minimum warning threshold<input type="number" step="0.01" value={form.minimum_threshold} onChange={(e) => setForm({ ...form, minimum_threshold: e.target.value })} /></label>
          {error && <div className="error">{error}</div>}
          <div className="row">
            <button className="btn btn-primary">{editingId ? 'Save' : 'Add item'}</button>
            {editingId && <button type="button" className="btn" onClick={() => { setEditingId(null); setForm(empty) }}>Cancel</button>}
          </div>
        </form>

        <div className="card">
          <table>
            <thead>
              <tr><th>Item</th><th>Stock</th><th>Cost USD</th><th>Cost SYP</th><th>Min</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className={i.is_low_stock ? 'row-warning' : ''}>
                  <td>{i.is_low_stock && '⚠️ '}{i.name}</td>
                  <td>{i.stock_quantity} {i.unit.toLowerCase()}</td>
                  <td>${i.cost_price_usd}</td>
                  <td>{Number(i.cost_price_syp).toLocaleString()}</td>
                  <td>{i.minimum_threshold}</td>
                  <td><button className="btn btn-ghost" onClick={() => { setEditingId(i.id); setForm(i) }}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
