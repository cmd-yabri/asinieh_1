import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

function money(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n.toLocaleString() : v
}

function FinanceTable({ title, data }) {
  if (!data) return null
  const rows = [
    ['Revenue', data.revenue_usd, data.revenue_syp],
    ['Material costs', data.material_cost_usd, data.material_cost_syp],
    ['Expenses', data.expenses_usd, data.expenses_syp],
    ['Doctor payouts', data.doctor_payouts_usd, data.doctor_payouts_syp],
    ['Net profit', data.net_profit_usd, data.net_profit_syp],
  ]
  return (
    <div className="card">
      <h3>{title}</h3>
      <p className="muted">
        {data.start} → {data.end}
      </p>
      <table>
        <thead>
          <tr>
            <th></th>
            <th>USD</th>
            <th>SYP</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, usd, syp]) => (
            <tr key={label} className={label === 'Net profit' ? 'row-strong' : ''}>
              <td>{label}</td>
              <td>${money(usd)}</td>
              <td>{money(syp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [backupMsg, setBackupMsg] = useState('')

  useEffect(() => {
    api
      .get('dashboard/analytics/')
      .then((res) => setData(res.data))
      .catch((err) => setError(errorText(err)))
  }, [])

  async function runBackup() {
    setBackupMsg('Running backup…')
    try {
      const { data } = await api.post('backup/run/')
      setBackupMsg(`✅ ${data.detail} (${data.file})`)
    } catch (err) {
      setBackupMsg(`❌ ${errorText(err)}`)
    }
  }

  if (error) return <div className="error">{error}</div>
  if (!data) return <p className="muted">Loading dashboard…</p>

  const daily = data.financials.daily

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Good day 🌿</h2>
          <p className="muted">Clinic overview for {data.today}</p>
        </div>
        <button className="btn" onClick={runBackup}>Backup database</button>
      </div>
      {backupMsg && <p>{backupMsg}</p>}

      <div className="stat-row">
        <div className="stat-tile tinted">
          <div className="stat-label">Revenue today · USD</div>
          <div className="stat-value">${money(daily.revenue_usd)}</div>
          <div className="stat-sub">net ${money(daily.net_profit_usd)}</div>
        </div>
        <div className="stat-tile tinted">
          <div className="stat-label">Revenue today · SYP</div>
          <div className="stat-value">{money(daily.revenue_syp)}</div>
          <div className="stat-sub">net {money(daily.net_profit_syp)}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Visits today</div>
          <div className="stat-value">{data.invoices_today}</div>
          <div className="stat-sub">{data.appointments_today.length} appointments booked</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Low stock</div>
          <div className="stat-value">{data.low_stock_items.length}</div>
          <div className="stat-sub">items below threshold</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3>Today's appointments</h3>
          {data.appointments_today.length === 0 && <p className="muted">No appointments today.</p>}
          <ul className="plain-list">
            {data.appointments_today.map((a) => (
              <li key={a.id}>
                <strong>{new Date(a.scheduled_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>{' '}
                {a.patient_name} — {a.service_name || 'Consultation'} with {a.doctor_name}
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h3>Stock alerts</h3>
          {data.low_stock_items.length === 0 && <p className="muted">All stock levels are healthy.</p>}
          <ul className="plain-list">
            {data.low_stock_items.map((i) => (
              <li key={i.id} className="warning">
                ⚠ {i.name}: {i.stock_quantity} {i.unit.toLowerCase()} left (min {i.minimum_threshold})
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid-3">
        <FinanceTable title="Today" data={data.financials.daily} />
        <FinanceTable title="This week" data={data.financials.weekly} />
        <FinanceTable title="This quarter" data={data.financials.quarterly} />
      </div>
    </div>
  )
}
