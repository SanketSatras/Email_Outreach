import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../context/AuthContext';
import { motion } from 'framer-motion';
import {
  FiUsers, FiMail, FiCheck, FiActivity,
  FiArrowRight, FiPlus, FiUpload, FiPieChart
} from 'react-icons/fi';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Doughnut } from 'react-chartjs-2';

/* ─── Jewel-tone palette (used by chart + legend) ──────────────────────────── */
const DONUT_COLORS = [
  '#7C3AED', '#D4AF37', '#3B82F6', '#10B981', '#F59E0B', '#EC4899',
];
const DONUT_HOVER = [
  '#6D28D9', '#B8960C', '#2563EB', '#059669', '#D97706', '#DB2777',
];

/* ─── Resolve a CSS variable to a real color from the document root ───────── */
const cssVar = (name, fallback) => {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch { return fallback; }
};

/* ─── Center-label plugin — renders total inside the doughnut hole ────────── */
const centerLabelPlugin = {
  id: 'centerLabel',
  beforeDraw(chart) {
    if (chart.config.type !== 'doughnut') return;
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const dataset = chart.data.datasets[0];
    const total = dataset.data.reduce((a, b) => a + b, 0);
    const cx = (chartArea.left + chartArea.right) / 2;
    const cy = (chartArea.top + chartArea.bottom) / 2;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Total number
    ctx.font = 'bold 28px Outfit, sans-serif';
    ctx.fillStyle = cssVar('--text-primary', '#1A162B');
    ctx.fillText(total, cx, cy - 8);

    // "TOTAL" label
    ctx.font = '600 9px Outfit, sans-serif';
    ctx.fillStyle = cssVar('--text-muted', '#827C96');
    ctx.letterSpacing = '2px';
    ctx.fillText('TOTAL', cx, cy + 14);

    ctx.restore();
  },
};

// Register Chart.js components (once)
ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler,
  centerLabelPlugin,
);

/* ─── Icon badge backgrounds per stat color ────────────────────────────────── */
const ICON_STYLES = {
  primary:   { background: 'linear-gradient(135deg, rgba(124,58,237,0.14), rgba(79,139,255,0.10))', color: '#7C3AED' },
  secondary: { background: 'linear-gradient(135deg, rgba(79,139,255,0.14), rgba(59,130,246,0.10))', color: '#3B82F6' },
  success:   { background: 'linear-gradient(135deg, rgba(16,185,129,0.14), rgba(52,211,153,0.10))', color: '#10B981' },
  warning:   { background: 'linear-gradient(135deg, rgba(245,158,11,0.14), rgba(212,175,55,0.10))', color: '#F59E0B' },
};

/* ════════════════════════════════════════════════════════════════════════════ */

import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { 
  FiEye, FiTrendingUp, FiGlobe, FiClock, FiSmartphone, FiAward, FiCheckCircle
} from 'react-icons/fi';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [timeframe, setTimeframe] = useState(7);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    try {
      const res = await api.get('/analytics/dashboard', { params: { days: timeframe } });
      if (res.data.success) setData(res.data);
    } catch (err) {
      if (err.response?.status !== 401)
        console.error('Failed to load dashboard statistics:', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [timeframe]);

  // Real-time Email Open Socket Listener
  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const socket = io(socketUrl, { withCredentials: true });

    socket.on('emailOpened', (event) => {
      const formattedTime = new Date(event.openedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      
      // Render Live Toast Notification Card
      toast.custom((t) => (
        <div className={`glass-card p-3 shadow-lg border text-start d-flex align-items-center gap-3 ${t.visible ? 'animate-enter' : 'animate-leave'}`}
             style={{ background: 'var(--sidebar-bg)', color: 'var(--text-primary)', borderRadius: '12px', minWidth: '300px', borderLeft: '4px solid #10B981' }}>
          <div className="fs-3">🔥</div>
          <div>
            <div className="fw-bold" style={{ fontSize: '0.88rem' }}>{event.company} opened your email</div>
            <div className="text-muted" style={{ fontSize: '0.75rem', marginTop: 2 }}>
              {event.country} • {event.browser} • {formattedTime}
            </div>
            <div className="d-flex align-items-center gap-2 mt-1">
              <span className="badge bg-success-subtle text-success" style={{ fontSize: '0.65rem' }}>Score: {event.leadScore}/100</span>
              <span className="badge bg-primary-subtle text-primary" style={{ fontSize: '0.65rem' }}>{event.leadStatus}</span>
            </div>
          </div>
        </div>
      ), { duration: 6000 });

      // Refresh dashboard analytics data instantly
      fetchStats();
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  /* ── Loading state ─────────────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Compiling dashboard data...</span>
        </div>
      </div>
    );
  }

  /* ── Stats ──────────────────────────────────────────────────────────────── */
  const stats = data?.stats || {
    totalContacts: 0, emailsSent: 0, emailsFailed: 0,
    emailsPending: 0, successRate: 100, todayEmailsSent: 0,
    emailsOpened: 0, openRate: 0, avgOpens: 0, totalTrackedEmails: 0,
    topCountries: [], activeHours: [], activeDevices: []
  };

  const statCards = [
    { title: 'Emails Sent',    value: stats.emailsSent,     desc: 'Total outreach dispatched',     icon: <FiMail size={20} />,     color: 'primary'   },
    { title: 'Emails Opened',  value: stats.emailsOpened,   desc: 'Unique emails opened',           icon: <FiEye size={20} />,      color: 'success'   },
    { title: 'Open Rate %',    value: `${stats.openRate}%`, desc: 'Recipient engagement rate',      icon: <FiTrendingUp size={20} />,color: 'secondary' },
    { title: 'Avg Opens/Lead', value: stats.avgOpens,       desc: 'Re-open frequency ratio',        icon: <FiActivity size={20} />, color: 'warning'   },
  ];

  /* ── Line chart (7-day timeline) ───────────────────────────────────────── */
  const lineChartData = {
    labels: data?.timeline?.labels || [],
    datasets: [{
      label: 'Emails Sent',
      data: data?.timeline?.data || [],
      borderColor: '#7C3AED',
      backgroundColor: (ctx) => {
        const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
        g.addColorStop(0, 'rgba(124,58,237,0.18)');
        g.addColorStop(1, 'rgba(124,58,237,0.01)');
        return g;
      },
      tension: 0.4,
      fill: true,
      pointRadius: 5,
      pointBackgroundColor: '#FFFFFF',
      pointBorderColor: '#7C3AED',
      pointBorderWidth: 2.5,
      pointHoverRadius: 8,
      pointHoverBackgroundColor: '#D4AF37',
      pointHoverBorderColor: '#7C3AED',
      borderWidth: 2.5,
    }],
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17,16,29,0.92)',
        titleColor: '#FFFFFF',
        bodyColor: '#C4C0D8',
        padding: { x: 14, y: 10 },
        cornerRadius: 10,
        borderColor: 'rgba(139,92,246,0.30)',
        borderWidth: 1,
        titleFont: { family: 'Outfit', weight: '600' },
        bodyFont: { family: 'Outfit' },
      },
    },
    scales: {
      y: {
        grid: { color: 'rgba(130,124,150,0.08)', drawBorder: false },
        ticks: { color: '#827C96', stepSize: 1, font: { family: 'Outfit', size: 11 } },
        border: { display: false },
      },
      x: {
        grid: { display: false },
        ticks: { color: '#827C96', font: { family: 'Outfit', size: 11 } },
        border: { display: false },
      },
    },
  };

  /* ── Doughnut chart (category breakdown) ────────────────────────────────── */
  const categoriesList = data?.categories || [];
  const hasCategories = categoriesList.length > 0;
  const doughnutTotal = hasCategories
    ? categoriesList.reduce((s, c) => s + c.value, 0) : 0;

  const doughnutChartData = hasCategories ? {
    labels: categoriesList.map(c => c.name),
    datasets: [{
      data: categoriesList.map(c => c.value),
      backgroundColor: DONUT_COLORS,
      hoverBackgroundColor: DONUT_HOVER,
      borderWidth: 3,
      borderColor: '#FFFDF8',
      hoverBorderWidth: 0,
      hoverOffset: 10,
      spacing: 2,
      borderRadius: 4,
    }],
  } : null;

  const doughnutChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    animation: { animateRotate: true, duration: 1000, easing: 'easeInOutQuart' },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(17,16,29,0.92)',
        titleColor: '#FFF',
        bodyColor: '#C4C0D8',
        padding: { x: 14, y: 10 },
        cornerRadius: 10,
        borderColor: 'rgba(139,92,246,0.30)',
        borderWidth: 1,
        titleFont: { family: 'Outfit', weight: '600' },
        bodyFont: { family: 'Outfit' },
        callbacks: {
          label: (ctx) => {
            const pct = doughnutTotal > 0 ? ((ctx.parsed / doughnutTotal) * 100).toFixed(1) : 0;
            return ` ${ctx.label}: ${ctx.parsed}  (${pct}%)`;
          },
        },
      },
    },
  };

  /* ════════════════════════════  RENDER  ═══════════════════════════════════ */
  return (
    <div className="container-fluid p-0">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold brand-font text-gradient-violet m-0">Dashboard</h2>
          <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>
            Overview of Singing Bowls outreach metrics
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/contacts" className="btn btn-sm btn-outline-luxury d-flex align-items-center gap-2 py-2">
            <FiUpload /><span>Import Contacts</span>
          </Link>
          <Link to="/email" className="btn btn-sm btn-primary text-white d-flex align-items-center gap-2 py-2">
            <FiPlus /><span>Compose Outreach</span>
          </Link>
        </div>
      </div>
      {/* ── Stat cards ────────────────────────────────────────────────────── */}
      <div className="row g-4 mb-4">
        {statCards.map((card, i) => (
          <div className="col-12 col-sm-6 col-lg-3" key={card.title}>
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="glass-card p-4 border"
            >
              <div className="d-flex justify-content-between align-items-start mb-3">
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {card.title}
                  </span>
                  <h3 className="fw-bold m-0 mt-1">{card.value}</h3>
                </div>
                <div
                  style={{
                    ...ICON_STYLES[card.color],
                    width: 40, height: 40,
                    borderRadius: 12,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  {card.icon}
                </div>
              </div>
              <span className="text-secondary" style={{ fontSize: '0.72rem' }}>{card.desc}</span>
            </motion.div>
          </div>
        ))}
      </div>

      {/* ── Additional Open Tracking Intelligence Cards ──────────────────── */}
      <div className="row g-4 mb-4">
        {/* Top Countries */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border h-100 text-start">
            <div className="d-flex align-items-center gap-2 mb-2 text-primary fw-semibold" style={{ fontSize: '0.85rem' }}>
              <FiGlobe /> <span>Top Recipient Countries</span>
            </div>
            {stats.topCountries?.length > 0 ? (
              <div className="d-flex flex-column gap-2 mt-2">
                {stats.topCountries.map(item => (
                  <div key={item.country} className="d-flex justify-content-between align-items-center" style={{ fontSize: '0.8rem' }}>
                    <span className="fw-medium">{item.country}</span>
                    <span className="badge bg-primary-subtle text-primary rounded-pill">{item.count} opens</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted text-center py-3" style={{ fontSize: '0.78rem' }}>No location data logged yet</div>
            )}
          </div>
        </div>

        {/* Peak Active Hours */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border h-100 text-start">
            <div className="d-flex align-items-center gap-2 mb-2 text-warning fw-semibold" style={{ fontSize: '0.85rem' }}>
              <FiClock /> <span>Most Active Hours</span>
            </div>
            {stats.activeHours?.length > 0 ? (
              <div className="d-flex flex-column gap-2 mt-2">
                {stats.activeHours.map(item => (
                  <div key={item.hour} className="d-flex justify-content-between align-items-center" style={{ fontSize: '0.8rem' }}>
                    <span className="fw-medium">{item.hour}:00 - {item.hour}:59</span>
                    <span className="badge bg-warning-subtle text-warning rounded-pill">{item.count} opens</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted text-center py-3" style={{ fontSize: '0.78rem' }}>No active hour logs yet</div>
            )}
          </div>
        </div>

        {/* Top Active Devices */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-3 border h-100 text-start">
            <div className="d-flex align-items-center gap-2 mb-2 text-success fw-semibold" style={{ fontSize: '0.85rem' }}>
              <FiSmartphone /> <span>Most Active Devices</span>
            </div>
            {stats.activeDevices?.length > 0 ? (
              <div className="d-flex flex-column gap-2 mt-2">
                {stats.activeDevices.map(item => (
                  <div key={item.device} className="d-flex justify-content-between align-items-center" style={{ fontSize: '0.8rem' }}>
                    <span className="fw-medium">{item.device}</span>
                    <span className="badge bg-success-subtle text-success rounded-pill">{item.count} opens</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-muted text-center py-3" style={{ fontSize: '0.78rem' }}>No device logs yet</div>
            )}
          </div>
        </div>
      </div>

      {/* ── Charts row ────────────────────────────────────────────────────── */}
      <div className="row g-4 mb-4">

        {/* Line chart */}
        <div className="col-12 col-lg-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="glass-card p-4 border h-100"
            style={{ minHeight: 360 }}
          >
            <div className="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
              <h5 className="fw-bold m-0" style={{ fontSize: '0.95rem' }}>
                Outreach Volume{' '}
                <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  ({timeframe === 1 ? 'Past 24 Hours' : timeframe === 30 ? 'Past 30 Days' : 'Past 7 Days'})
                </span>
              </h5>
              <div className="d-flex align-items-center gap-1 bg-surface border rounded-pill p-1">
                {[
                  { label: '1 Day', value: 1 },
                  { label: '7 Days', value: 7 },
                  { label: '1 Month', value: 30 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTimeframe(opt.value)}
                    className={`btn btn-sm rounded-pill py-1 px-3 border-0 transition-all ${
                      timeframe === opt.value
                        ? 'btn-primary text-white shadow-sm fw-semibold'
                        : 'btn-link text-muted text-decoration-none'
                    }`}
                    style={{ fontSize: '0.75rem', cursor: 'pointer' }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {data?.timeline?.data?.length > 0 ? (
              <div style={{ height: 260 }}>
                <Line data={lineChartData} options={lineChartOptions} />
              </div>
            ) : (
              <div className="d-flex flex-column align-items-center justify-content-center" style={{ height: 260 }}>
                <FiMail size={32} style={{ color: 'var(--text-disabled, #C2BDD3)', marginBottom: 12 }} />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>No outreach data yet</span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-disabled)', marginTop: 4 }}>Send your first email campaign to see the timeline</span>
              </div>
            )}
          </motion.div>
        </div>

        {/* Doughnut card */}
        <div className="col-12 col-lg-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="glass-card border h-100 d-flex flex-column"
            style={{ minHeight: 360, overflow: 'hidden', position: 'relative' }}
          >
            {/* Gradient accent bar at top */}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0, height: 3,
              background: 'linear-gradient(90deg, #7C3AED 0%, #D4AF37 50%, #3B82F6 100%)',
              borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
            }} />

            {/* Card header */}
            <div style={{
              padding: '1.1rem 1.25rem 0.9rem',
              background: 'linear-gradient(135deg, rgba(124,58,237,0.04) 0%, rgba(212,175,55,0.03) 100%)',
              borderBottom: '1px solid var(--card-border)',
            }}>
              <div className="d-flex align-items-center justify-content-between">
                <div>
                  <h5 className="fw-bold m-0" style={{ fontSize: '0.95rem', letterSpacing: '0.2px' }}>
                    Buyers by Category
                  </h5>
                  <p className="m-0" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Distribution across buyer segments
                  </p>
                </div>
                <div style={{
                  background: 'linear-gradient(135deg, rgba(124,58,237,0.12), rgba(212,175,55,0.08))',
                  borderRadius: 10, padding: '7px 10px', color: '#7C3AED',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <FiPieChart size={15} />
                </div>
              </div>
            </div>

            {/* Doughnut */}
            <div style={{ padding: '1.1rem 1.25rem 0', flex: 1, display: 'flex', flexDirection: 'column' }}>
              {hasCategories && doughnutChartData ? (
                <>
                  <div style={{ height: 180, position: 'relative' }}>
                    <Doughnut data={doughnutChartData} options={doughnutChartOptions} />
                  </div>

                  {/* Custom legend grid */}
                  <div style={{
                    marginTop: '0.85rem',
                    paddingBottom: '1rem',
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '5px 6px',
                  }}>
                    {doughnutChartData.labels.map((label, i) => {
                      const val = doughnutChartData.datasets[0].data[i];
                      const pct = doughnutTotal > 0 ? ((val / doughnutTotal) * 100).toFixed(0) : 0;
                      const col = DONUT_COLORS[i % DONUT_COLORS.length];
                      return (
                        <div
                          key={label}
                          className="dashboard-legend-item"
                          style={{
                            display: 'flex', alignItems: 'center', gap: 6,
                            padding: '5px 8px', borderRadius: 8,
                            background: 'var(--hover-bg, rgba(109,40,217,0.03))',
                            border: '1px solid var(--card-border)',
                            transition: 'all 0.2s ease',
                            cursor: 'default',
                          }}
                        >
                          <span style={{
                            width: 8, height: 8, borderRadius: '50%',
                            background: col, flexShrink: 0,
                            boxShadow: `0 0 5px ${col}55`,
                          }} />
                          <span style={{
                            fontSize: '0.68rem', fontWeight: 500,
                            color: 'var(--text-secondary)', flex: 1,
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          }} title={label}>
                            {label}
                          </span>
                          <span style={{
                            fontSize: '0.62rem', fontWeight: 700,
                            color: '#FFF', flexShrink: 0,
                            background: col, borderRadius: 5,
                            padding: '1px 6px', lineHeight: '16px',
                          }}>
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="d-flex flex-column align-items-center justify-content-center" style={{ flex: 1, minHeight: 200 }}>
                  <FiPieChart size={32} style={{ color: 'var(--text-disabled, #C2BDD3)', marginBottom: 12 }} />
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 500 }}>No categories yet</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-disabled)', marginTop: 4, textAlign: 'center', padding: '0 1rem' }}>
                    Import contacts with categories to see the breakdown
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Quick Actions & Activity ──────────────────────────────────────── */}
      <div className="row g-4">

        {/* Quick Toolkit */}
        <div className="col-12 col-lg-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45 }}
            className="glass-card p-4 border h-100"
          >
            <h5 className="fw-bold mb-3" style={{ fontSize: '1rem' }}>Quick Toolkit</h5>
            <div className="d-flex flex-column gap-3">
              {[
                { to: '/discovery', emoji: '🔍', title: 'Extract Website Contacts', sub: 'Crawl target business landing pages for emails' },
                { to: '/contacts',  emoji: '👥', title: 'Advanced Filters',         sub: 'Segment contacts by status and location' },
                { to: '/settings',  emoji: '⚙',  title: 'Connect Google Workspace', sub: 'Authenticate Google OAuth to send outreach' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="d-flex align-items-center justify-content-between p-3 rounded border text-decoration-none glass-card bg-transparent"
                >
                  <div className="d-flex align-items-center gap-3">
                    <span className="fs-4">{item.emoji}</span>
                    <div className="text-start">
                      <span className="fw-semibold text-primary d-block" style={{ fontSize: '0.85rem' }}>{item.title}</span>
                      <small className="text-muted" style={{ fontSize: '0.75rem' }}>{item.sub}</small>
                    </div>
                  </div>
                  <FiArrowRight className="text-muted" />
                </Link>
              ))}
            </div>
          </motion.div>
        </div>

        {/* Activity Timeline */}
        <div className="col-12 col-lg-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="glass-card p-4 border h-100"
          >
            <h5 className="fw-bold mb-4" style={{ fontSize: '1rem' }}>Activity Timeline</h5>
            {data?.recentActivity?.length > 0 ? (
              <div className="activity-timeline text-start">
                {data.recentActivity.map((act) => (
                  <div className="activity-item" key={act._id}>
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <strong className="text-primary" style={{ fontSize: '0.85rem' }}>
                          {act.action.replace(/_/g, ' ')}
                        </strong>
                        <p className="text-secondary m-0 mt-1" style={{ fontSize: '0.8rem' }}>{act.details}</p>
                      </div>
                      <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                        {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
                <span className="fs-2 mb-2">📋</span>
                <span style={{ fontSize: '0.85rem' }}>No recent outreach activity logged.</span>
              </div>
            )}
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
