import { ArrowRight, Box, FileText } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from '../components/BrandIcons'
import RouteLink from '../components/RouteLink'
import StatusCorner from '../components/StatusCorner'
import Diorama from '../studio/Diorama'

export default function HomePage({ onNavigate }) {
  return (
    <div className="home-page">
      <div className="home-hero">
        <section className="intro">
          <h1 aria-label="Azaan Khalfe">Azaan <em>Khalfe<span>.</span></em></h1>
          <p className="intro-copy">I’m a software engineer building developer tools, intelligent systems, and web apps.</p>
          <div className="intro-buttons">
            <RouteLink to="projects" onNavigate={onNavigate}>View projects <ArrowRight size={18} /></RouteLink>
            <RouteLink to="room" onNavigate={onNavigate}><Box size={19} />Explore room</RouteLink>
          </div>
          <div className="intro-socials">
            <a href="https://github.com/AzaanKH" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><GithubIcon size={20} /></a>
            <a href="https://www.linkedin.com/in/azaan-khalfe-43b90b221/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><LinkedinIcon size={20} /></a>
            <i />
            <a href="/Azaan_Resume.pdf" target="_blank" rel="noopener noreferrer"><FileText size={16} /> Résumé</a>
          </div>
        </section>
        <div className="hero-art">
          <Diorama onNavigate={onNavigate} />
        </div>
      </div>
      <div className="home-status"><StatusCorner onNavigate={onNavigate} animate={false} /></div>
    </div>
  )
}
