import { FileText } from 'lucide-react'

export default function ResumeLink({ className = '' }) {
  return (
    <a className={`clay-key room-key is-main room-resume ${className}`} href="/Azaan_Resume.pdf" target="_blank" rel="noopener noreferrer">
      <FileText size={17} aria-hidden="true" /> View résumé
    </a>
  )
}
