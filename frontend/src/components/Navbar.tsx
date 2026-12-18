
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useMatch } from 'react-router-dom';
import { ApiError, isMockApi } from '../services/api';
import { getCurrentUser, logout, type AuthUser } from '../services/authService';
import './Navbar.css';

const navigation = [
  { label: 'Home', path: '/', icon: 'home' },
  { label: 'Explore Data', path: '/dataset', icon: 'chart' },
  { label: 'Model Results', path: '/evaluation', icon: 'layers' },
  { label: 'Prediction', path: '/prediction-result', icon: 'sparkles' },
  { label: 'About Us', path: '/about', icon: 'people' },
  { label: 'Log in', path: '/login', icon: 'user' },
] as const;

type NavIconName = 'home' | 'chart' | 'layers' | 'sparkles' | 'people' | 'user' | 'moon' | 'sun' | 'brain';

function NavIcon({ name }: { name: NavIconName }) {
  const paths: Record<NavIconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v11h5v-6h4v6h5V9" />
      </>
    ),
    chart: (
      <>
        <path d="M4 20V14h4v6M10 20V9h4v11M16 20V4h4v16" />
        <path d="M2 20h20" />
      </>
    ),
    layers: (
      <>
        <path d="m12 3 10 5-10 5L2 8 12 3Z" />
        <path d="m2 12 10 5 10-5M2 16l10 5 10-5" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        <path d="M4 2v5M1.5 4.5h5" />
      </>
    ),
    people: (
      <>
        <circle cx="9" cy="7" r="4" />
        <path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3H2" />
        <path d="M17 3a4 4 0 0 1 0 8m2 3a5 5 0 0 1 3 5v2" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    moon: (
      <path d="M21 14a9 9 0 0 1-11-11A9 9 0 1 0 21 14Z" />
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2" />
      </>
    ),
    brain: (
      <>
        <path d="M12 3C9-1 4 2 4 6 0 7 0 12 2 14c-3 4 1 8 5 7 1 3 5 2 5-1V3Z" />
        <path d="M12 3c3-4 8-1 8 3 4 1 4 6 2 8 3 4-1 8-5 7-1 3-5 2-5-1" />
        <path d="M4 6c0 3 2 4 4 4M2 14c3-1 5 0 5 3M8 3v3" />
        <path d="M20 6c0 3-2 4-4 4m6 4c-3-1-5 0-5 3M16 3v3" />
      </>
    ),
  };

  return (
    <svg
      className="mb-nav-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

export default function Navbar() {
  const { state } = useLocation();
  const analysisActive = useMatch('/prediction-analysis') !== null;
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isDark, setIsDark] = useState(() => {
    return localStorage.getItem('mindbalance-theme') === 'dark';
  });

  useEffect(() => {
    const theme = isDark ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', theme);

    localStorage.setItem('mindbalance-theme', theme);
  }, [isDark]);

  const refreshUser = useCallback(async () => {
    if (isMockApi) return;
    try {
      const response = await getCurrentUser();
      setCurrentUser(response.user);
    } catch (error) {
      if (error instanceof ApiError) setCurrentUser(null);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    window.addEventListener('mindbalance-auth-change', refreshUser);
    return () => window.removeEventListener('mindbalance-auth-change', refreshUser);
  }, [refreshUser]);

  async function handleLogout() {
    try {
      await logout();
    } catch {
      // Refresh the session state below in case the API is temporarily unavailable.
    } finally {
      setCurrentUser(null);
      window.dispatchEvent(new Event('mindbalance-auth-change'));
    }
  }

  return (
    <header className="mb-navbar">
      <Link className="mb-brand" to="/">
        <div className="mb-brand-logo">
          <NavIcon name="brain" />
        </div>

        <div className="mb-brand-content">
          <span className="mb-brand-name">
            Mind<span>Balance</span>
          </span>

          <span className="mb-brand-tagline">
            Digital Habits · Mental Well-being
          </span>
        </div>
      </Link>

      <nav
        className="mb-navigation"
        aria-label="Main navigation"
      >
        {navigation.filter((item) => !currentUser || item.path !== '/login').map((item) => item.path === '/prediction-result' && analysisActive ? (
          <Link key={item.path} to={item.path} state={state} className="mb-nav-link mb-nav-active" aria-current="location">
            <NavIcon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ) : (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              isActive
                ? 'mb-nav-link mb-nav-active'
                : 'mb-nav-link'
            }
          >
            <NavIcon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        {currentUser && (
          <button
            className="mb-nav-link mb-nav-session"
            type="button"
            onClick={() => void handleLogout()}
            title={`Signed in as ${currentUser.email}`}
          >
            <NavIcon name="user" />
            <span>Sign out</span>
          </button>
        )}
      </nav>

      <button
        className="mb-theme-toggle"
        type="button"
        onClick={() => setIsDark((previous) => !previous)}
        aria-label={
          isDark ? 'Switch to light mode' : 'Switch to dark mode'
        }
      >
        <NavIcon name={isDark ? 'sun' : 'moon'} />
      </button>
    </header>
  );
}
