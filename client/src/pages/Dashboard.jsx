import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react'
import api from '../lib/api.js'
import { useAuth } from '../context/AuthContext.jsx'
import StatusBadge from '../components/StatusBadge.jsx'
import Spinner from '../components/Spinner.jsx'
import Toast from '../components/Toast.jsx'

const statuses = ['Pending', 'Matched', 'Picked Up', 'Delivered']
const roleHeading = {
  donor: ['Donation overview', 'Your surplus food, accounted for.', 'Review posted donations and follow each handoff through delivery.'],
  ngo: ['Partner queue', 'Food available to recover.', 'Review unclaimed offers and coordinate the next handoff.'],
  rider: ['Delivery queue', 'Your assigned pickups.', 'Confirm collection and delivery as each handoff is completed.'],
  admin: ['Operations overview', 'Recovery network activity.', 'Monitor donations and coordinate active handoffs across partners.'],
}
const dateLabel = value => value ? new Date(value).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'
const dateTimeInput = value => {
  if (!value) return ''
  const date = new Date(value)
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset())
  return date.toISOString().slice(0, 16)
}

export default function Dashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const { currentUser } = useAuth()
  const [donations, setDonations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All statuses')
  const [toast, setToast] = useState(location.state?.notice ? { message: location.state.notice, type: 'success' } : null)
  const [editRow, setEditRow] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [users, setUsers] = useState([])

  const fetchDonations = useCallback(async () => {
    setLoading(true); setError('')
    try {
      const { data } = await api.get('/api/donations', { params: { role: currentUser.role, user_id: currentUser.id } })
      setDonations(data)
    } catch (err) {
      setError(err.response?.data?.error || 'Could not connect to the Foodloop API. Check that the server and PostgreSQL are running.')
    } finally { setLoading(false) }
  }, [currentUser.id, currentUser.role])

  useEffect(() => { fetchDonations() }, [fetchDonations])
  useEffect(() => {
    if (currentUser.role === 'admin') api.get('/api/users').then(({ data }) => setUsers(data)).catch(() => setUsers([]))
  }, [currentUser.role])

  const visible = useMemo(() => donations.filter(d => {
    const matchesSearch = `${d.food_name} ${d.donor_name || ''} ${d.assigned_ngo_name || ''} ${d.assigned_rider_name || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (statusFilter === 'All statuses' || d.status === statusFilter)
  }), [donations, search, statusFilter])
  const meals = donations.reduce((sum, d) => sum + Number(d.quantity || 0), 0)
  const pending = donations.filter(d => d.status === 'Pending').length
  const moving = donations.filter(d => ['Matched', 'Picked Up'].includes(d.status)).length
  const delivered = donations.filter(d => d.status === 'Delivered').length
  const [heading, title, subtitle] = roleHeading[currentUser.role] || roleHeading.donor

  async function removeDonation(donation) {
    if (!window.confirm(`Delete the ${donation.food_name} donation? This cannot be undone.`)) return
    setBusyId(donation.id)
    try {
      await api.delete(`/api/donations/${donation.id}`)
      setDonations(items => items.filter(item => item.id !== donation.id))
      setToast({ message: 'Donation deleted.', type: 'success' })
    } catch (err) { setToast({ message: err.response?.data?.error || 'Delete failed.', type: 'error' }) }
    finally { setBusyId(null) }
  }

  async function setStatus(donation, status, extra = {}) {
    setBusyId(donation.id)
    try {
      await api.patch(`/api/donations/${donation.id}/status`, { status, ...extra })
      await fetchDonations()
      setToast({ message: `Donation moved to ${status.toLowerCase()}.`, type: 'success' })
    } catch (err) { setToast({ message: err.response?.data?.error || 'Status update failed.', type: 'error' }) }
    finally { setBusyId(null) }
  }

  async function saveEdit(event) {
    event.preventDefault(); setSaving(true)
    try {
      const payload = {
        food_name: editRow.food_name.trim(), quantity: Number(editRow.quantity),
        prepared_time: editRow.prepared_time,
        ...(currentUser.role === 'admin' ? {
          status: editRow.status,
          assigned_ngo: editRow.assigned_ngo || null,
          assigned_rider: editRow.assigned_rider || null,
        } : {}),
      }
      await api.put(`/api/donations/${editRow.id}`, payload)
      setEditRow(null); setToast({ message: 'Donation details saved.', type: 'success' }); await fetchDonations()
    } catch (err) { setToast({ message: err.response?.data?.error || 'Could not save changes.', type: 'error' }) }
    finally { setSaving(false) }
  }

  const canPost = currentUser.role === 'donor'
  const canManage = ['donor', 'admin'].includes(currentUser.role)

  return <div className="page-shell">
    <section className="page-heading">
      <div><p className="eyebrow">{heading}</p><h1 className="page-title">{title}</h1><p className="page-subtitle">{subtitle}</p></div>
      {canPost && <button className="button button-primary" onClick={() => navigate('/post')}><Plus size={15} /> Create donation</button>}
    </section>

    <section className="stat-grid" aria-label="Donation summary">
      <Stat label="Meals listed" value={meals.toLocaleString()} note="Across visible donations" />
      <Stat label="Awaiting a match" value={pending} note="Ready for an NGO partner" />
      <Stat label="In handoff" value={moving} note="Matched or out for pickup" />
      <Stat label="Delivered" value={delivered} note="Completed handoffs" />
    </section>

    <section className="surface overflow-hidden">
      <div className="toolbar">
        <div><h2 className="toolbar-title">Donations</h2><p className="toolbar-meta">{visible.length} {visible.length === 1 ? 'record' : 'records'} in this workspace</p></div>
        <div className="toolbar-controls">
          <label className="search-wrap"><Search className="search-icon" size={14} /><input className="search-input" aria-label="Search donations" placeholder="Search food or partner" value={search} onChange={e => setSearch(e.target.value)} /></label>
          <select className="filter-select" aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
            <option>All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}
          </select>
          <button className="button" onClick={fetchDonations} disabled={loading} aria-label="Refresh donations"><RefreshCw size={14} /> Refresh</button>
        </div>
      </div>
      {error && <div className="alert-box" role="alert">{error}</div>}
      {loading ? <div className="empty-state"><Spinner /></div> : visible.length === 0 ? <div className="empty-state"><strong>{donations.length ? 'No matching donations' : 'Nothing here yet'}</strong>{donations.length ? 'Try a different search or status filter.' : currentUser.role === 'ngo' ? 'New unclaimed food offers will appear in this queue.' : currentUser.role === 'rider' ? 'Your assigned deliveries will appear here.' : 'Create a donation to start a recovery handoff.'}</div> :
        <div className="table-scroll"><table className="data-table"><thead><tr>
          <th>Food offer</th><th>Quantity</th>{currentUser.role !== 'donor' && <th>Donor</th>}{currentUser.role !== 'ngo' && <th>NGO</th>}{currentUser.role !== 'rider' && <th>Rider</th>}<th>Status</th><th>Prepared</th><th aria-label="Actions" />
        </tr></thead><tbody>{visible.map(d => <tr key={d.id}>
          <td className="food-cell"><button className="hover:underline" onClick={() => navigate(`/track/${d.id}`)}>{d.food_name}</button><span className="block pt-1 id-cell">FL-{String(d.id).padStart(4, '0')}</span></td>
          <td>{Number(d.quantity).toLocaleString()} portions</td>
          {currentUser.role !== 'donor' && <td>{d.donor_name || '—'}</td>}
          {currentUser.role !== 'ngo' && <td>{d.assigned_ngo_name || 'Unassigned'}</td>}
          {currentUser.role !== 'rider' && <td>{d.assigned_rider_name || 'Unassigned'}</td>}
          <td><StatusBadge status={d.status} /></td><td>{dateLabel(d.prepared_time)}</td>
          <td><div className="flex items-center justify-end gap-1.5">
            {currentUser.role === 'ngo' && d.status === 'Pending' && <button className="button button-primary button-quiet" disabled={busyId === d.id} onClick={() => setStatus(d, 'Matched', { assigned_ngo: currentUser.id })}>{busyId === d.id ? 'Saving…' : 'Accept offer'}</button>}
            {currentUser.role === 'rider' && d.status === 'Matched' && <button className="button button-primary button-quiet" disabled={busyId === d.id} onClick={() => setStatus(d, 'Picked Up')}>{busyId === d.id ? 'Saving…' : 'Confirm pickup'}</button>}
            {currentUser.role === 'rider' && d.status === 'Picked Up' && <button className="button button-primary button-quiet" disabled={busyId === d.id} onClick={() => setStatus(d, 'Delivered')}>{busyId === d.id ? 'Saving…' : 'Confirm delivery'}</button>}
            <button className="button button-quiet" title="Track handoff" onClick={() => navigate(`/track/${d.id}`)}><ArrowRight size={14} /></button>
            {canManage && <button className="button button-quiet" title="Edit donation" onClick={() => setEditRow({ ...d, prepared_time: dateTimeInput(d.prepared_time) })}><Pencil size={13} /></button>}
            {canManage && <button className="button button-quiet button-danger" title="Delete donation" disabled={busyId === d.id} onClick={() => removeDonation(d)}><Trash2 size={13} /></button>}
          </div></td>
        </tr>)}</tbody></table></div>}
    </section>

    {editRow && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4" onMouseDown={e => { if (e.target === e.currentTarget) setEditRow(null) }}>
      <section className="surface w-full max-w-xl p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="edit-title">
        <div className="mb-5 flex items-start justify-between"><div><p className="eyebrow">Donation FL-{String(editRow.id).padStart(4, '0')}</p><h2 id="edit-title" className="text-lg font-semibold text-slate-800">Edit donation</h2></div><button className="button button-quiet" onClick={() => setEditRow(null)} aria-label="Close dialog"><X size={15} /></button></div>
        <form onSubmit={saveEdit}>
          <div className="form-fields">
            <label className="form-field-wide"><span className="field-label">Food offer</span><input className="field-input" required maxLength="200" value={editRow.food_name} onChange={e => setEditRow(row => ({ ...row, food_name: e.target.value }))} /></label>
            <label><span className="field-label">Portions</span><input className="field-input" type="number" min="1" required value={editRow.quantity} onChange={e => setEditRow(row => ({ ...row, quantity: e.target.value }))} /></label>
            <label><span className="field-label">Prepared time</span><input className="field-input" type="datetime-local" required value={editRow.prepared_time} onChange={e => setEditRow(row => ({ ...row, prepared_time: e.target.value }))} /></label>
            {currentUser.role === 'admin' && <>
              <label><span className="field-label">Delivery status</span><select className="field-input" value={editRow.status} onChange={e => setEditRow(row => ({ ...row, status: e.target.value }))}>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
              <label><span className="field-label">NGO partner</span><select className="field-input" value={editRow.assigned_ngo || ''} onChange={e => setEditRow(row => ({ ...row, assigned_ngo: e.target.value ? Number(e.target.value) : null }))}><option value="">Unassigned</option>{users.filter(user => user.role === 'ngo').map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
              <label><span className="field-label">Delivery rider</span><select className="field-input" value={editRow.assigned_rider || ''} onChange={e => setEditRow(row => ({ ...row, assigned_rider: e.target.value ? Number(e.target.value) : null }))}><option value="">Unassigned</option>{users.filter(user => user.role === 'rider').map(user => <option key={user.id} value={user.id}>{user.name}</option>)}</select></label>
            </>}
          </div>
          <div className="form-actions"><button type="button" className="button" onClick={() => setEditRow(null)}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div>
        </form>
      </section>
    </div>}
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
  </div>
}

function Stat({ label, value, note }) {
  return <article className="surface stat-card"><p className="stat-label">{label}</p><p className="stat-value">{value}</p><p className="stat-note">{note}</p></article>
}
