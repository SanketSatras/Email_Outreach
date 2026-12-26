import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { api, useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { FiSun, FiMoon } from 'react-icons/fi';
import toast from 'react-hot-toast';

const ResetPassword = () => {
  const { theme, toggleTheme } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Step flags: 'request' (forgot password) or 'reset' (token reset)
  const [mode, setMode] = useState(token ? 'reset' : 'request');
  const [simulatedLink, setSimulatedLink] = useState('');

  // Handle requesting a reset token link
  const handleRequest = async (e) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.success) {
        toast.success('Simulation: Password reset details retrieved!');
        setSimulatedLink(res.data.resetUrl);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error processing request');
    } finally {
      setLoading(false);
    }
  };

  // Handle saving new password
  const handleReset = async (e) => {
    e.preventDefault();
    if (!newPassword || !confirmPassword) return;

    if (newPassword !== confirmPassword) {
      return toast.error('Passwords do not match.');
    }

    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', { token, newPassword });
      if (res.data.success) {
        toast.success('Password updated successfully! Redirecting...');
        setTimeout(() => navigate('/login'), 1500);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reset password. Link may be invalid or expired.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="d-flex align-items-center justify-content-center" style={{ 
      minHeight: '100vh', 
      backgroundColor: 'var(--bg-color)',
      position: 'relative'
    }}>
      {/* Top right theme toggle */}
      <div className="position-absolute top-0 end-0 p-4" style={{ zIndex: 10 }}>
        <button 
          onClick={toggleTheme} 
          className="btn btn-sm glass-card border p-2 d-flex align-items-center justify-content-center shadow-sm"
          title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          aria-label="Toggle Theme"
          style={{ width: '40px', height: '40px', color: 'var(--text-primary)' }}
        >
          {theme === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
        </button>
      </div>

      <div className="hero-glow"></div>

      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-card p-5 border shadow" 
        style={{ width: '450px', zIndex: 1, backgroundColor: 'var(--sidebar-bg)' }}
      >
        <div className="text-center mb-4">
          <span style={{ fontSize: '3rem' }}>🥣</span>
          <h3 className="fw-bold mt-2">
            {mode === 'request' ? 'Recover Password' : 'Set New Password'}
          </h3>
          <p className="text-secondary" style={{ fontSize: '0.9rem' }}>
            {mode === 'request' 
              ? 'Enter email to generate a secure sandbox password reset link' 
              : 'Enter your new security credentials below'}
          </p>
        </div>

        {mode === 'request' ? (
          <form onSubmit={handleRequest}>
            <div className="mb-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Email Address</label>
              <input 
                type="email" 
                className="form-control" 
                placeholder="registered-user@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary w-100 py-2 d-flex align-items-center justify-content-center text-white"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  <span>Generating link...</span>
                </>
              ) : (
                <span>Request Reset Link</span>
              )}
            </button>

            {simulatedLink && (
              <div className="mt-4 p-3 bg-light border rounded text-start" style={{ fontSize: '0.8rem' }}>
                <strong className="text-success d-block mb-1">🔗 Sandbox Reset Link Generated:</strong>
                <a href={simulatedLink} className="text-break text-primary fw-semibold">{simulatedLink}</a>
                <p className="text-muted m-0 mt-2">Clicking the link will switch the interface to password change mode.</p>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleReset}>
            <div className="mb-3">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>New Password</label>
              <input 
                type="password" 
                className="form-control" 
                placeholder="•••••••• (Min 6 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="mb-4">
              <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Confirm New Password</label>
              <input 
                type="password" 
                className="form-control" 
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button 
              type="submit" 
              className="btn btn-primary w-100 py-2 d-flex align-items-center justify-content-center text-white"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status"></span>
                  <span>Updating password...</span>
                </>
              ) : (
                <span>Change Password</span>
              )}
            </button>
          </form>
        )}

        <div className="text-center mt-4" style={{ fontSize: '0.85rem' }}>
          <Link to="/login" className="fw-semibold text-decoration-none">Back to Login</Link>
        </div>
      </motion.div>
    </div>
  );
};

export default ResetPassword;
