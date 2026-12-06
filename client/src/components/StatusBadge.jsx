export default function StatusBadge({ status }) {
  const key = String(status || 'Pending').toLowerCase().replaceAll(' ', '-')
  return <span className={`status-pill status-${key}`}><span className="status-dot" />{status || 'Pending'}</span>
}
