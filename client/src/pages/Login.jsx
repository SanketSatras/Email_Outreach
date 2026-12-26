import React, { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { FiSun, FiMoon } from 'react-icons/fi';

const Login = () => {
  const { user, token, login, theme, toggleTheme } = useAuth();
  
  if (token && user) {
    return <Navigate to="/dashboard" replace />;
  }
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    const result = await login(email, password, rememberMe);
    setLoading(false);

    if (result.success) {
      navigate('/dashboard');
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
        transition={{ duration: 0.5 }}
        className="glass-card p-5 border shadow" 
        style={{ width: '450px', zIndex: 1, backgroundColor: 'var(--sidebar-bg)' }}
      >
        <div className="text-center mb-4">
          <span style={{ fontSize: '3rem' }}>🥣</span>
          <h3 className="fw-bold mt-2">Welcome Back</h3>
          <p className="text-secondary" style={{ fontSize: '0.9rem' }}>Sign in to manage your export outreach campaigns</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Email Address</label>
            <input 
              type="email" 
              className="form-control" 
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <div className="d-flex justify-content-between mb-1">
              <label className="form-label fw-semibold m-0" style={{ fontSize: '0.85rem' }}>Password</label>
              <Link to="/reset-password" style={{ fontSize: '0.8rem', textDecoration: 'none' }}>Forgot Password?</Link>
            </div>
            <input 
              type="password" 
              className="form-control" 
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <div className="mb-4 form-check text-start">
            <input 
              type="checkbox" 
              className="form-check-input" 
              id="rememberCheck" 
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <label className="form-check-label text-secondary" htmlFor="rememberCheck" style={{ fontSize: '0.85rem' }}>
              Remember me for 30 days
            </label>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary w-100 py-2 d-flex align-items-center justify-content-center text-white" 
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </button>
        </form>

        <div className="text-center mt-4" style={{ fontSize: '0.85rem' }}>
          <span className="text-secondary">Don't have an account? </span>
          <Link to="/register" className="fw-semibold text-decoration-none">Sign Up</Link>
        </div>
        
      </motion.div>
    </div>
  );
};

export default Login;
