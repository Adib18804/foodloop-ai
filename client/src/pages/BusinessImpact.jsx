import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, BadgeCheck, Building2, CircleDollarSign, HeartHandshake, Leaf, RefreshCw, Users } from 'lucide-react'
import api from '../lib/api.js'

const initialImpact = { completed_deliveries: 0, portions_delivered: 0, active_donors: 0, partner_ngos: 0, active_riders: 0 }
const number = value => Number(value || 0).toLocaleString()

export default function BusinessImpact() {
  const [impact, setImpact] = useState(initialImpact)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [portions, setPortions] = useState(100)
  const [riderFee, setRiderFee] = useState(200)

  async function loadImpact() {
    setLoading(true); setError('')
    try { setImpact((await api.get('/api/impact')).data) }
    catch (err) { setError(err.response?.data?.error || 'Impact metrics are temporarily unavailable.') }
    finally { setLoading(false) }
  }
  useEffect(() => { loadImpact() }, [])

  const costPerMeal = useMemo(() => portions > 0 ? riderFee / portions : 0, [riderFee, portions])
  const estimatedRiderFunding = Number(impact.completed_deliveries) * Number(riderFee)

  return <div className="page-shell">
    <section className="page-heading">
      <div><p className="eyebrow">Business model & impact</p><h1 className="page-title">A sustainable loop for surplus food.</h1><p className="page-subtitle">Free for donors to share food. Partner funded for delivery. Measured with verified handoff records.</p></div>
      <button className="button" onClick={loadImpact} disabled={loading}><RefreshCw size={14} /> Refresh impact</button>
    </section>

    <section className="impact-metrics" aria-label="Verified Foodloop impact">
      <Metric icon={Leaf} label="Portions delivered" value={number(impact.portions_delivered)} note="Recorded on delivered offers" />
      <Metric icon={BadgeCheck} label="Completed deliveries" value={number(impact.completed_deliveries)} note="Status confirmed in Foodloop" />
      <Metric icon={Users} label="Active donors" value={number(impact.active_donors)} note="With a donation record" />
      <Metric icon={Building2} label="NGO partners" value={number(impact.partner_ngos)} note="With an assigned donation" />
      <Metric icon={Users} label="Active riders" value={number(impact.active_riders)} note="With an assigned delivery" />
    </section>
    {error && <div className="alert-box mx-0 mb-4" role="alert">{error}</div>}
    {loading && <p className="business-loading">Refreshing impact records…</p>}

    <section className="business-section">
      <div className="business-section-heading"><div><p className="eyebrow">Funding model</p><h2>One free loop. Two sustainability paths.</h2></div><span className="business-tag">Pilot proposal</span></div>
      <div className="funding-cards">
        <article className="surface funding-card">
          <div className="funding-card-icon"><HeartHandshake size={17} /></div>
          <p className="funding-kicker">Revenue path 01</p><h3>Premium donor reports</h3>
          <p>Donating surplus stays free. Event halls can opt into a proposed premium plan for advanced CSR reports and branded impact certificates.</p>
          <div className="plan-price"><strong>BDT 500</strong><span>/ month · illustrative price</span></div>
          <div className="funding-footnote">Proposed pilot pricing; subscriptions are not billed in this prototype.</div>
        </article>
        <article className="surface funding-card">
          <div className="funding-card-icon"><CircleDollarSign size={17} /></div>
          <p className="funding-kicker">Revenue path 02</p><h3>CSR route sponsorship</h3>
          <p>Corporate partners sponsor defined pickup routes. Verified reports show completed handoffs, portions delivered, participating partners, and the estimated rider funding behind each route.</p>
          <div className="route-example"><span className="route-point" /><span className="route-line" /><span className="route-point route-point-end" /><span className="route-label-start">Donor pickup</span><span className="route-label-end">NGO delivery</span></div>
          <div className="funding-footnote">Sponsorship tiers and live payment collection are proposed, not enabled.</div>
        </article>
      </div>
    </section>

    <section className="business-grid">
      <article className="surface operating-card">
        <p className="eyebrow">How funding moves</p><h2>Keep the donation free. Fund the handoff.</h2>
        <div className="operating-steps">
          <Step number="01" title="Donors post at no cost" text="Event halls share safe, eligible surplus food without a listing fee." />
          <Step number="02" title="Partners fund delivery" text="NGOs and CSR sponsors fund a per-delivery payout for paid riders." />
          <Step number="03" title="Volunteers earn recognition" text="Volunteer riders can receive points and participation certificates." />
        </div>
      </article>
      <article className="surface calculator-card">
        <p className="eyebrow">Pilot planning tool</p><h2>Estimate delivery cost per meal</h2>
        <p className="calculator-copy">Change the assumptions to model a pickup. This is a scenario, not a measured Foodloop cost.</p>
        <div className="calculator-inputs">
          <label><span>Portions in one pickup</span><div className="input-with-unit"><input type="number" min="1" step="1" value={portions} onChange={event => setPortions(Math.max(1, Number(event.target.value) || 1))} /><span>meals</span></div></label>
          <label><span>Rider payout per delivery</span><div className="input-with-unit"><span>BDT</span><input type="number" min="0" step="10" value={riderFee} onChange={event => setRiderFee(Math.max(0, Number(event.target.value) || 0))} /></div></label>
        </div>
        <div className="calculation-result"><div><span className="result-label">Illustrative cost per meal</span><span className="result-equation">BDT {number(riderFee)} ÷ {number(portions)} portions</span></div><strong>BDT {costPerMeal.toFixed(2)}</strong></div>
        <p className="calculator-disclaimer">Proposal baseline: about 100 portions and a BDT 200 rider fee, or BDT 2 per meal. Validate both inputs during the pilot.</p>
      </article>
    </section>

    <section className="surface sponsor-report">
      <div><p className="eyebrow">Sponsor reporting</p><h2>Impact that can be checked against delivery records.</h2><p>Use completed donations and recorded portions for pilot reporting. Rider funding shown here is an estimate based on the editable per-delivery assumption above; it is not a payment ledger.</p></div>
      <div className="report-preview">
        <div><span>Completed handoffs</span><strong>{number(impact.completed_deliveries)}</strong></div>
        <div><span>Portions delivered</span><strong>{number(impact.portions_delivered)}</strong></div>
        <div><span>Illustrative rider funding</span><strong>BDT {number(estimatedRiderFunding)}</strong></div>
        <small>Funding estimate = completed handoffs × BDT {number(riderFee)} assumed payout</small>
      </div>
    </section>

    <section className="sdg-strip" aria-label="Sustainable Development Goal alignment">
      <span>Impact alignment</span><strong>SDG 2 · Zero Hunger</strong><strong>SDG 12 · Responsible Consumption</strong><strong>SDG 8 · Decent Work</strong><strong>SDG 17 · Partnerships</strong>
      <span className="sdg-arrow"><ArrowRight size={15} /></span>
    </section>
  </div>
}

function Metric({ icon: Icon, label, value, note }) {
  return <article className="surface impact-metric"><span className="impact-icon"><Icon size={16} /></span><p>{label}</p><strong>{value}</strong><small>{note}</small></article>
}

function Step({ number: index, title, text }) {
  return <div className="operating-step"><span>{index}</span><div><h3>{title}</h3><p>{text}</p></div></div>
}
