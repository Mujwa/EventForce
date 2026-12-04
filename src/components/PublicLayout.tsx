import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Shield } from 'lucide-react';

export function PublicLayout() {
  return (
    <div className="ef-public-shell">
      <a href="#main-content" className="skip-link visually-hidden">Skip to main content</a>
      <header className="ef-public-header">
        <div className="ef-container ef-header-inner">
          <Link to="/" className="ef-brand" aria-label="EventForce home">
            <span className="ef-brand-mark" aria-hidden="true">EF</span>
            <span className="ef-brand-copy">
              <strong>EVENTFORCE</strong>
              <small>People-powered mobilisation</small>
            </span>
          </Link>
          <nav aria-label="Primary navigation">
            <ul className="ef-nav-links">
              <li><NavLink to="/" end>Home</NavLink></li>
              <li><NavLink to="/events"><CalendarDays size={15} /> Events</NavLink></li>
              <li><NavLink to="/join-eventforce">Join the Pool</NavLink></li>
            </ul>
          </nav>
          <Link to="/admin" className="ef-header-login"><Shield size={15} /> Organiser Sign In <ArrowUpRight size={15} /></Link>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer className="ef-public-footer">
        <div className="ef-container ef-footer-inner">
          <div className="ef-footer-brand">
            <span className="ef-brand-mark" aria-hidden="true">EF</span>
            <div><strong>EVENTFORCE</strong><p>Bring the right people together.</p></div>
          </div>
          <div className="ef-footer-links">
            <Link to="/join-eventforce">Join the Participant Pool</Link>
            <Link to="/events">Public Events</Link>
            <Link to="/organisations/register">Register an Organisation</Link>
            <Link to="/contact">Contact & Support</Link>
            <Link to="/admin">Organiser Sign In</Link>
          </div>
          <span className="ef-footer-note">Built for purposeful, consent-led mobilisation.</span>
        </div>
      </footer>
    </div>
  );
}
