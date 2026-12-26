import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  FiGrid, 
  FiTrendingUp,
  FiUsers, 
  FiSearch, 
  FiMail, 
  FiFileText, 
  FiSettings, 
  FiLogOut, 
  FiMenu, 
  FiSun, 
  FiMoon, 
  FiBell,
  FiUser
} from 'react-icons/fi';

const DashboardLayout = () => {
  const { user, logout, theme, toggleTheme } = useAuth();
  const [sidebarActive, setSidebarActive] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: <FiGrid size={18} /> },
    { path: '/analytics', label: 'Analytics', icon: <FiTrendingUp size={18} /> },
    { path: '/contacts', label: 'Contacts Table', icon: <FiUsers size={18} /> },
    { path: '/discovery', label: 'Contact Discovery', icon: <FiSearch size={18} /> },
    { path: '/email', label: 'Outreach Mailer', icon: <FiMail size={18} /> },
    { path: '/templates', label: 'Email Templates', icon: <FiFileText size={18} /> },
    { path: '/settings', label: 'Account Settings', icon: <FiSettings size={18} /> },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex' }}>
      {/* Sidebar */}
      <aside className={`sidebar ${sidebarActive ? 'active' : ''}`}>
        <div className="sidebar-brand">
          <span className="me-2" style={{ fontSize: '1.5rem' }}>🥣</span>
          <span className="brand-font" style={{ color: 'var(--gold-accent)', fontSize: '1.25rem' }}>BowlMailer</span>
        </div>
        <ul className="sidebar-menu">
          {navLinks.map((link) => (
            <li key={link.path} className="sidebar-item">
              <NavLink 
                to={link.path} 
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                onClick={() => setSidebarActive(false)}
              >
                {link.icon}
                <span>{link.label}</span>
              </NavLink>
            </li>
          ))}
          <li className="sidebar-item" style={{ marginTop: 'auto' }}>
            <button 
              onClick={handleLogout} 
              className="sidebar-link w-100 border-0 bg-transparent text-start text-danger"
            >
              <FiLogOut size={18} />
              <span>Sign Out</span>
            </button>
          </li>
        </ul>
      </aside>

      {/* Main Panel */}
      <div className="flex-grow-1" style={{ display: 'flex', flexDirection: 'column' }}>
        {/* Top Navbar */}
        <header className="navbar navbar-expand-lg px-4 border-bottom sticky-top" style={{ 
          height: '70px', 
          backgroundColor: 'var(--nav-bg)',
          backdropFilter: 'blur(var(--glass-blur))',
          WebkitBackdropFilter: 'blur(var(--glass-blur))',
          zIndex: 99
        }}>
          <div className="container-fluid p-0 d-flex justify-content-between align-items-center">
            {/* Left toggle button for smaller screens */}
            <button 
              className="btn btn-sm glass-card border p-2 d-lg-none"
              onClick={() => setSidebarActive(!sidebarActive)}
            >
              <FiMenu size={20} />
            </button>

            {/* Title / Branding for small viewports */}
            <div className="d-flex d-lg-none align-items-center">
              <span className="fs-4 me-1">🥣</span>
              <span className="fw-bold" style={{ color: 'var(--primary-color)' }}>BowlMailer</span>
            </div>

            <div className="d-none d-lg-block">
              <span className="text-secondary fw-semibold">Global Buyer Outreach Platform</span>
            </div>

            {/* Right actions */}
            <div className="d-flex align-items-center gap-3">
              {/* Theme toggle */}
              <button 
                onClick={toggleTheme} 
                className="btn btn-sm glass-card border p-2 d-flex align-items-center justify-content-center"
                title="Toggle Theme"
                style={{ width: '38px', height: '38px' }}
              >
                {theme === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
              </button>

              {/* Notification Indicator */}
              <div className="position-relative">
                <button 
                  onClick={() => setNotificationsOpen(!notificationsOpen)}
                  className="btn btn-sm glass-card border p-2 d-flex align-items-center justify-content-center"
                  style={{ width: '38px', height: '38px' }}
                >
                  <FiBell size={18} />
                  <span className="position-absolute top-0 start-100 translate-middle p-1 bg-danger border border-light rounded-circle">
                    <span className="visually-hidden">New alerts</span>
                  </span>
                </button>
                
                {notificationsOpen && (
                  <div className="glass-card position-absolute end-0 mt-2 p-3 text-start shadow" style={{ 
                    width: '280px', 
                    zIndex: 200, 
                    backgroundColor: 'var(--sidebar-bg)'
                  }}>
                    <h6 className="fw-bold mb-2 pb-2 border-bottom">System Alerts</h6>
                    <div style={{ maxHeight: '180px', overflowY: 'auto', fontSize: '0.85rem' }}>
                      <div className="mb-2 pb-2 border-bottom">
                        <span className="text-success fw-semibold">✓ Campaign Completed</span>
                        <p className="text-muted m-0" style={{ fontSize: '0.75rem' }}>Outreach emails delivered successfully.</p>
                      </div>
                      <div className="mb-0">
                        <span className="text-secondary fw-semibold">🛈 Settings link active</span>
                        <p className="text-muted m-0" style={{ fontSize: '0.75rem' }}>Configure Google OAuth for maximum deliverability.</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* User badge — click to open Account Settings */}
              <NavLink
                to="/settings"
                className="d-flex align-items-center gap-2 border-start ps-3 text-decoration-none"
                title="Account Settings"
                style={{ borderRadius: 'var(--radius-sm)', padding: '6px 8px', transition: 'background 0.2s ease' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--hover-bg)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                <div className="d-flex align-items-center justify-content-center rounded-circle bg-primary text-white flex-shrink-0" style={{ width: '36px', height: '36px' }}>
                  <FiUser size={18} />
                </div>
                <div className="d-none d-md-block text-start">
                  <div className="fw-semibold" style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>{user?.username || 'User Profile'}</div>
                  <div className="text-muted" style={{ fontSize: '0.7rem' }}>{user?.email || 'Exporter'}</div>
                </div>
              </NavLink>
            </div>
          </div>
        </header>

        {/* Dynamic page container */}
        <main className="main-content flex-grow-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
