import { useState } from 'react'
import { ArrowRight, Leaf, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

const demoEmail = 'eventa@foodloop.com'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState(demoEmail)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault(); setError(''); setBusy(true)
    try { await login(email, password) }
    catch (err) { setError(err.response?.data?.error || 'Sign in failed. Check that the API and database are running.') }
    finally { setBusy(false) }
  }

  return <main className="login-page">
    <section className="login-brand-panel">
      <a href="/" className="brand login-brand"><span className="brand-mark"><Leaf size={18} /></span><span>foodloop</span></a>
      <div className="login-pitch"><p className="eyebrow">Food recovery operations</p><h1>Good food should reach people, not a landfill.</h1><p>Coordinate surplus offers, nonprofit partners and delivery handoffs in one clear workflow.</p></div>
      <div className="login-points"><span><ShieldCheck size={16} /> Partner-led handoffs</span><span><ArrowRight size={16} /> Traceable delivery stages</span></div>
      <p className="login-panel-footer">Foodloop · Local MVP</p>
    </section>
    <section className="login-form-panel">
      <form className="login-form" onSubmit={submit}>
        <p className="eyebrow">Welcome back</p><h2>Sign in to Foodloop</h2><p className="login-intro">Use your organization account to continue.</p>
        <label className="login-field"><span>Email address</span><input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
        <label className="login-field"><span>Password</span><input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
        {error && <div className="alert-box mx-0" role="alert">{error}</div>}
        <button className="button button-primary login-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} /></button>
        <p className="login-demo-note">Local demo accounts use <strong>foodloop-demo</strong> as the password. Change seeded passwords before any public deployment.</p>
      </form>
    </section>
  </main>
}
