import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { FiSun, FiMoon } from 'react-icons/fi';
import toast from 'react-hot-toast';

const Register = () => {
  const { register, theme, toggleTheme } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !email || !password) return;

    if (password.length < 6) {
      return toast.error('Password must be at least 6 characters long');
    }

    setLoading(true);
    const result = await register(username, email, password);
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
          <h3 className="fw-bold mt-2">Get Started</h3>
          <p className="text-secondary" style={{ fontSize: '0.9rem' }}>Create a free exporter account in seconds</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Company / User Name</label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="Himalaya Bowls"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Email Address</label>
            <input 
              type="email" 
              className="form-control" 
              placeholder="export@himalayabowls.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="mb-4">
            <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Password</label>
            <input 
              type="password" 
              className="form-control" 
              placeholder="•••••••• (Min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create Account</span>
            )}
          </button>
        </form>

        <div className="text-center mt-4" style={{ fontSize: '0.85rem' }}>
          <span className="text-secondary">Already have an account? </span>
          <Link to="/login" className="fw-semibold text-decoration-none">Sign In</Link>
        </div>
      </motion.div>
    </div>
  );
};

export default Register;
