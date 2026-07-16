import { useEffect, useState } from 'react'
import api, { errorText } from '../api.js'

export default function Invoices() {
  const [invoices, setInvoices] = useState([])
  const [date, setDate] = useState('')
  const [error, setError] = useState('')
  const [sendMsg, setSendMsg] = useState('')

  function load() {
    api
      .get('invoices/', { params: date ? { date } : {} })
      .then((r) => setInvoices(r.data))
      .catch((e) => setError(errorText(e)))
  }
  useEffect(() => { load() }, [date])

  async function sendInvoice(inv) {
    setSendMsg(`Sending invoice #${inv.id} via WhatsApp…`)
    try {
      await api.post('whatsapp/send/', { message_type: 'INVOICE', invoice_id: inv.id })
      setSendMsg(`✅ Invoice #${inv.id} sent to ${inv.patient_name}.`)
    } catch (err) {
      setSendMsg(`❌ ${errorText(err)}`)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Invoices</h2>
        <label className="row">
          Filter by date <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      {error && <div className="error">{error}</div>}
      {sendMsg && <p>{sendMsg}</p>}
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Date</th><th>Patient</th><th>Doctor</th><th>Services</th>
              <th>Paid USD</th><th>Paid SYP</th><th>Commission</th><th>Status</th><th></th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.id}</td>
                <td>{new Date(inv.created_at).toLocaleString()}</td>
                <td>{inv.patient_name}</td>
                <td>{inv.doctor_name}</td>
                <td className="muted">{inv.services.map((s) => `${s.quantity}× ${s.service_name}`).join(', ')}</td>
                <td>${inv.paid_usd}</td>
                <td>{Number(inv.paid_syp).toLocaleString()}</td>
                <td>${inv.doctor_commission_usd} / {Number(inv.doctor_commission_syp).toLocaleString()} SYP</td>
                <td><span className={`badge badge-${inv.payment_status.toLowerCase()}`}>{inv.payment_status}</span></td>
                <td><button className="btn btn-ghost" onClick={() => sendInvoice(inv)}>📲 Send</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
