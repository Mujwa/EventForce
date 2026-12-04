import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { HomePage } from '../pages/public/HomePage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { ParticipantPortalPage } from '../pages/portal/ParticipantPortalPage';

describe('EventForce UI Portals Smoke & Interaction Tests', () => {
  it('renders the mobilisation homepage with its two primary actions', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /Bring the right people together/i })).toBeInTheDocument();
    const joinAction = screen.getAllByRole('link', { name: /Join the Participant Pool/i })[0];
    const mobiliseAction = screen.getAllByRole('link', { name: /Mobilise an Event/i })[0];
    expect(joinAction).toHaveAttribute('href', '/join-eventforce');
    expect(mobiliseAction).toHaveAttribute('href', '/admin');
    expect(screen.getAllByText(/WhatsApp or SMS/i).length).toBeGreaterThan(0);
    const organiserSignIn = screen.getAllByRole('link', { name: /Organiser Sign In/i })[0];
    expect(organiserSignIn).toHaveAttribute('href', '/admin');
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

  it('renders the secure organiser sign-in and never exposes demo role switching', () => {
    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminDashboardPage />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /EventForce workspace unavailable/i })).toBeInTheDocument();
    expect(screen.getByText(/EventForce Supabase is not configured/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Executive Command Overview/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /System Configuration/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Demo role/i)).not.toBeInTheDocument();
  });
});
