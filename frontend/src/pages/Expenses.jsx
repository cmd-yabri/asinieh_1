import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

const CATEGORIES = [
  ['RENT', 'Rent'],
  ['UTILITIES', 'Utilities'],
  ['SALARY', 'Salary'],
  ['MATERIALS', 'Material Purchases'],
  ['OTHER', 'Others'],
]
const empty = { category: 'OTHER', amount_usd: '0', amount_syp: '0', description: '', date: new Date().toISOString().slice(0, 10) }

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [form, setForm] = useState(empty)
  const [error, setError] = useState('')

  const load = () => api.get('expenses/').then((r) => setExpenses(r.data)).catch((e) => setError(errorText(e)))
  useEffect(() => { load() }, [])

  async function submit(e) {
    e.preventDefault()
    setError('')
    try {
      await api.post('expenses/', form)
      setForm(empty)
      load()
    } catch (err) {
      setError(errorText(err))
    }
  }

  async function remove(id) {
    await api.delete(`expenses/${id}/`)
    load()
  }

  return (
    <div>
      <h2>Expenses</h2>
      <div className="grid-side">
        <form className="card stack" onSubmit={submit}>
          <h3>New expense</h3>
          <label>Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <div className="row">
            <label>Amount USD<input type="number" step="0.01" min="0" value={form.amount_usd} onChange={(e) => setForm({ ...form, amount_usd: e.target.value })} /></label>
            <label>Amount SYP<input type="number" step="0.01" min="0" value={form.amount_syp} onChange={(e) => setForm({ ...form, amount_syp: e.target.value })} /></label>
          </div>
          <label>Date<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required /></label>
          <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          {error && <div className="error">{error}</div>}
          <button className="btn btn-primary">Add expense</button>
        </form>

        <div className="card">
          <table>
            <thead>
              <tr><th>Date</th><th>Category</th><th>USD</th><th>SYP</th><th>Description</th><th></th></tr>
            </thead>
            <tbody>
              {expenses.map((x) => (
                <tr key={x.id}>
                  <td>{x.date}</td>
                  <td>{CATEGORIES.find(([v]) => v === x.category)?.[1] || x.category}</td>
                  <td>${Number(x.amount_usd).toLocaleString()}</td>
                  <td>{Number(x.amount_syp).toLocaleString()}</td>
                  <td>{x.description}</td>
                  <td><button className="btn btn-ghost" onClick={() => remove(x.id)}>🗑</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
