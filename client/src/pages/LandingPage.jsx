import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiArrowRight, FiCheckCircle, FiSearch, FiMail, FiBarChart2, FiAward, FiShield, FiCpu, FiPlay, FiVolume2, FiSend, FiSun, FiMoon } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { Navigate } from 'react-router-dom';

const LandingPage = () => {
  const { user, token, theme, toggleTheme } = useAuth();
  
  if (token && user) {
    return <Navigate to="/dashboard" replace />;
  }
  const [bowlActive, setBowlActive] = useState(false);
  const [activeFreq, setActiveFreq] = useState(432);
  const [activeFaq, setActiveFaq] = useState(null);

  // Web Audio API custom sound generator tuned to specific Solfeggio frequencies
  const playFrequencyTone = (freq = 432) => {
    try {
      setBowlActive(true);
      setActiveFreq(freq);
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, audioCtx.currentTime);
      
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2 + 0.5, audioCtx.currentTime); // Harmonic detune for warm resonance

      gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.35, audioCtx.currentTime + 0.3);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 3.2);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc1.start();
      osc2.start();

      toast.success(`Playing ${freq}Hz Vibrational Sound Wave`, { id: 'bowl-tone' });

      setTimeout(() => {
        osc1.stop();
        osc2.stop();
        audioCtx.close();
        setBowlActive(false);
      }, 3200);
    } catch (e) {
      console.warn('Web Audio blocked:', e);
      setTimeout(() => setBowlActive(false), 2000);
    }
  };

  // Artisan Masterpiece Catalog Products
  const products = [
    {
      title: '7-Chakra Hand-Hammered Solfeggio Bowl',
      subtitle: 'Forged from 7 Sacred Metals in Patan, Nepal',
      freq: 432,
      freqTag: '432 Hz Root Resonance',
      diameter: '10.5 Inches',
      alloy: 'Bronze, Brass, Copper, Silver, Gold, Tin, Lead',
      price: '$180 Wholesale / Unit',
      imageEmoji: '🥣',
      badge: 'Bestseller'
    },
    {
      title: 'Antique Full Moon Sound Healing Bowl',
      subtitle: 'Crafted exclusively under Full Moon Light Energies',
      freq: 528,
      freqTag: '528 Hz Transformation Frequency',
      diameter: '12.0 Inches',
      alloy: '7 Sacred Himalayan Metals',
      price: '$240 Wholesale / Unit',
      imageEmoji: '🌕',
      badge: 'Masterpiece'
    },
    {
      title: 'Tibetan Sound Bath Meditation Ensemble',
      subtitle: 'Complete 3-Piece Solfeggio Set with Rosewood Mallets',
      freq: 639,
      freqTag: '639 Hz Harmonic Balance',
      diameter: '7.5" to 11" Set',
      alloy: 'Hand-Beaten Bronze Alloy',
      price: '$350 Wholesale / Set',
      imageEmoji: '🕉',
      badge: 'Complete Set'
    },
    {
      title: 'Pure Quartz Crystal Singing Bowl',
      subtitle: 'Ultra-Pure Quartz Crystal for High Frequency Sound Therapy',
      freq: 963,
      freqTag: '963 Hz Crown Chakra',
      diameter: '8.0 Inches',
      alloy: '99.99% Pure Silica Quartz',
      price: '$210 Wholesale / Unit',
      imageEmoji: '✨',
      badge: 'Crystal Class'
    }
  ];

  const stats = [
    { value: '1.2M+', label: 'Public Contacts Crawled' },
    { value: '98.6%', label: 'Email Deliverability' },
    { value: '450K+', label: 'Bowls Exported Globally' },
    { value: '432Hz', label: 'Harmonic Solfeggio Tone' }
  ];

  const features = [
    {
      icon: <FiSearch size={26} className="text-warning" />,
      title: 'Targeted Contact Discovery',
      description: 'Search public business directories for terms like "meditation center", "yoga studio", or "sound healing retreat" ethically.'
    },
    {
      icon: <FiMail size={26} className="text-warning" />,
      title: 'Gmail API & SMTP Automation',
      description: 'Deliver personalized PDF product presentations directly through connected Google Workspace or private SMTP servers.'
    },
    {
      icon: <FiCpu size={26} className="text-warning" />,
      title: 'Dynamic Variable Mapping',
      description: 'Personalize subject lines and content dynamically with variables like {{company}}, {{name}}, and {{country}}.'
    },
    {
      icon: <FiBarChart2 size={26} className="text-warning" />,
      title: 'Unified Export Analytics',
      description: 'Track daily sends, response ratios, delivery logs, and lead status pipelines in a real-time SaaS dashboard.'
    }
  ];

  const faqs = [
    {
      q: "How does the system collect business contacts?",
      a: "Our contact discovery scans public business contact pages matching keywords you input (e.g. yoga studio, meditation center). We strictly avoid scraping platform-restricted data from sites like LinkedIn or Facebook."
    },
    {
      q: "Can I send emails directly using my Gmail account?",
      a: "Yes! You can connect your Google Workspace account using OAuth2 or configure your Gmail App Password to send wholesale presentations directly from your personal domain."
    },
    {
      q: "Can I attach PDF catalogs and price sheets?",
      a: "Absolultely. The Email Module supports PDF catalogs, PowerPoint decks, and Excel spreadsheets up to 10MB per outreach campaign."
    }
  ];

  return (
    <div style={{ backgroundColor: 'var(--bg-color)', position: 'relative', overflowX: 'hidden' }}>
      {/* Blurred Sound Orb Backgrounds */}
      <div className="hero-glow-orb-1"></div>
      <div className="hero-glow-orb-2"></div>

      {/* Navigation Header */}
      <nav className="navbar navbar-expand-lg px-4 py-3" style={{ position: 'sticky', top: 0, backgroundColor: 'var(--nav-bg)', backdropFilter: 'blur(16px)', zIndex: 1000, borderBottom: '1px solid var(--card-border)' }}>
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <div className="d-flex align-items-center gap-2">
            <span className="fs-3">🥣</span>
            <span className="fw-bold fs-4 brand-font" style={{ color: 'var(--gold-accent)' }}>BowlMailer</span>
          </div>
          <div className="d-flex align-items-center gap-3">
            <button 
              onClick={toggleTheme} 
              className="btn btn-sm glass-card border p-2 d-flex align-items-center justify-content-center"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
              aria-label="Toggle Theme"
              style={{ width: '40px', height: '40px', color: 'var(--text-primary)' }}
            >
              {theme === 'light' ? <FiMoon size={18} /> : <FiSun size={18} />}
            </button>
            <Link to="/login" className="btn btn-outline-luxury text-decoration-none px-4 py-2">Sign In</Link>
            <Link to="/register" className="btn btn-gold text-decoration-none px-4 py-2">Start Outreach</Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container py-5 text-center position-relative" style={{ zIndex: 1 }}>
        <div className="row justify-content-center py-5">
          <div className="col-lg-10 col-xl-8">
            <motion.span 
              initial={{ opacity: 0, y: 15 }} 
              animate={{ opacity: 1, y: 0 }} 
              className="badge bg-warning-subtle text-warning mb-3 px-3.5 py-2 rounded-pill fw-semibold border border-warning"
              style={{ fontSize: '0.85rem' }}
            >
              ✨ Artisanal Himalayan Craftsmanship & B2B Outreach Automation
            </motion.span>
            
            <motion.h1 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              transition={{ delay: 0.1 }}
              className="display-3 fw-bold mb-3 text-gradient-gold brand-font" 
              style={{ lineHeight: '1.2' }}
            >
              Find Global Business Buyers & Send Wholesale Presentations
            </motion.h1>

            <motion.p 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              transition={{ delay: 0.2 }}
              className="lead text-secondary mb-4 fs-5"
            >
              Discover verified public contact details for yoga studios, meditation centers, and wellness retreats worldwide. Send personalized product presentations through Gmail effortlessly.
            </motion.p>

            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }} 
              transition={{ delay: 0.3 }}
              className="d-flex flex-wrap justify-content-center gap-3 mb-5"
            >
              <Link to="/register" className="btn btn-gold btn-lg d-flex align-items-center gap-2">
                <span>Launch B2B Campaign</span>
                <FiArrowRight />
              </Link>
              <button onClick={() => playFrequencyTone(432)} className="btn btn-outline-luxury btn-lg d-flex align-items-center gap-2">
                <FiVolume2 className="text-warning" />
                <span>Strike 432Hz Solfeggio Tone</span>
              </button>
            </motion.div>
          </div>
        </div>

        {/* Dynamic Sound Frequency Wave Canvas */}
        <div className="d-flex flex-column align-items-center justify-content-center my-2 position-relative" style={{ minHeight: '190px' }}>
          <div className="d-flex align-items-center gap-1 mb-3" style={{ height: '35px' }}>
            <span className="sound-wave-bar" style={{ animationDelay: '0.1s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.3s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.2s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.5s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.4s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.6s' }}></span>
            <span className="sound-wave-bar" style={{ animationDelay: '0.2s' }}></span>
          </div>

          <motion.div 
            animate={{ scale: bowlActive ? [1, 1.15, 1] : 1 }}
            transition={{ repeat: bowlActive ? Infinity : 0, duration: 1.2 }}
            onClick={() => playFrequencyTone(activeFreq)}
            style={{ 
              cursor: 'pointer', 
              fontSize: '85px', 
              filter: bowlActive ? 'drop-shadow(0 0 25px rgba(212, 175, 55, 0.6))' : 'drop-shadow(0 0 10px rgba(139, 92, 246, 0.2))',
              transition: 'filter 0.3s ease'
            }}
          >
            🥣
          </motion.div>
          
          <div className="mt-2 text-warning fw-semibold" style={{ fontSize: '0.9rem' }}>
            {bowlActive ? `Resonating at ${activeFreq}Hz Solfeggio Vibration...` : 'Click Bowl to Audition Sound Wave Frequency'}
          </div>
        </div>
      </section>

      {/* Key Metrics */}
      <section className="py-5 border-top border-bottom" style={{ backgroundColor: 'var(--card-bg)', backdropFilter: 'blur(12px)' }}>
        <div className="container py-3">
          <div className="row text-center g-4">
            {stats.map((stat, i) => (
              <div className="col-6 col-lg-3" key={i}>
                <h2 className="display-5 fw-bold text-gradient-gold brand-font mb-1">{stat.value}</h2>
                <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Artisan Masterpiece Products Catalog Showcase */}
      <section className="container py-5">
        <div className="text-center py-5">
          <span className="badge bg-warning-subtle text-warning mb-2 px-3 py-1.5 rounded-pill fw-semibold">Crafted in Patan & Kathmandu</span>
          <h2 className="display-6 fw-bold brand-font text-gradient-gold mb-2">Masterpiece Singing Bowls Catalog</h2>
          <p className="text-secondary col-lg-6 mx-auto" style={{ fontSize: '0.95rem' }}>
            Hand-forged by Himalayan master artisans. Select any bowl to audition its Solfeggio frequency sound wave or send wholesale presentation decks.
          </p>
        </div>

        <div className="row g-4">
          {products.map((item, idx) => (
            <div className="col-12 col-md-6 col-lg-3" key={idx}>
              <div className="glass-card p-4 h-100 d-flex flex-column justify-content-between position-relative">
                <span className="position-absolute top-0 end-0 m-3 badge bg-warning text-dark fw-bold rounded-pill px-2.5 py-1">
                  {item.badge}
                </span>

                <div className="text-center py-3">
                  <div style={{ fontSize: '64px', cursor: 'pointer' }} onClick={() => playFrequencyTone(item.freq)}>
                    {item.imageEmoji}
                  </div>
                  <span className="badge bg-primary-subtle text-primary mt-2 rounded-pill px-3 py-1" style={{ fontSize: '0.75rem' }}>
                    {item.freqTag}
                  </span>
                </div>

                <div className="text-start">
                  <h5 className="fw-bold mb-1 brand-font" style={{ fontSize: '1rem' }}>{item.title}</h5>
                  <p className="text-secondary mb-3" style={{ fontSize: '0.8rem' }}>{item.subtitle}</p>
                  
                  <div className="p-2.5 rounded bg-light border mb-3" style={{ fontSize: '0.75rem' }}>
                    <div className="d-flex justify-content-between mb-1">
                      <span className="text-muted">Diameter:</span>
                      <strong className="text-primary">{item.diameter}</strong>
                    </div>
                    <div className="d-flex justify-content-between">
                      <span className="text-muted">Wholesale:</span>
                      <strong className="text-warning">{item.price}</strong>
                    </div>
                  </div>
                </div>

                <div className="d-flex gap-2">
                  <button 
                    onClick={() => playFrequencyTone(item.freq)}
                    className="btn btn-sm btn-outline-luxury w-50 py-2 d-flex align-items-center justify-content-center gap-1"
                    style={{ fontSize: '0.75rem' }}
                  >
                    <FiPlay />
                    <span>Listen</span>
                  </button>
                  <Link 
                    to="/register" 
                    className="btn btn-sm btn-gold w-50 py-2 d-flex align-items-center justify-content-center gap-1 text-decoration-none"
                    style={{ fontSize: '0.75rem' }}
                  >
                    <FiSend />
                    <span>Send Quote</span>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SaaS Feature Grid */}
      <section className="container py-5 border-top" style={{ borderColor: 'var(--card-border)' }}>
        <div className="text-center py-5">
          <h2 className="display-6 fw-bold brand-font text-gradient-gold mb-2">Built for Singing Bowl Exporters</h2>
          <p className="text-secondary col-lg-6 mx-auto" style={{ fontSize: '0.95rem' }}>
            Everything you need to find public buyers, manage contact pipelines, and send product presentations efficiently.
          </p>
        </div>
        <div className="row g-4">
          {features.map((feat, i) => (
            <div className="col-md-6 col-lg-3" key={i}>
              <div className="glass-card p-4 h-100 text-start">
                <div className="mb-3 d-inline-block bg-warning-subtle p-3 rounded-circle">{feat.icon}</div>
                <h5 className="fw-bold mb-2 brand-font" style={{ fontSize: '1rem' }}>{feat.title}</h5>
                <p className="text-secondary m-0" style={{ fontSize: '0.85rem' }}>{feat.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-5" style={{ backgroundColor: 'var(--card-bg)' }}>
        <div className="container py-5 text-start">
          <h2 className="display-6 fw-bold brand-font text-gradient-gold text-center mb-5">Frequently Asked Questions</h2>
          <div className="row justify-content-center">
            <div className="col-lg-8">
              {faqs.map((faq, idx) => (
                <div 
                  className="glass-card mb-3 p-4 text-start" 
                  style={{ cursor: 'pointer' }} 
                  key={idx} 
                  onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                >
                  <div className="d-flex justify-content-between align-items-center">
                    <h6 className="fw-bold m-0 text-warning" style={{ fontSize: '0.95rem' }}>{faq.q}</h6>
                    <span className="fs-5 text-secondary">{activeFaq === idx ? '−' : '+'}</span>
                  </div>
                  {activeFaq === idx && (
                    <p className="text-secondary m-0 mt-3" style={{ fontSize: '0.85rem', lineHeight: '1.6' }}>{faq.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action Banner */}
      <section className="container py-5 text-center">
        <div className="glass-card py-5 px-4 text-white border-0 shadow-lg position-relative overflow-hidden" style={{ borderRadius: '24px', background: 'linear-gradient(135deg, #11101D 0%, #6D28D9 50%, #4F8BFF 100%)' }}>
          <h2 className="display-6 fw-bold brand-font mb-3 text-white">Ready to Expand Your Wholesale Exports?</h2>
          <p className="lead mb-4 text-white-50 col-lg-8 mx-auto" style={{ fontSize: '1rem' }}>
            Join global exporters leveraging BowlMailer to send product presentations directly to wellness buyers worldwide.
          </p>
          <Link to="/register" className="btn btn-gold btn-lg px-5 py-3 shadow text-decoration-none">
            Launch Your Campaign Now
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-top py-4 text-center text-muted" style={{ fontSize: '0.85rem', borderColor: 'var(--card-border)' }}>
        <p className="m-0">&copy; {new Date().getFullYear()} BowlMailer — Global Buyer Outreach Automation System.</p>
        <p className="m-0 mt-1 text-secondary" style={{ fontSize: '0.75rem' }}>Crafted for Himalayan Singing Bowl Exporters & Wholesale Trade Representatives.</p>
      </footer>
    </div>
  );
};

export default LandingPage;
