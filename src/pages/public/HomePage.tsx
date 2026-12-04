import { ArrowDownRight, ArrowRight, CheckCircle2, MapPin, MessageCircle, RadioTower, ShieldCheck, Users, Waypoints } from 'lucide-react';
import { Link } from 'react-router-dom';

const steps = [
  { number: '01', title: 'Grow your people network', description: 'Participants join the shared pool, verify their phone number and choose how they are comfortable being contacted.', icon: Users },
  { number: '02', title: 'Set the event location', description: 'Organisers create an event and define its geographic reach—from country and county down to constituency and ward.', icon: MapPin },
  { number: '03', title: 'Invite the right community', description: 'Reach eligible people in the selected area through WhatsApp or SMS, then follow delivery and responses.', icon: RadioTower },
];

export function HomePage() {
  return (
    <div className="ef-home">
      <section className="ef-home-hero">
        <div className="ef-home-orbit ef-home-orbit-one" aria-hidden="true" />
        <div className="ef-home-orbit ef-home-orbit-two" aria-hidden="true" />
        <div className="ef-container ef-home-hero-inner">
          <div className="ef-home-copy">
            <div className="ef-home-eyebrow"><span /> THE PEOPLE-POWERED EVENT NETWORK</div>
            <h1>Bring the right people <em>together.</em></h1>
            <p className="ef-home-lede">EventForce helps organisers mobilise communities with precision—building a verified participant network, targeting the places that matter, and inviting people by WhatsApp or SMS.</p>
            <div className="ef-home-actions">
              <Link to="/join-eventforce" className="ef-home-button ef-home-button-light">
                <Users size={18} /> Join the Participant Pool <ArrowRight size={17} />
              </Link>
              <Link to="/admin" className="ef-home-button ef-home-button-amber">
                Mobilise an Event <ArrowDownRight size={18} />
              </Link>
            </div>
            <p className="ef-home-reassurance"><ShieldCheck size={15} /> Phone verification. Clear consent. Your choice of invitation channel.</p>
          </div>

          <div className="ef-home-visual" aria-label="Illustration of a connected community across geographic areas">
            <div className="ef-map-card">
              <div className="ef-map-topline"><span>COMMUNITY REACH</span><span className="ef-live-dot">NETWORK ACTIVE</span></div>
              <div className="ef-map-grid">
                <div className="ef-map-contour contour-a" />
                <div className="ef-map-contour contour-b" />
                <div className="ef-map-contour contour-c" />
                <div className="ef-map-route route-a" />
                <div className="ef-map-route route-b" />
                <span className="ef-map-pin pin-one"><Users size={15} /></span>
                <span className="ef-map-pin pin-two"><MapPin size={15} /></span>
                <span className="ef-map-pin pin-three"><MessageCircle size={15} /></span>
                <span className="ef-map-node node-one" />
                <span className="ef-map-node node-two" />
                <span className="ef-map-node node-three" />
                <span className="ef-map-label label-one">WARD 04</span>
                <span className="ef-map-label label-two">COMMUNITY HUB</span>
              </div>
              <div className="ef-map-footer">
                <div><span className="ef-map-footer-icon"><Waypoints size={17} /></span><span><strong>Local reach</strong><small>Target by location</small></span></div>
                <div><span className="ef-map-footer-icon amber"><MessageCircle size={17} /></span><span><strong>Direct invites</strong><small>WhatsApp & SMS</small></span></div>
              </div>
            </div>
            <div className="ef-floating-note"><span className="ef-floating-check"><CheckCircle2 size={16} /></span><span><strong>People first</strong><small>Consent-led mobilisation</small></span></div>
          </div>
        </div>
        <div className="ef-home-bottomline"><span>CONNECT LOCALLY</span><span>INVITE INTENTIONALLY</span><span>MEASURE YOUR REACH</span></div>
      </section>

      <section className="ef-home-pathways">
        <div className="ef-container">
          <div className="ef-section-heading">
            <span className="ef-section-kicker">TWO WAYS TO GET STARTED</span>
            <h2>Be part of the movement.<br /><em>Or bring it to life.</em></h2>
          </div>
          <div className="ef-pathway-grid">
            <article className="ef-pathway-card participant">
              <div className="ef-pathway-icon"><Users size={22} /></div>
              <span className="ef-pathway-index">01 / PARTICIPANTS</span>
              <h3>Join the Participant Pool</h3>
              <p>Add your verified number and location to the EventForce network. Choose whether you want to receive event invitations through WhatsApp, SMS, or both.</p>
              <Link to="/join-eventforce" className="ef-text-link">Join the network <ArrowRight size={17} /></Link>
            </article>
            <article className="ef-pathway-card organiser">
              <div className="ef-pathway-icon"><RadioTower size={22} /></div>
              <span className="ef-pathway-index">02 / ORGANISERS</span>
              <h3>Mobilise an Event</h3>
              <p>Create an event, define its location, select the audience you need to reach and coordinate invitations with your mobilisation team.</p>
              <Link to="/admin" className="ef-text-link">Enter organiser workspace <ArrowRight size={17} /></Link>
              <small className="ef-register-note">New to EventForce? <Link to="/organisations/register">Create an organiser workspace</Link>.</small>
            </article>
          </div>
        </div>
      </section>

      <section className="ef-home-how">
        <div className="ef-container">
          <div className="ef-how-intro">
            <span className="ef-section-kicker">A CLEARER WAY TO MOBILISE</span>
            <h2>From a local network<br />to a <em>full turnout.</em></h2>
            <p>EventForce connects people, places and invitations in one mobilisation workflow.</p>
          </div>
          <div className="ef-steps">
            {steps.map(({ number, title, description, icon: Icon }) => (
              <article className="ef-step" key={number}>
                <div className="ef-step-top"><span>{number}</span><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ef-home-final">
        <div className="ef-container ef-home-final-inner">
          <div><span className="ef-section-kicker">YOUR COMMUNITY IS YOUR REACH</span><h2>Make every invitation<br /><em>count.</em></h2></div>
          <div className="ef-home-final-actions">
            <Link to="/join-eventforce" className="ef-home-button ef-home-button-light">Join the Participant Pool <ArrowRight size={17} /></Link>
            <Link to="/admin" className="ef-home-button ef-home-button-amber">Mobilise an Event <ArrowRight size={17} /></Link>
          </div>
        </div>
      </section>
    </div>
  );
}
