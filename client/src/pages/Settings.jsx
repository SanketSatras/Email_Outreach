import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth, api } from '../context/AuthContext';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiUser, FiMail, FiServer, FiCheckCircle, FiLock, FiSettings } from 'react-icons/fi';

const Settings = () => {
  const { user, updateSettings, toggleTheme } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  
  // Tab selector: 'profile' | 'smtp' | 'google'
  const [activeTab, setActiveTab] = useState('profile');

  // Profile fields
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(user?.notificationsEnabled ?? true);
  const [updatingProfile, setUpdatingProfile] = useState(false);

  // SMTP Configuration fields
  const [smtp, setSmtp] = useState({
    host: user?.smtpSettings?.host || '',
    port: user?.smtpSettings?.port || 587,
    secure: user?.smtpSettings?.secure || false,
    user: user?.smtpSettings?.user || '',
    pass: ''
  });
  const [updatingSmtp, setUpdatingSmtp] = useState(false);

  // Password reset fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Google OAuth linkage status
  const [hasGoogle, setHasGoogle] = useState(user?.hasGoogleAccount ?? false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);

  // Check OAuth callback parameters
  useEffect(() => {
    const oauthStatus = searchParams.get('oauth');
    if (oauthStatus === 'success') {
      toast.success('Successfully linked your Google account!');
      setSearchParams({}); // Clear query parameter
    } else if (oauthStatus === 'failed' || oauthStatus === 'error') {
      toast.error('Failed to link Google account.');
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  // Sync profile values when user loads
  useEffect(() => {
    if (user) {
      setUsername(user.username);
      setEmail(user.email);
      setNotificationsEnabled(user.notificationsEnabled);
      setHasGoogle(user.hasGoogleAccount);
      setSmtp({
        host: user.smtpSettings?.host || '',
        port: user.smtpSettings?.port || 587,
        secure: user.smtpSettings?.secure || false,
        user: user.smtpSettings?.user || '',
        pass: '' // don't load password from server
      });
    }
  }, [user]);

  // Handle Profile Update
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setUpdatingProfile(true);
    const result = await updateSettings({
      username,
      email,
      notificationsEnabled
    });
    setUpdatingProfile(false);
  };

  // Handle SMTP Update
  const handleUpdateSmtp = async (e) => {
    e.preventDefault();
    setUpdatingSmtp(true);
    const result = await updateSettings({
      smtpSettings: smtp
    });
    setUpdatingSmtp(false);
  };

  // Handle Password Reset (inside settings)
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;

    setUpdatingPassword(true);
    try {
      // Direct mock update or standard endpoint since user is authenticated
      const res = await api.put('/auth/profile', { password: newPassword });
      if (res.data.success) {
        toast.success('Password changed successfully.');
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch (err) {
      toast.error('Failed to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  // Google OAuth Linkage redirect
  const handleLinkGoogle = async () => {
    setLoadingGoogle(true);
    try {
      const res = await api.get('/auth/google');
      if (res.data.success && res.data.url) {
        window.location.href = res.data.url; // Redirect to Google OAuth Consent Screen
      }
    } catch (err) {
      toast.error('Failed to initiate Google sign in.');
      setLoadingGoogle(false);
    }
  };

  // Disconnect Google OAuth
  const handleDisconnectGoogle = async () => {
    if (!window.confirm('Disconnect your Gmail Account? Outreach emails will revert to SMTP.')) return;
    
    setLoadingGoogle(true);
    try {
      const res = await api.post('/auth/google/disconnect');
      if (res.data.success) {
        toast.success('Google account disconnected.');
        setHasGoogle(false);
      }
    } catch (err) {
      toast.error('Failed to unlink Google account.');
    } finally {
      setLoadingGoogle(false);
    }
  };

  return (
    <div className="container-fluid p-0 text-start">
      <div className="mb-4">
        <h2 className="fw-bold m-0">Settings</h2>
        <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>Configure integrations, SMTP transport channels, and preferences</p>
      </div>

      <div className="row g-4">
        {/* Navigation Sidebar-Tabs */}
        <div className="col-12 col-md-3">
          <div className="glass-card p-3 border mb-3 bg-white">
            <div className="nav flex-column nav-pills" role="tablist">
              <button 
                onClick={() => setActiveTab('profile')} 
                className={`nav-link text-start py-2.5 d-flex align-items-center gap-2 mb-2 ${
                  activeTab === 'profile' ? 'active bg-primary text-white' : 'text-secondary'
                }`}
                style={{ borderRadius: '8px' }}
              >
                <FiUser />
                <span>Profile Info</span>
              </button>
              
              <button 
                onClick={() => setActiveTab('google')} 
                className={`nav-link text-start py-2.5 d-flex align-items-center gap-2 mb-2 ${
                  activeTab === 'google' ? 'active bg-primary text-white' : 'text-secondary'
                }`}
                style={{ borderRadius: '8px' }}
              >
                <FiSettings />
                <span>Gmail OAuth2</span>
              </button>

              <button 
                onClick={() => setActiveTab('smtp')} 
                className={`nav-link text-start py-2.5 d-flex align-items-center gap-2 ${
                  activeTab === 'smtp' ? 'active bg-primary text-white' : 'text-secondary'
                }`}
                style={{ borderRadius: '8px' }}
              >
                <FiServer />
                <span>SMTP Server</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tab Content Panels */}
        <div className="col-12 col-md-9">
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card p-4 border bg-white"
            >
              <h5 className="fw-bold mb-4" style={{ fontSize: '1rem' }}>Edit Profile Information</h5>
              
              <form onSubmit={handleUpdateProfile}>
                <div className="mb-3 col-lg-8">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Username</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-3 col-lg-8">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Email Address</label>
                  <input 
                    type="email" 
                    className="form-control"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="mb-4 text-start">
                  <div className="form-check form-switch mt-3">
                    <input 
                      type="checkbox" 
                      className="form-check-input" 
                      id="notifSwitch" 
                      checked={notificationsEnabled}
                      onChange={(e) => setNotificationsEnabled(e.target.checked)}
                    />
                    <label className="form-check-label fw-semibold text-secondary" htmlFor="notifSwitch" style={{ fontSize: '0.85rem' }}>
                      Receive outreach notification summaries
                    </label>
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary text-white py-2 px-4"
                  disabled={updatingProfile}
                >
                  {updatingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </form>

              <hr className="my-5" />

              <h5 className="fw-bold mb-4" style={{ fontSize: '1rem' }}>Change Password</h5>
              <form onSubmit={handleResetPassword}>
                <div className="mb-3 col-lg-8">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Current Password</label>
                  <input 
                    type="password" 
                    className="form-control"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="mb-4 col-lg-8">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>New Password</label>
                  <input 
                    type="password" 
                    className="form-control"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <button 
                  type="submit" 
                  className="btn btn-outline-secondary py-2 px-4"
                  disabled={updatingPassword}
                >
                  {updatingPassword ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </motion.div>
          )}

          {/* Google Account OAuth Tab */}
          {activeTab === 'google' && (
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card p-4 border bg-white"
            >
              <h5 className="fw-bold mb-3" style={{ fontSize: '1rem' }}>Gmail API Connection Settings</h5>
              <p className="text-secondary" style={{ fontSize: '0.85rem' }}>
                Securely link your Google Workspace account to permit outreach emails to be sent directly from your address. This uses Google OAuth2 and avoids saving your passwords on our server.
              </p>

              <div className="mt-4 p-4 rounded bg-light border text-start d-flex align-items-center justify-content-between">
                <div>
                  <h6 className="fw-bold mb-1" style={{ fontSize: '0.9rem' }}>Status: {hasGoogle ? 'Connected' : 'Disconnected'}</h6>
                  <p className="text-secondary m-0" style={{ fontSize: '0.8rem' }}>
                    {hasGoogle 
                      ? 'Outreach emails will automatically route through your Gmail account.'
                      : 'Connecting Google enables highest email deliverability rates.'}
                  </p>
                </div>
                {hasGoogle ? (
                  <button 
                    onClick={handleDisconnectGoogle}
                    className="btn btn-sm btn-outline-danger py-2 px-3"
                    disabled={loadingGoogle}
                  >
                    Disconnect
                  </button>
                ) : (
                  <button 
                    onClick={handleLinkGoogle}
                    className="btn btn-sm btn-primary text-white py-2 px-3"
                    disabled={loadingGoogle}
                  >
                    Link Google Account
                  </button>
                )}
              </div>

              {/* Dev notice details */}
              <div className="mt-4 p-3 border rounded bg-light" style={{ fontSize: '0.8rem' }}>
                <strong className="text-primary d-block mb-1">ℹ OAuth Setup Notice:</strong>
                <span>Gmail OAuth2 requires setting `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in your `.env` config file and adding the redirect URI inside Google Console under authorized paths. If these are not configured, please connect via SMTP.</span>
              </div>
            </motion.div>
          )}

          {/* SMTP Server Configuration Tab */}
          {activeTab === 'smtp' && (
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass-card p-4 border bg-white"
            >
              <h5 className="fw-bold mb-3" style={{ fontSize: '1rem' }}>Custom SMTP Server Credentials</h5>
              <p className="text-secondary mb-4" style={{ fontSize: '0.85rem' }}>
                Use custom SMTP server properties (such as Mailgun, SendGrid, or Gmail App Passwords) for mailing channels if not using Google OAuth2.
              </p>

              <form onSubmit={handleUpdateSmtp}>
                <div className="row g-3 mb-4">
                  <div className="col-12 col-md-8">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>SMTP Host</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="smtp.gmail.com or smtp.mailgun.org"
                      value={smtp.host}
                      onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Port</label>
                    <input 
                      type="number" 
                      className="form-control" 
                      placeholder="587"
                      value={smtp.port}
                      onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })}
                    />
                  </div>
                  <div className="col-6 col-md-2 d-flex align-items-center mt-4">
                    <div className="form-check">
                      <input 
                        type="checkbox" 
                        className="form-check-input" 
                        id="secureCheck"
                        checked={smtp.secure}
                        onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })}
                      />
                      <label className="form-check-label text-secondary fw-semibold" style={{ fontSize: '0.8rem' }} htmlFor="secureCheck">SSL (Port 465)</label>
                    </div>
                  </div>

                  <div className="col-12 col-md-6">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>SMTP Username</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="user@example.com"
                      value={smtp.user}
                      onChange={(e) => setSmtp({ ...smtp, user: e.target.value })}
                    />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>SMTP App Password / Secret Key</label>
                    <input 
                      type="password" 
                      className="form-control" 
                      placeholder="••••••••••••••••"
                      value={smtp.pass}
                      onChange={(e) => setSmtp({ ...smtp, pass: e.target.value })}
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary text-white py-2 px-4"
                  disabled={updatingSmtp}
                >
                  {updatingSmtp ? 'Saving config...' : 'Save SMTP Configuration'}
                </button>
              </form>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Settings;
