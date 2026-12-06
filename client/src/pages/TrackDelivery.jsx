import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Clock3, PackageCheck, RefreshCw, Truck } from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Toast from '../components/Toast.jsx'

const stages = [
  { status: 'Pending', title: 'Offer published', detail: 'The donor added this food offer to the recovery queue.' },
  { status: 'Matched', title: 'Partner accepted', detail: 'An NGO partner has taken responsibility for the offer.' },
  { status: 'Picked Up', title: 'Food collected', detail: 'The assigned rider has confirmed pickup.' },
  { status: 'Delivered', title: 'Handoff completed', detail: 'The food has been delivered to the receiving partner.' },
]
const formatDate = date => date ? new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'

export default function TrackDelivery() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const [donation, setDonation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    try { setDonation((await api.get(`/api/donations/${id}`)).data) }
    catch (err) { setDonation(null); setError(err.response?.data?.error || 'Could not load this donation.') }
    finally { setLoading(false) }
  }, [id])
  useEffect(() => { load() }, [load])

  if (loading) return <div className="page-shell"><div className="empty-state">Loading delivery details…</div></div>
  if (error || !donation) return <div className="page-shell"><div className="alert-box mx-0">{error || 'Donation not found.'}</div><button className="button" onClick={() => navigate('/dashboard')}><ArrowLeft size={14} /> Back to overview</button></div>

  const currentStep = stages.findIndex(stage => stage.status === donation.status)
  const action = currentUser.role === 'ngo' && donation.status === 'Pending' && !donation.assigned_ngo
    ? { status: 'Matched', label: 'Accept this offer', payload: { assigned_ngo: currentUser.id } }
    : currentUser.role === 'rider' && donation.assigned_rider === currentUser.id && donation.status === 'Matched'
      ? { status: 'Picked Up', label: 'Confirm food pickup' }
      : currentUser.role === 'rider' && donation.assigned_rider === currentUser.id && donation.status === 'Picked Up'
        ? { status: 'Delivered', label: 'Confirm delivery' }
        : currentUser.role === 'admin' && currentStep >= 0 && currentStep < stages.length - 1
          ? { status: stages[currentStep + 1].status, label: `Move to ${stages[currentStep + 1].status}` }
          : null

  async function advance() {
    if (!action) return
    setBusy(true)
    try {
      const { data } = await api.patch(`/api/donations/${donation.id}/status`, { status: action.status, ...action.payload })
      setDonation(previous => ({ ...previous, ...data }))
      await load()
      setToast({ message: `Handoff updated to ${action.status}.`, type: 'success' })
    } catch (err) { setToast({ message: err.response?.data?.error || 'Could not update this handoff.', type: 'error' }) }
    finally { setBusy(false) }
  }

  const Icon = currentStep >= 2 ? Truck : currentStep === 1 ? PackageCheck : Clock3
  return <div className="page-shell">
    <section className="page-heading">
      <div><p className="eyebrow">Delivery record · FL-{String(donation.id).padStart(4, '0')}</p><h1 className="page-title">{donation.food_name}</h1><p className="page-subtitle">Review the offer details and the current handoff stage.</p></div>
      <button className="button" onClick={() => navigate('/dashboard')}><ArrowLeft size={14} /> Overview</button>
    </section>
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
      <section className="surface p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4"><div><p className="eyebrow">Current status</p><StatusBadge status={donation.status} /></div><button className="button button-quiet" onClick={load} aria-label="Refresh record"><RefreshCw size={14} /></button></div>
        <ol className="timeline">{stages.map((stage, index) => {
          const done = currentStep >= index
          return <li className="timeline-step" key={stage.status}>
            <div className="timeline-marker"><span className={`timeline-icon ${done ? 'done' : ''}`}>{done ? <Check size={13} /> : <span className="text-[9px]">{index + 1}</span>}</span>{index < stages.length - 1 && <span className={`timeline-line ${currentStep > index ? 'done' : ''}`} />}</div>
            <div className="timeline-copy"><h3>{stage.title}{currentStep === index ? <span className="ml-2 font-normal text-emerald-700">· Current</span> : ''}</h3><p>{stage.detail}</p></div>
          </li>
        })}</ol>
        {action && <button className="button button-primary mt-1" onClick={advance} disabled={busy}><Icon size={15} />{busy ? 'Updating…' : action.label}</button>}
        {donation.status === 'Delivered' && <p className="mt-3 text-xs text-slate-500">This handoff is complete.</p>}
      </section>
      <section className="surface p-5 sm:p-6">
        <p className="eyebrow">Offer details</p>
        <dl className="divide-y divide-slate-100">
          <Detail label="Portions" value={`${Number(donation.quantity).toLocaleString()} servings`} />
          <Detail label="Donor" value={donation.donor_name || '—'} />
          <Detail label="Receiving NGO" value={donation.assigned_ngo_name || 'Awaiting acceptance'} />
          <Detail label="Delivery rider" value={donation.assigned_rider_name || 'Awaiting assignment'} />
          <Detail label="Prepared" value={formatDate(donation.prepared_time)} />
          <Detail label="Listed" value={formatDate(donation.created_at)} />
        </dl>
      </section>
    </div>
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
  </div>
}

function Detail({ label, value }) {
  return <div className="flex items-start justify-between gap-4 py-3"><dt className="text-xs text-slate-500">{label}</dt><dd className="m-0 text-right text-xs font-medium text-slate-700">{value}</dd></div>
}
