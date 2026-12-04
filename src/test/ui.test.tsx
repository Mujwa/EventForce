import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { HomePage } from '../pages/public/HomePage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { ParticipantPortalPage } from '../pages/portal/ParticipantPortalPage';

describe('EventForce UI Portals Smoke & Interaction Tests', () => {
  it('renders Public Homepage with tagline and upcoming events', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Mobilise\. Coordinate\. Deliver\./i })).toBeInTheDocument();
    expect(screen.getByText(/Kenya 47-County Grassroots Mobilisation Summit/i)).toBeInTheDocument();
  });

  it('renders Participant Portal with real phone OTP sign-in and no seeded demo access', () => {
    render(
      <MemoryRouter initialEntries={['/portal']}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/portal" element={<ParticipantPortalPage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Participant Portal/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/Registered Phone Number/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send OTP Code/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Demo Sign-In/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Mercy Nyambura Kariuki/i)).not.toBeInTheDocument();
  });

  it('renders Administration Command Portal with all 20 modules and repeatable capacity expansion', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Executive Command Overview/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /20\. System Configuration/i })).toBeInTheDocument();

    const capacityNavBtn = screen.getByRole('button', { name: /5\. Participant Capacity/i });
    fireEvent.click(capacityNavBtn);

    expect(screen.getByRole('heading', { name: /Unlimited Participant Capacity Management/i })).toBeInTheDocument();
    const add25Btn = screen.getByRole('button', { name: /Add 25 Participants/i });
    fireEvent.click(add25Btn);

    expect(screen.getByRole('status')).toHaveTextContent(/\+25 participant spaces/i);
  });
});
