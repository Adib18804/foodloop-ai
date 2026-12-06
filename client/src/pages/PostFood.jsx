import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, PackagePlus } from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'

function localDateTime() {
  const date = new Date()
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function PostFood() {
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const [form, setForm] = useState({ food_name: '', quantity: '', prepared_time: localDateTime() })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = key => event => setForm(value => ({ ...value, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await api.post('/api/donations', {
        food_name: form.food_name.trim(), quantity: Number(form.quantity), prepared_time: form.prepared_time,
      })
      navigate('/dashboard', { state: { notice: 'Donation published to the recovery queue.' } })
    } catch (err) {
      setError(err.response?.data?.error || 'The donation could not be saved. Check your connection and try again.')
    } finally { setBusy(false) }
  }

  if (currentUser.role !== 'donor') return <div className="page-shell"><section className="surface empty-state"><strong>Donor access required</strong>Switch to a donor workspace to publish a food offer.</section></div>

  return <div className="page-shell">
    <section className="page-heading">
      <div><p className="eyebrow">Create offer · {currentUser.name}</p><h1 className="page-title">Publish surplus food</h1><p className="page-subtitle">Add the details a partner needs to decide whether they can collect this food.</p></div>
      <button className="button" onClick={() => navigate('/dashboard')}><ArrowLeft size={14} /> Back to overview</button>
    </section>
    <div className="form-layout">
      <section className="surface form-card">
        <form onSubmit={submit}>
          <div className="form-fields">
            <label className="form-field-wide"><span className="field-label">Food description</span><input className="field-input" name="food_name" required maxLength="200" autoFocus placeholder="e.g. Vegetable rice and lentils" value={form.food_name} onChange={set('food_name')} /></label>
            <label><span className="field-label">Available portions</span><input className="field-input" type="number" name="quantity" min="1" max="100000" step="1" required placeholder="Number of servings" value={form.quantity} onChange={set('quantity')} /></label>
            <label><span className="field-label">Prepared at</span><input className="field-input" type="datetime-local" name="prepared_time" required value={form.prepared_time} onChange={set('prepared_time')} /></label>
          </div>
          {error && <div className="alert-box mx-0 mt-5" role="alert">{error}</div>}
          <div className="form-actions"><button type="button" className="button" onClick={() => navigate('/dashboard')}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}><PackagePlus size={15} />{busy ? 'Publishing…' : 'Publish offer'}</button></div>
        </form>
      </section>
      <aside className="surface form-aside">
        <h2>What happens next</h2>
        <p>Your offer is added to the shared queue. An NGO partner can accept it, then an assigned rider can confirm pickup and delivery. You can follow progress from the overview.</p>
      </aside>
    </div>
  </div>
}
