import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { PublicLayout } from './components/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { EventsDirectoryPage } from './pages/public/EventsDirectoryPage';
import { EventDetailAndRegisterPage } from './pages/public/EventDetailAndRegisterPage';
import { OrganisationRegisterPage } from './pages/public/OrganisationRegisterPage';
import { ContactSupportPage } from './pages/public/ContactSupportPage';
import { ParticipantPortalPage } from './pages/portal/ParticipantPortalPage';
import { JoinReferralPage } from './pages/public/JoinReferralPage';
import { JoinPoolPage } from './pages/public/JoinPoolPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { SuperAdminPage } from './pages/admin/SuperAdminPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsDirectoryPage />} />
          <Route path="/events/:slug" element={<EventDetailAndRegisterPage />} />
          <Route path="/organisations/register" element={<OrganisationRegisterPage />} />
          <Route path="/contact" element={<ContactSupportPage />} />
          <Route path="/portal" element={<ParticipantPortalPage />} />
          <Route path="/join-eventforce" element={<JoinPoolPage />} />
          <Route path="/join/:token" element={<JoinReferralPage />} />
        </Route>
        <Route path="/admin/*" element={<AdminDashboardPage />} />
        <Route path="/super-admin/*" element={<SuperAdminPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
