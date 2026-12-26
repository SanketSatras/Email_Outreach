import React, { useState, useEffect } from 'react';
import { api } from '../context/AuthContext';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import {
  FiTrendingUp, FiUsers, FiMail, FiCheckCircle, FiAlertCircle,
  FiEye, FiGlobe, FiClock, FiSmartphone, FiCalendar, FiDownload,
  FiRefreshCw, FiPieChart, FiBarChart2, FiActivity, FiMapPin,
  FiZap, FiAward, FiSearch, FiSliders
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
import { Line, Doughnut, Bar } from 'react-chartjs-2';

// Register ChartJS modules
ChartJS.register(
  CategoryScale, LinearScale, PointElement, LineElement,
  BarElement, ArcElement, Title, Tooltip, Legend, Filler
);

// Palette colors for charts
const THEME_COLORS = [
  '#6366F1', '#10B981', '#0EA5E9', '#F59E0B', '#EC4899', '#D4AF37', '#8B5CF6', '#06B6D4'
];

const cssVar = (name, fallback) => {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  } catch { return fallback; }
};

const Analytics = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState(7); // 1, 7, 30, 90, 365
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchAnalytics = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const res = await api.get('/analytics/dashboard', { params: { days: timeframe } });
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      toast.error('Failed to load analytics metrics.');
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [timeframe]);

  // Real-time updates via Socket.IO
  useEffect(() => {
    const socket = io('/', { path: '/socket.io/' });

    socket.on('emailTracked', (payload) => {
      toast.success(`⚡ Live Email Open detected! ${payload?.recipientEmail || 'Lead'} opened your email`, {
        icon: '👁️',
        style: { borderRadius: '12px', background: 'var(--sidebar-bg)', color: 'var(--text-primary)' }
      });
      fetchAnalytics();
    });

    socket.on('emailSent', () => {
      fetchAnalytics();
    });

    return () => socket.disconnect();
  }, []);

  // Export Analytics to CSV with visual pie chart & bar graph formatting
  const exportAnalyticsCSV = () => {
    if (!data) return;

    // Helper functions to build visual bar graph & pie chart representations in CSV
    const makeBarGraph = (val, maxVal, width = 20) => {
      const num = Number(val) || 0;
      const max = Number(maxVal) || 0;
      if (max <= 0 || num <= 0) return '░'.repeat(width) + ' (0)';
      const ratio = Math.min(1, num / max);
      const filled = Math.max(1, Math.round(ratio * width));
      const empty = width - filled;
      return '█'.repeat(filled) + '░'.repeat(empty) + ` (${num})`;
    };

    const makePctBarGraph = (pct, width = 20) => {
      const numPct = Math.min(100, Math.max(0, parseFloat(pct) || 0));
      const filled = Math.round((numPct / 100) * width);
      const empty = width - filled;
      return '█'.repeat(filled) + '░'.repeat(empty) + ` (${numPct.toFixed(1)}%)`;
    };

    const makePieGraph = (pct, idx = 0, width = 16) => {
      const numPct = Math.min(100, Math.max(0, parseFloat(pct) || 0));
      const pieIcons = ['●', '◕', '◑', '◔', '◐', '○'];
      let pieIcon = pieIcons[idx % pieIcons.length];
      if (numPct >= 90) pieIcon = '●';
      else if (numPct <= 0) pieIcon = '○';

      const filled = Math.round((numPct / 100) * width);
      const empty = width - filled;
      return `${pieIcon} [${'█'.repeat(filled)}${'░'.repeat(empty)}] ${numPct.toFixed(1)}% Share`;
    };

    const stats = data.stats || {};
    const labels = timeline.labels || [];
    const sentList = timeline.sent || [];
    const openedList = timeline.opened || [];
    const maxSent = Math.max(...sentList, 1);
    const maxOpened = Math.max(...openedList, 1);
    const totalSentSum = sentList.reduce((a, b) => a + b, 0) || 1;
    const totalOpenedSum = openedList.reduce((a, b) => a + b, 0) || 1;

    const timeframeText = timeframe >= 365 ? '1 Year' : timeframe >= 90 ? '90 Days' : timeframe === 1 ? '24 Hours' : `${timeframe} Days`;

    let csv = '=== EXECUTIVE ANALYTICS SUMMARY (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Metric,Value,Visual Pie Chart Format,Visual Bar Graph Format\n';
    csv += `Timeframe Selected,${timeframeText},N/A,N/A\n`;
    csv += `Total Contacts in Database,${stats.totalContacts || 0},"${makePieGraph(100, 0)}","${makeBarGraph(stats.totalContacts, stats.totalContacts)}"\n`;
    csv += `Total Outreach Emails Sent,${stats.emailsSent || 0},"${makePieGraph(stats.totalContacts ? (stats.emailsSent / stats.totalContacts) * 100 : 100, 1)}","${makeBarGraph(stats.emailsSent, stats.totalContacts || stats.emailsSent)}"\n`;
    csv += `Total Emails Opened,${stats.emailsOpened || 0},"${makePieGraph(stats.openRate, 2)}","${makeBarGraph(stats.emailsOpened, stats.emailsSent)}"\n`;
    csv += `Email Open Rate %,${stats.openRate || 0}%,"${makePieGraph(stats.openRate, 2)}","${makePctBarGraph(stats.openRate)}"\n`;
    csv += `Deliverability Success Rate %,${stats.successRate || 0}%,"${makePieGraph(stats.successRate, 0)}","${makePctBarGraph(stats.successRate)}"\n`;
    csv += `Average Opens per Opened Email,${stats.avgOpens || 0},N/A,N/A\n`;
    csv += `Failed Emails,${stats.emailsFailed || 0},"${makePieGraph(stats.emailsSent ? (stats.emailsFailed / stats.emailsSent) * 100 : 0, 5)}","${makeBarGraph(stats.emailsFailed, stats.emailsSent || 1)}"\n`;
    csv += `Pending / Queued Emails,${stats.emailsPending || 0},"${makePieGraph(stats.totalContacts ? (stats.emailsPending / stats.totalContacts) * 100 : 0, 4)}","${makeBarGraph(stats.emailsPending, stats.totalContacts || 1)}"\n\n`;

    // ─── GRAPH TIMELINE DATA SECTION ───
    csv += '=== GRAPH TIMELINE DATA (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Time Period / Date,Emails Sent,Emails Opened,Period Open Rate %,Visual Sent Pie Share,Visual Sent Bar Graph,Visual Opened Pie Share,Visual Opened Bar Graph\n';
    labels.forEach((label, idx) => {
      const s = sentList[idx] || 0;
      const o = openedList[idx] || 0;
      const rate = s > 0 ? ((o / s) * 100).toFixed(1) : 0;
      const sentPie = makePieGraph((s / totalSentSum) * 100, idx);
      const openedPie = makePieGraph((o / totalOpenedSum) * 100, idx);
      const sentBar = makeBarGraph(s, maxSent);
      const openedBar = makeBarGraph(o, maxOpened);
      csv += `"${label}",${s},${o},${rate}%,"${sentPie}","${sentBar}","${openedPie}","${openedBar}"\n`;
    });

    // ─── AUDIENCE CATEGORIES DISTRIBUTION ───
    csv += '\n=== AUDIENCE CATEGORIES DISTRIBUTION (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Category,Contact Count,Share %,Visual Pie Chart Format,Visual Bar Graph Format\n';
    const categories = data.categories || [];
    const totalCatCount = categories.reduce((acc, c) => acc + (c.value || 0), 0);
    const maxCatVal = Math.max(...categories.map(c => c.value || 0), 1);
    categories.forEach((c, idx) => {
      const cnt = c.value || 0;
      const pct = totalCatCount > 0 ? ((cnt / totalCatCount) * 100).toFixed(1) : '0.0';
      const catPie = makePieGraph(pct, idx);
      const catBar = makeBarGraph(cnt, maxCatVal);
      csv += `"${c.name}",${cnt},${pct}%,"${catPie}","${catBar}"\n`;
    });

    // ─── LEAD PIPELINE STATUS DISTRIBUTION ───
    csv += '\n=== LEAD PIPELINE STATUS DISTRIBUTION (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Status,Contact Count,Share %,Visual Pie Chart Format,Visual Bar Graph Format\n';
    const statuses = data.statuses || [];
    const totalStatCount = statuses.reduce((acc, s) => acc + (s.value || 0), 0);
    const maxStatVal = Math.max(...statuses.map(s => s.value || 0), 1);
    statuses.forEach((s, idx) => {
      const cnt = s.value || 0;
      const pct = totalStatCount > 0 ? ((cnt / totalStatCount) * 100).toFixed(1) : '0.0';
      const statPie = makePieGraph(pct, idx);
      const statBar = makeBarGraph(cnt, maxStatVal);
      csv += `"${s.name}",${cnt},${pct}%,"${statPie}","${statBar}"\n`;
    });

    // ─── TOP GEOGRAPHIC LOCATIONS ───
    csv += '\n=== TOP GEOGRAPHIC LOCATIONS (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Country,Open Count,Share %,Visual Pie Chart Format,Visual Bar Graph Format\n';
    const countries = stats.topCountries || [];
    const totalCountryOpens = countries.reduce((acc, c) => acc + (c.count || 0), 0);
    const maxCountryVal = Math.max(...countries.map(c => c.count || 0), 1);
    countries.forEach((c, idx) => {
      const cnt = c.count || 0;
      const pct = totalCountryOpens > 0 ? ((cnt / totalCountryOpens) * 100).toFixed(1) : '0.0';
      const countryPie = makePieGraph(pct, idx);
      const countryBar = makeBarGraph(cnt, maxCountryVal);
      csv += `"${c.country}",${cnt},${pct}%,"${countryPie}","${countryBar}"\n`;
    });

    // ─── EMAIL TEMPLATE PERFORMANCE ───
    csv += '\n=== EMAIL TEMPLATE & SUBJECT PERFORMANCE (PIE CHART & BAR GRAPH FORMAT) ===\n';
    csv += 'Subject Line,Emails Sent,Emails Opened,Open Rate %,Visual Pie Chart Format,Visual Bar Graph Format\n';
    (data.templatePerformance || []).forEach((t, idx) => {
      const cleanSubject = `"${(t.subject || '').replace(/"/g, '""')}"`;
      const openRatePie = makePieGraph(t.openRate, idx);
      const openRateBar = makePctBarGraph(t.openRate);
      csv += `${cleanSubject},${t.totalSent},${t.opens},${t.openRate}%,"${openRatePie}","${openRateBar}"\n`;
    });

    // ─── RECENT LIVE TRACKING LOGS ───
    csv += '\n=== RECENT LIVE TRACKING LOGS ===\n';
    csv += 'Recipient Email,Company,Opened,Open Count,Last Opened,Country,Device\n';
    (data.trackingLogs || []).forEach(log => {
      const email = log.recipientEmail || log.leadId?.email || '';
      const company = `"${(log.company || log.leadId?.companyName || '').replace(/"/g, '""')}"`;
      const opened = log.opened ? 'Yes' : 'No';
      const count = log.openCount || 0;
      const last = log.lastOpenedAt ? new Date(log.lastOpenedAt).toLocaleString() : 'N/A';
      const country = log.country || 'Unknown';
      const device = log.deviceType || 'Desktop';
      csv += `${email},${company},${opened},${count},"${last}",${country},${device}\n`;
    });

    // Prepend UTF-8 Byte Order Mark (\uFEFF) so Excel opens UTF-8 pie chart and bar graph characters properly
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `BowlMailer_Pie_and_Bar_Analytics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast.success('Analytics report exported to CSV with Pie Charts & Bar Graphs!');
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status" style={{ width: '3rem', height: '3rem' }}>
          <span className="visually-hidden">Loading Analytics Data...</span>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const timeline = data?.timeline || { labels: [], sent: [], opened: [] };
  const categories = data?.categories || [];
  const statuses = data?.statuses || [];
  const templatePerformance = data?.templatePerformance || [];
  const trackingLogs = data?.trackingLogs || [];

  // Line Chart Data: Emails Sent vs Emails Opened
  const lineChartData = {
    labels: timeline.labels || [],
    datasets: [
      {
        label: 'Emails Sent',
        data: timeline.sent || timeline.data || [],
        borderColor: '#6366F1',
        backgroundColor: 'rgba(99, 102, 241, 0.12)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointBackgroundColor: '#6366F1',
        pointRadius: 4,
        pointHoverRadius: 6,
      },
      {
        label: 'Emails Opened',
        data: timeline.opened || [],
        borderColor: '#10B981',
        backgroundColor: 'rgba(16, 185, 129, 0.08)',
        fill: true,
        tension: 0.35,
        borderWidth: 2.5,
        pointBackgroundColor: '#10B981',
        pointRadius: 4,
        pointHoverRadius: 6,
      }
    ]
  };

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        titleFont: { family: 'Outfit, sans-serif', size: 13 },
        bodyFont: { family: 'Outfit, sans-serif', size: 12 },
        padding: 12,
        borderRadius: 10,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(150, 150, 150, 0.06)' },
        ticks: { 
          autoSkip: false,
          maxRotation: 45,
          minRotation: 0,
          color: cssVar('--text-muted', '#64748B'), 
          font: { family: 'Outfit, sans-serif', size: 11 } 
        }
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(150, 150, 150, 0.08)' },
        ticks: { color: cssVar('--text-muted', '#64748B'), font: { family: 'Outfit, sans-serif' } }
      }
    }
  };

  // Bar Chart Data for 90 Days & 1 Year (Month-wise)
  const barChartData = {
    labels: timeline.labels || [],
    datasets: [
      {
        label: 'Emails Sent',
        data: timeline.sent || timeline.data || [],
        backgroundColor: '#6366F1',
        borderRadius: 6,
        borderSkipped: false,
      },
      {
        label: 'Emails Opened',
        data: timeline.opened || [],
        backgroundColor: '#10B981',
        borderRadius: 6,
        borderSkipped: false,
      }
    ]
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.92)',
        titleFont: { family: 'Outfit, sans-serif', size: 13 },
        bodyFont: { family: 'Outfit, sans-serif', size: 12 },
        padding: 12,
        borderRadius: 10,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(150, 150, 150, 0.06)' },
        ticks: { 
          autoSkip: false,
          maxRotation: 45,
          minRotation: 0,
          color: cssVar('--text-muted', '#64748B'), 
          font: { family: 'Outfit, sans-serif', size: 11 } 
        }
      },
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(150, 150, 150, 0.08)' },
        ticks: { color: cssVar('--text-muted', '#64748B'), font: { family: 'Outfit, sans-serif' } }
      }
    }
  };

  // Doughnut Chart Data for Categories
  const categoryChartData = {
    labels: categories.map(c => c.name),
    datasets: [{
      data: categories.map(c => c.value),
      backgroundColor: THEME_COLORS.slice(0, categories.length),
      borderWidth: 2,
      borderColor: cssVar('--sidebar-bg', '#ffffff')
    }]
  };

  // Doughnut Chart Data for Contact Statuses
  const statusChartData = {
    labels: statuses.map(s => s.name),
    datasets: [{
      data: statuses.map(s => s.value),
      backgroundColor: ['#10B981', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6'],
      borderWidth: 2,
      borderColor: cssVar('--sidebar-bg', '#ffffff')
    }]
  };

  // Peak Engagement Hours Bar Chart
  const activeHoursList = stats.activeHours || [];
  const hoursLabels = Array.from({ length: 24 }, (_, i) => `${i}:00`);
  const hoursValues = Array.from({ length: 24 }, (_, i) => {
    const found = activeHoursList.find(h => h.hour === i);
    return found ? found.count : 0;
  });

  const hoursChartData = {
    labels: hoursLabels,
    datasets: [{
      label: 'Opens Count',
      data: hoursValues,
      backgroundColor: 'rgba(59, 130, 246, 0.75)',
      borderRadius: 6,
      hoverBackgroundColor: '#3B82F6'
    }]
  };

  const hoursChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: 'rgba(15, 12, 29, 0.9)', padding: 10 }
    },
    scales: {
      x: { grid: { display: false }, ticks: { color: cssVar('--text-muted', '#827C96'), font: { size: 10 } } },
      y: { beginAtZero: true, grid: { color: 'rgba(150, 150, 150, 0.08)' }, ticks: { stepSize: 1, color: cssVar('--text-muted', '#827C96') } }
    }
  };

  // Filter tracking logs
  const filteredTrackingLogs = trackingLogs.filter(log => {
    const search = searchTerm.toLowerCase();
    const email = (log.recipientEmail || log.leadId?.email || '').toLowerCase();
    const company = (log.company || log.leadId?.companyName || '').toLowerCase();
    const matchesSearch = email.includes(search) || company.includes(search);

    if (statusFilter === 'OPENED') return matchesSearch && log.opened;
    if (statusFilter === 'UNOPENED') return matchesSearch && !log.opened;
    return matchesSearch;
  });

  return (
    <div className="container-fluid py-4 px-4">
      {/* Header Banner */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-4 gap-3">
        <div>
          <div className="d-flex align-items-center gap-2">
            <h2 className="fw-bold mb-1 brand-font" style={{ color: 'var(--text-primary)' }}>
              Outreach & Campaign Analytics
            </h2>
            <span className="badge rounded-pill bg-primary-subtle text-primary border border-primary-subtle px-3 py-1" style={{ fontSize: '0.75rem' }}>
              Real-time Telemetry
            </span>
          </div>
          <p className="text-muted m-0" style={{ fontSize: '0.9rem' }}>
            Comprehensive performance metrics, open rates, location tracking, peak hours, and engagement intelligence.
          </p>
        </div>

        {/* Action Controls */}
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <button 
            onClick={() => fetchAnalytics(true)}
            className="btn btn-sm glass-card border d-flex align-items-center gap-2 px-3 py-2"
            disabled={refreshing}
            style={{ borderRadius: '10px' }}
          >
            <FiRefreshCw className={refreshing ? 'spin' : ''} size={15} />
            <span>Refresh</span>
          </button>

          {/* Timeframe Selector */}
          <div className="d-flex align-items-center bg-body-tertiary p-1 border rounded-3" style={{ borderRadius: '10px' }}>
            <span className="px-2 text-muted" style={{ fontSize: '0.8rem' }}>Timeframe:</span>
            {[
              { days: 1, label: '24h' },
              { days: 7, label: '7 Days' },
              { days: 30, label: '30 Days' },
              { days: 90, label: '90 Days' },
              { days: 365, label: '1 Year' }
            ].map(t => (
              <button
                key={t.days}
                onClick={() => setTimeframe(t.days)}
                className={`btn btn-xs ${timeframe === t.days ? 'btn-primary text-white fw-bold shadow-sm' : 'btn-ghost text-secondary'}`}
                style={{ borderRadius: '8px', fontSize: '0.8rem', padding: '4px 10px' }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Export Report */}
          <button
            onClick={exportAnalyticsCSV}
            className="btn btn-sm btn-gold text-dark font-semibold d-flex align-items-center gap-2 px-3 py-2 shadow-sm"
            style={{ borderRadius: '10px', background: 'linear-gradient(135deg, #D4AF37, #F59E0B)', border: 'none' }}
          >
            <FiDownload size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="row g-3 mb-4">
        {/* Card 1: Total Contacts */}
        <div className="col-12 col-sm-6 col-lg-3">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="glass-card p-3 h-100 position-relative overflow-hidden">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-muted fw-semibold" style={{ fontSize: '0.85rem' }}>Total Lead Database</span>
              <div className="rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ background: 'rgba(124, 58, 237, 0.12)', color: '#7C3AED', width: '38px', height: '38px' }}>
                <FiUsers size={20} />
              </div>
            </div>
            <h3 className="fw-bold m-0" style={{ color: 'var(--text-primary)', fontSize: '1.75rem' }}>
              {(stats.totalContacts || 0).toLocaleString()}
            </h3>
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>Active prospective buyers</span>
          </motion.div>
        </div>

        {/* Card 2: Emails Sent */}
        <div className="col-12 col-sm-6 col-lg-3">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.05 }} className="glass-card p-3 h-100 position-relative overflow-hidden">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-muted fw-semibold" style={{ fontSize: '0.85rem' }}>Outreach Dispatched</span>
              <div className="rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#3B82F6', width: '38px', height: '38px' }}>
                <FiMail size={20} />
              </div>
            </div>
            <div className="d-flex align-items-baseline gap-2">
              <h3 className="fw-bold m-0" style={{ color: 'var(--text-primary)', fontSize: '1.75rem' }}>
                {(stats.emailsSent || 0).toLocaleString()}
              </h3>
              {stats.todayEmailsSent > 0 && (
                <span className="badge bg-success-subtle text-success" style={{ fontSize: '0.7rem' }}>
                  +{stats.todayEmailsSent} today
                </span>
              )}
            </div>
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>Successfully delivered emails</span>
          </motion.div>
        </div>

        {/* Card 3: Open Rate */}
        <div className="col-12 col-sm-6 col-lg-3">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.1 }} className="glass-card p-3 h-100 position-relative overflow-hidden">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-muted fw-semibold" style={{ fontSize: '0.85rem' }}>Email Open Rate</span>
              <div className="rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#10B981', width: '38px', height: '38px' }}>
                <FiEye size={20} />
              </div>
            </div>
            <div className="d-flex align-items-baseline gap-2">
              <h3 className="fw-bold m-0" style={{ color: '#10B981', fontSize: '1.75rem' }}>
                {stats.openRate || 0}%
              </h3>
              <span className="text-muted" style={{ fontSize: '0.8rem' }}>({stats.emailsOpened || 0} opened)</span>
            </div>
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>Avg {stats.avgOpens || 1} opens per reader</span>
          </motion.div>
        </div>

        {/* Card 4: Delivery Health */}
        <div className="col-12 col-sm-6 col-lg-3">
          <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }} className="glass-card p-3 h-100 position-relative overflow-hidden">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <span className="text-muted fw-semibold" style={{ fontSize: '0.85rem' }}>Deliverability Health</span>
              <div className="rounded-circle p-2 d-flex align-items-center justify-content-center" style={{ background: 'rgba(245, 158, 11, 0.12)', color: '#F59E0B', width: '38px', height: '38px' }}>
                <FiCheckCircle size={20} />
              </div>
            </div>
            <div className="d-flex align-items-baseline gap-2">
              <h3 className="fw-bold m-0" style={{ color: 'var(--text-primary)', fontSize: '1.75rem' }}>
                {stats.successRate || 100}%
              </h3>
              {stats.emailsFailed > 0 && (
                <span className="badge bg-danger-subtle text-danger" style={{ fontSize: '0.7rem' }}>
                  {stats.emailsFailed} failed
                </span>
              )}
            </div>
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>
              {stats.emailsPending || 0} queued / pending
            </span>
          </motion.div>
        </div>
      </div>

      {/* Row 2: Main Outreach & Open Timeline Chart */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="glass-card p-4">
            <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between mb-3 gap-2">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Email Sent vs. Email Opened Timeline
                </h5>
                <p className="text-muted m-0" style={{ fontSize: '0.8rem' }}>
                  Overlay volume of emails dispatched against recipient open triggers over time {timeframe >= 90 ? '(Month-wise view)' : `(${timeframe} days)`}
                </p>
              </div>
              <div className="d-flex align-items-center gap-3" style={{ fontSize: '0.8rem' }}>
                <div className="d-flex align-items-center gap-1">
                  <span className="d-inline-block rounded-circle" style={{ width: '10px', height: '10px', backgroundColor: '#7C3AED' }}></span>
                  <span className="fw-semibold">Sent ({timeline.sent?.reduce((a, b) => a + b, 0) || 0})</span>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <span className="d-inline-block rounded-circle" style={{ width: '10px', height: '10px', backgroundColor: '#10B981' }}></span>
                  <span className="fw-semibold">Opened ({timeline.opened?.reduce((a, b) => a + b, 0) || 0})</span>
                </div>
              </div>
            </div>

            <div style={{ height: '320px', position: 'relative' }}>
              {timeframe >= 90 ? (
                <Bar data={barChartData} options={barChartOptions} />
              ) : (
                <Line data={lineChartData} options={lineChartOptions} />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Audience Breakdown & Peak Hours */}
      <div className="row g-3 mb-4">
        {/* Contact Categories */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                Audience Categories
              </h5>
              <p className="text-muted mb-3" style={{ fontSize: '0.8rem' }}>Distribution of leads by business niche</p>
            </div>
            {categories.length > 0 ? (
              <div style={{ height: '210px', position: 'relative' }}>
                <Doughnut data={categoryChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } } }} />
              </div>
            ) : (
              <div className="text-center py-4 text-muted">No category data recorded</div>
            )}
          </div>
        </div>

        {/* Contact Status Distribution */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                Lead Status Pipeline
              </h5>
              <p className="text-muted mb-3" style={{ fontSize: '0.8rem' }}>Qualification status of contacts</p>
            </div>
            {statuses.length > 0 ? (
              <div style={{ height: '210px', position: 'relative' }}>
                <Doughnut data={statusChartData} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } } }} />
              </div>
            ) : (
              <div className="text-center py-4 text-muted">No lead status data available</div>
            )}
          </div>
        </div>

        {/* Peak Engagement Hours */}
        <div className="col-12 col-md-4">
          <div className="glass-card p-4 h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex align-items-center justify-content-between">
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Peak Open Hours
                </h5>
                <FiClock className="text-primary" size={18} />
              </div>
              <p className="text-muted mb-3" style={{ fontSize: '0.8rem' }}>Most active reader engagement times (0 - 23h)</p>
            </div>
            <div style={{ height: '210px', position: 'relative' }}>
              <Bar data={hoursChartData} options={hoursChartOptions} />
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Geographic & Tech Stack Analytics */}
      <div className="row g-3 mb-4">
        {/* Top Locations (Countries & Cities) */}
        <div className="col-12 col-lg-6">
          <div className="glass-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Geographic Open Intelligence
                </h5>
                <p className="text-muted m-0" style={{ fontSize: '0.8rem' }}>Top countries and cities opening your emails</p>
              </div>
              <FiGlobe className="text-success" size={22} />
            </div>

            <div className="row g-3">
              {/* Top Countries */}
              <div className="col-12 col-sm-6">
                <h6 className="fw-semibold text-muted mb-2" style={{ fontSize: '0.8rem' }}>TOP COUNTRIES</h6>
                {(stats.topCountries || []).length > 0 ? (
                  <ul className="list-group list-group-flush border-0">
                    {(stats.topCountries || []).map((c, idx) => (
                      <li key={idx} className="list-group-item bg-transparent border-bottom d-flex justify-content-between align-items-center py-2 px-0">
                        <span className="d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
                          <FiMapPin size={14} className="text-primary" />
                          <span className="fw-medium">{c.country}</span>
                        </span>
                        <span className="badge bg-primary-subtle text-primary fw-bold" style={{ borderRadius: '6px' }}>
                          {c.count} opens
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.8rem' }}>No geographic data captured yet.</p>
                )}
              </div>

              {/* Top Cities */}
              <div className="col-12 col-sm-6">
                <h6 className="fw-semibold text-muted mb-2" style={{ fontSize: '0.8rem' }}>TOP CITIES</h6>
                {(stats.topCities || []).length > 0 ? (
                  <ul className="list-group list-group-flush border-0">
                    {(stats.topCities || []).map((c, idx) => (
                      <li key={idx} className="list-group-item bg-transparent border-bottom d-flex justify-content-between align-items-center py-2 px-0">
                        <span className="d-flex align-items-center gap-2" style={{ fontSize: '0.85rem' }}>
                          <FiGlobe size={14} className="text-success" />
                          <span className="fw-medium">{c.city}</span>
                        </span>
                        <span className="badge bg-success-subtle text-success fw-bold" style={{ borderRadius: '6px' }}>
                          {c.count} opens
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.8rem' }}>City tracking data pending opens.</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Devices & Browsers Stack */}
        <div className="col-12 col-lg-6">
          <div className="glass-card p-4 h-100">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Device & Client Tech Stack
                </h5>
                <p className="text-muted m-0" style={{ fontSize: '0.8rem' }}>Recipient hardware and mail client distribution</p>
              </div>
              <FiSmartphone className="text-info" size={22} />
            </div>

            <div className="row g-3">
              {/* Devices */}
              <div className="col-12 col-sm-6">
                <h6 className="fw-semibold text-muted mb-2" style={{ fontSize: '0.8rem' }}>DEVICES USED</h6>
                {(stats.activeDevices || []).length > 0 ? (
                  (stats.activeDevices || []).map((d, idx) => (
                    <div key={idx} className="mb-2">
                      <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: '0.85rem' }}>
                        <span className="fw-medium">{d.device || 'Desktop'}</span>
                        <span className="text-muted">{d.count} opens</span>
                      </div>
                      <div className="progress" style={{ height: '6px', borderRadius: '4px' }}>
                        <div 
                          className="progress-bar bg-primary" 
                          role="progressbar" 
                          style={{ width: `${Math.min(100, (d.count / (stats.emailsOpened || 1)) * 100)}%` }} 
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.8rem' }}>Desktop (default)</p>
                )}
              </div>

              {/* Browsers */}
              <div className="col-12 col-sm-6">
                <h6 className="fw-semibold text-muted mb-2" style={{ fontSize: '0.8rem' }}>MAIL CLIENT / BROWSER</h6>
                {(stats.topBrowsers || []).length > 0 ? (
                  (stats.topBrowsers || []).map((b, idx) => (
                    <div key={idx} className="mb-2">
                      <div className="d-flex justify-content-between align-items-center mb-1" style={{ fontSize: '0.85rem' }}>
                        <span className="fw-medium">{b.browser || 'Browser'}</span>
                        <span className="text-muted">{b.count}</span>
                      </div>
                      <div className="progress" style={{ height: '6px', borderRadius: '4px' }}>
                        <div 
                          className="progress-bar bg-success" 
                          role="progressbar" 
                          style={{ width: `${Math.min(100, (b.count / (stats.emailsOpened || 1)) * 100)}%` }} 
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted" style={{ fontSize: '0.8rem' }}>Chrome / Mail App</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 5: Template Performance Ranking Table */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="glass-card p-4">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Email Subject & Template Performance
                </h5>
                <p className="text-muted m-0" style={{ fontSize: '0.8rem' }}>Compare open rates and conversion across email templates</p>
              </div>
              <FiAward className="text-warning" size={22} />
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr className="table-light">
                    <th>EMAIL SUBJECT LINE / TEMPLATE</th>
                    <th className="text-center">SENT</th>
                    <th className="text-center">OPENS</th>
                    <th className="text-center">OPEN RATE</th>
                    <th>PERFORMANCE BAR</th>
                  </tr>
                </thead>
                <tbody>
                  {templatePerformance.length > 0 ? (
                    templatePerformance.map((t, idx) => (
                      <tr key={idx}>
                        <td className="fw-semibold" style={{ maxWidth: '300px' }}>
                          <div className="text-truncate">{t.subject}</div>
                        </td>
                        <td className="text-center fw-bold">{t.totalSent}</td>
                        <td className="text-center text-success fw-bold">{t.opens}</td>
                        <td className="text-center">
                          <span className={`badge ${t.openRate >= 30 ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
                            {t.openRate}%
                          </span>
                        </td>
                        <td style={{ width: '200px' }}>
                          <div className="progress" style={{ height: '8px', borderRadius: '4px' }}>
                            <div 
                              className={`progress-bar ${t.openRate >= 40 ? 'bg-success' : t.openRate >= 20 ? 'bg-primary' : 'bg-warning'}`}
                              style={{ width: `${Math.max(5, t.openRate)}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="text-center py-3 text-muted">
                        No subject template performance stats available yet. Send campaigns to measure performance!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Row 6: Detailed Live Tracking Logs Table */}
      <div className="row mb-4">
        <div className="col-12">
          <div className="glass-card p-4">
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between mb-3 gap-3">
              <div>
                <h5 className="fw-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                  Live Tracking Event Log
                </h5>
                <p className="text-muted m-0" style={{ fontSize: '0.8rem' }}>
                  Detailed tracking stream for individual buyer opens
                </p>
              </div>

              {/* Filters */}
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="position-relative">
                  <FiSearch className="position-absolute top-50 start-0 translate-middle-y ms-2 text-muted" size={14} />
                  <input
                    type="text"
                    className="form-control form-control-sm ps-4"
                    placeholder="Search recipient or company..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ width: '220px', borderRadius: '8px' }}
                  />
                </div>

                <select
                  className="form-select form-select-sm"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  style={{ width: '130px', borderRadius: '8px' }}
                >
                  <option value="ALL">All Logs</option>
                  <option value="OPENED">Opened Only</option>
                  <option value="UNOPENED">Unopened</option>
                </select>
              </div>
            </div>

            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0" style={{ fontSize: '0.85rem' }}>
                <thead>
                  <tr className="table-light">
                    <th>RECIPIENT</th>
                    <th>COMPANY</th>
                    <th className="text-center">STATUS</th>
                    <th className="text-center">OPEN COUNT</th>
                    <th>LAST OPENED</th>
                    <th>LOCATION</th>
                    <th>DEVICE</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTrackingLogs.length > 0 ? (
                    filteredTrackingLogs.map((log) => {
                      const email = log.recipientEmail || log.leadId?.email || 'Unknown';
                      const company = log.company || log.leadId?.companyName || 'N/A';
                      const lastOpen = log.lastOpenedAt ? new Date(log.lastOpenedAt).toLocaleString() : '-';

                      return (
                        <tr key={log._id}>
                          <td className="fw-semibold">{email}</td>
                          <td>{company}</td>
                          <td className="text-center">
                            {log.opened ? (
                              <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1" style={{ borderRadius: '6px' }}>
                                <FiEye size={12} className="me-1" /> Opened
                              </span>
                            ) : (
                              <span className="badge bg-secondary-subtle text-secondary px-2 py-1" style={{ borderRadius: '6px' }}>
                                Delivered
                              </span>
                            )}
                          </td>
                          <td className="text-center font-monospace fw-bold">
                            {log.openCount || 0}
                          </td>
                          <td className="text-muted" style={{ fontSize: '0.8rem' }}>{lastOpen}</td>
                          <td>
                            <span className="d-flex align-items-center gap-1 text-muted" style={{ fontSize: '0.8rem' }}>
                              <FiMapPin size={12} /> {log.country || 'Unknown'}{log.city && log.city !== 'Unknown' ? `, ${log.city}` : ''}
                            </span>
                          </td>
                          <td>
                            <span className="badge bg-light text-dark border">
                              {log.deviceType || 'Desktop'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="text-center py-4 text-muted">
                        No email tracking events match your search criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analytics;
