import { useEffect } from 'react'
import { Check, X, CircleAlert } from 'lucide-react'

export default function Toast({ message, type = 'success', onClose }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3500)
    return () => clearTimeout(timer)
  }, [onClose])
  return <div className={`toast ${type === 'error' ? 'error' : ''}`} role="status">
    {type === 'error' ? <CircleAlert size={16} /> : <Check size={16} />}
    <span>{message}</span>
    <button className="ml-auto text-current opacity-60 hover:opacity-100" onClick={onClose} aria-label="Dismiss"><X size={14} /></button>
  </div>
}
