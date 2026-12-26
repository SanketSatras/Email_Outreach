import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api, useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';
import { cleanCompanyName } from '../utils/cleaner';
import { 
  FiMail, FiSend, FiClock, FiPaperclip, FiInfo, 
  FiRefreshCw, FiTrash2, FiChevronLeft, FiChevronRight, FiSliders, FiEye 
} from 'react-icons/fi';

const EmailModule = () => {
  const location = useLocation();
  const { user } = useAuth();
  const selectedContactIdsFromState = location.state?.selectedContactIds;

  // Compose states
  const [recipientType, setRecipientType] = useState('bulk'); // 'single' or 'bulk'
  const [singleEmail, setSingleEmail] = useState('');
  const [targetContactIds, setTargetContactIds] = useState(selectedContactIdsFromState || []);
  const [contactsList, setContactsList] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  
  // Recipient search and dropdown controls
  const [recipientSearch, setRecipientSearch] = useState('');
  const [showRecipientDropdown, setShowRecipientDropdown] = useState(false);

  // Single email autocomplete controls
  const [singleEmailSearch, setSingleEmailSearch] = useState('');
  const [showSingleDropdown, setShowSingleDropdown] = useState(false);

  // Helper to clean HTML entities & scraping artifacts in display names
  const cleanHtmlText = (str) => {
    if (!str) return '';
    return cleanCompanyName(str);
  };

  // Tab state for body editor: 'edit' or 'preview'
  const [bodyTab, setBodyTab] = useState('edit');

  // Client-side interpolation to show live preview with real contact data
  const interpolate = (text, contact) => {
    if (!text || !contact) return text || '';
    return text
      .replace(/\{\{company\}\}/gi, contact.companyName || '[Company]')
      .replace(/\{\{name\}\}/gi, contact.contactPerson || '[Contact Name]')
      .replace(/\{\{country\}\}/gi, contact.country || '[Country]')
      .replace(/\{\{email\}\}/gi, contact.email || '[Email]')
      .replace(/\{\{website\}\}/gi, contact.website || '[Website]')
      .replace(/\{\{category\}\}/gi, contact.category || '[Category]');
  };

  // Pick the first selected contact as the preview contact
  const previewContacts = recipientType === 'single'
    ? [{
        companyName: singleEmail ? singleEmail.split('@')[0] : 'Company Name',
        contactPerson: 'Purchasing Manager',
        email: singleEmail || 'recipient@example.com',
        country: 'India',
        website: 'https://example.com',
        category: 'General'
      }]
    : contactsList.filter(c => targetContactIds.includes(c._id));
  const [previewIndex, setPreviewIndex] = useState(0);
  const previewContact = previewContacts[Math.min(previewIndex, previewContacts.length - 1)] || null;

  // Sync state if redirected from Contact Management with selected IDs
  // If exactly 1 contact was selected → auto-switch to Single Email mode
  useEffect(() => {
    if (!selectedContactIdsFromState || selectedContactIdsFromState.length === 0) return;

    if (selectedContactIdsFromState.length === 1) {
      // Single contact selected: switch to Single Email and wait for contacts to load
      setRecipientType('single');
      setTargetContactIds(selectedContactIdsFromState);
    } else {
      // Multiple contacts: use Bulk Mail mode
      setRecipientType('bulk');
      setTargetContactIds(selectedContactIdsFromState);
    }
  }, [selectedContactIdsFromState]);

  // After contacts list loads, populate singleEmail if in single mode with a pre-selected contact
  useEffect(() => {
    if (
      recipientType === 'single' &&
      targetContactIds.length === 1 &&
      contactsList.length > 0 &&
      !singleEmail
    ) {
      const found = contactsList.find(c => c._id === targetContactIds[0]);
      if (found) setSingleEmail(found.email);
    }
  }, [contactsList, recipientType, targetContactIds]);

  // Default sample email template
  const defaultSubject = 'Premium Handmade Singing Bowls catalog for {{company}}';
  const defaultBody = `Hello {{name}},\n\nWe noticed {{company}} imports high quality wellness products in {{country}} and we would love to introduce our authentic, hand-hammered Tibetan singing bowls. \n\nOur bowls are made with traditional 7-metal alloys and are highly sought after by yoga studios, meditation centers, and sound healing therapists for chakra balancing and relaxation.\n\nPlease let us know if you'd like us to send our latest product catalog and wholesale price sheet.\n\nBest regards,\nOutreach Manager`;
  
  const [subject, setSubject] = useState(defaultSubject);
  const [body, setBody] = useState(defaultBody);
  const [attachments, setAttachments] = useState([]);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');

  // Logs / Queue states
  const [logs, setLogs] = useState([]);
  const [logsPage, setLogsPage] = useState(1);
  const [logsTotalPages, setLogsTotalPages] = useState(1);
  const [logsStatusFilter, setLogsStatusFilter] = useState('');
  const [sending, setSending] = useState(false);
  
  // Test email state
  const [testEmailOpen, setTestEmailOpen] = useState(false);
  const [testTarget, setTestTarget] = useState('');
  const [testing, setTesting] = useState(false);

  // Load Contacts and Templates on start
  const loadComposerData = async () => {
    try {
      const contactsRes = await api.get('/contacts', { params: { limit: 1000 } });
      if (contactsRes.data.success) {
        setContactsList(contactsRes.data.contacts);
      }
      
      const templatesRes = await api.get('/templates');
      if (templatesRes.data.success) {
        setTemplates(templatesRes.data.templates);
      }
    } catch (err) {
      toast.error('Failed to load composer resources.');
    }
  };

  const loadLogs = async () => {
    try {
      const res = await api.get('/emails/logs', {
        params: { page: logsPage, status: logsStatusFilter }
      });
      if (res.data.success) {
        setLogs(res.data.logs);
        setLogsTotalPages(res.data.pagination.pages);
      }
    } catch (err) {
      console.error('Failed to load email logs:', err.message);
    }
  };

  useEffect(() => {
    loadComposerData();
  }, []);

  useEffect(() => {
    loadLogs();
  }, [logsPage, logsStatusFilter]);

  // Real-time tracking update listener
  useEffect(() => {
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const socket = io(socketUrl, { withCredentials: true });

    socket.on('emailOpened', () => {
      loadLogs();
    });

    socket.on('emailTracked', () => {
      loadLogs();
    });

    return () => socket.disconnect();
  }, []);

  // Handle template selection auto-fill
  const handleTemplateChange = (e) => {
    const tId = e.target.value;
    setSelectedTemplateId(tId);
    if (!tId) {
      // Restore the default sample template when "Start from Scratch" is selected
      setSubject(defaultSubject);
      setBody(defaultBody);
      return;
    }
    const found = templates.find(t => t._id === tId);
    if (found) {
      setSubject(found.subject);
      setBody(found.body);
      toast.success(`Loaded template: ${found.name}`);
    }
  };

  // Cursor tag injection helper
  const insertTag = (tag) => {
    const textarea = document.getElementById('emailBody');
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentVal = textarea.value;
    const newVal = currentVal.substring(0, start) + tag + currentVal.substring(end);
    setBody(newVal);
    
    // Maintain cursor focus
    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = start + tag.length;
    }, 0);
  };

  // Trigger campaign send
  const handleSendCampaign = async (e) => {
    e.preventDefault();
    if (sending) return;
    if (!subject || !body) {
      return toast.error('Subject and Body are required.');
    }

    setSending(true);
    let finalContactIds = [];

    if (recipientType === 'single') {
      if (!singleEmail) {
        setSending(false);
        return toast.error('Please enter a recipient email address.');
      }
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(singleEmail)) {
        setSending(false);
        return toast.error('Please enter a valid email address.');
      }

      // Check if contact already exists locally
      const existing = contactsList.find(c => c.email.toLowerCase() === singleEmail.toLowerCase());
      if (existing) {
        finalContactIds = [existing._id];
      } else {
        // Register manual recipient contact in DB
        try {
          const createRes = await api.post('/contacts', {
            companyName: singleEmail.split('@')[0],
            email: singleEmail,
            category: 'Individual',
            status: 'Active'
          });
          if (createRes.data.success) {
            finalContactIds = [createRes.data.contact._id];
            setContactsList(prev => [...prev, createRes.data.contact]);
          }
        } catch (err) {
          setSending(false);
          return toast.error(err.response?.data?.message || 'Failed to initialize recipient contact.');
        }
      }
    } else {
      finalContactIds = targetContactIds;
      if (finalContactIds.length === 0) {
        setSending(false);
        return toast.error('Please specify at least one recipient.');
      }
    }

    const formData = new FormData();
    formData.append('subject', subject);
    formData.append('body', body);
    
    finalContactIds.forEach(id => formData.append('contactIds', id));
    if (selectedTemplateId) formData.append('templateId', selectedTemplateId);
    
    if (isScheduled && scheduledFor) {
      formData.append('scheduledFor', scheduledFor);
    }

    // Attachments files
    for (let i = 0; i < attachments.length; i++) {
      formData.append('files', attachments[i]);
    }

    try {
      const res = await api.post('/emails/bulk', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success) {
        toast.success(res.data.message);
        // Reset compose values
        setSubject(defaultSubject);
        setBody(defaultBody);
        setAttachments([]);
        setTargetContactIds([]);
        setSingleEmail('');
        setIsScheduled(false);
        setScheduledFor('');
        setSelectedTemplateId('');
        document.getElementById('fileInput').value = '';
        
        // Refresh logs list
        loadLogs();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Outreach send campaign failed.');
    } finally {
      setSending(false);
    }
  };

  // Test send SMTP configuration
  const handleTestEmail = async (e) => {
    e.preventDefault();
    if (!testTarget) return;

    setTesting(true);
    try {
      const res = await api.post('/emails/test', { toEmail: testTarget });
      if (res.data.success) {
        toast.success(res.data.message);
        setTestEmailOpen(false);
        setTestTarget('');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Test email configuration failed.');
    } finally {
      setTesting(false);
    }
  };

  // Retry sending failed log
  const handleRetry = async (id) => {
    toast.loading('Attempting redelivery...', { id: 'retry-toast' });
    try {
      const res = await api.post(`/emails/retry/${id}`);
      if (res.data.success) {
        toast.success(res.data.message, { id: 'retry-toast' });
        loadLogs();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Redelivery failed.', { id: 'retry-toast' });
    }
  };

  // Delete Log record
  const handleDeleteLog = async (id) => {
    try {
      const res = await api.delete(`/emails/logs/${id}`);
      if (res.data.success) {
        toast.success('Log record removed.');
        loadLogs();
      }
    } catch (err) {
      toast.error('Failed to delete log.');
    }
  };

  return (
    <div className="container-fluid p-0 text-start">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold m-0">Outreach Mailer</h2>
          <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>Send product presentations and track delivery status</p>
        </div>
        <button 
          onClick={() => setTestEmailOpen(true)}
          className="btn btn-sm btn-outline-secondary py-2 px-3 glass-card"
        >
          Send Test Email
        </button>
      </div>

      <div className="row g-4">
        {/* Compose Form */}
        <div className="col-12 col-xl-7">
          <div className="glass-card p-4 border h-100 bg-white">
            <h5 className="fw-bold mb-4" style={{ fontSize: '1rem' }}>Compose Outreach Sequence</h5>
            
            <form onSubmit={handleSendCampaign}>
              {/* Recipient Mode Selection */}
              <div className="mb-3">
                <label className="form-label fw-semibold" style={{ fontSize: '0.85rem' }}>Recipients *</label>
                <div className="d-flex gap-3 mb-2.5">
                  <div className="form-check">
                    <input 
                      className="form-check-input" 
                      type="radio" 
                      name="recipientType" 
                      id="recipSingle" 
                      value="single" 
                      checked={recipientType === 'single'} 
                      onChange={() => setRecipientType('single')}
                    />
                    <label className="form-check-label" htmlFor="recipSingle" style={{ fontSize: '0.8rem' }}>
                      Single Email
                    </label>
                  </div>
                  <div className="form-check">
                    <input 
                      className="form-check-input" 
                      type="radio" 
                      name="recipientType" 
                      id="recipBulk" 
                      value="bulk" 
                      checked={recipientType === 'bulk'} 
                      onChange={() => setRecipientType('bulk')}
                    />
                    <label className="form-check-label" htmlFor="recipBulk" style={{ fontSize: '0.8rem' }}>
                      Bulk Mail
                    </label>
                  </div>
                </div>

                {recipientType === 'single' ? (
                  /* Single Email Input with Contact Autocomplete */
                  <div className="position-relative">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Search contact or type email address..."
                      value={singleEmail || singleEmailSearch}
                      onChange={(e) => {
                        setSingleEmailSearch(e.target.value);
                        setSingleEmail(e.target.value);
                        setShowSingleDropdown(true);
                      }}
                      onFocus={() => setShowSingleDropdown(true)}
                      autoComplete="off"
                      id="singleEmailInput"
                    />

                    {/* Dismiss backdrop */}
                    {showSingleDropdown && (
                      <div
                        className="position-fixed top-0 start-0 w-100 h-100"
                        style={{ zIndex: 998 }}
                        onClick={() => setShowSingleDropdown(false)}
                      />
                    )}

                    {/* Autocomplete Dropdown */}
                    {showSingleDropdown && (
                      <div
                        className="position-absolute w-100 bg-white border rounded shadow-lg overflow-auto"
                        style={{ top: '100%', marginTop: '4px', maxHeight: '220px', zIndex: 999 }}
                      >
                        {(() => {
                          const q = (singleEmail || singleEmailSearch || '').toLowerCase();
                          const filtered = contactsList.filter(c =>
                            !q ||
                            (c.email || '').toLowerCase().includes(q) ||
                            (c.companyName || '').toLowerCase().includes(q) ||
                            (c.country || '').toLowerCase().includes(q)
                          ).slice(0, 60);

                          if (filtered.length === 0) {
                            return (
                              <div className="px-3 py-2 text-muted" style={{ fontSize: '0.8rem' }}>
                                No matching contacts. You can still type any email address.
                              </div>
                            );
                          }

                          return (
                            <div className="list-group list-group-flush">
                              {filtered.map(c => (
                                <button
                                  key={c._id}
                                  type="button"
                                  className="list-group-item list-group-item-action d-flex align-items-center gap-3 py-2 px-3 border-0"
                                  style={{ fontSize: '0.83rem' }}
                                  onClick={() => {
                                    setSingleEmail(c.email);
                                    setSingleEmailSearch(c.email);
                                    setShowSingleDropdown(false);
                                  }}
                                >
                                  {/* Avatar circle */}
                                  <div
                                    style={{
                                      width: '30px', height: '30px', borderRadius: '50%',
                                      background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                                      color: '#fff', fontWeight: 700, fontSize: '0.7rem',
                                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                                      flexShrink: 0
                                    }}
                                  >
                                    {(c.companyName || c.email || '?')[0].toUpperCase()}
                                  </div>
                                  <div className="text-start overflow-hidden">
                                    <div className="fw-semibold text-truncate" style={{ color: '#1e293b' }}>
                                      {cleanHtmlText(c.companyName) || '—'}
                                    </div>
                                    <div className="text-muted text-truncate" style={{ fontSize: '0.75rem' }}>
                                      {c.email}{c.country ? ` · ${c.country}` : ''}
                                    </div>
                                  </div>
                                  <span
                                    className="ms-auto badge"
                                    style={{ background: '#f1f5f9', color: '#64748b', fontSize: '0.65rem', flexShrink: 0 }}
                                  >
                                    {c.category || 'Contact'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    <small className="text-secondary mt-1 d-block" style={{ fontSize: '0.72rem' }}>
                      Pick a saved contact or type any email address directly.
                    </small>
                  </div>
                ) : (
                  /* Bulk Mail Selector Mode */
                  <div className="position-relative">
                    {/* Search input to easily search and add contacts */}
                    <div className="input-group mb-2">
                      <input 
                        type="text" 
                        className="form-control form-control-sm" 
                        placeholder="Search by company name, email, or country to add recipients..." 
                        value={recipientSearch}
                        onChange={(e) => {
                          setRecipientSearch(e.target.value);
                          setShowRecipientDropdown(true);
                        }}
                        onFocus={() => setShowRecipientDropdown(true)}
                      />
                      {recipientSearch && (
                        <button 
                          type="button" 
                          className="btn btn-sm btn-outline-secondary" 
                          onClick={() => setRecipientSearch('')}
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {/* Quick selection helpers */}
                    <div className="d-flex gap-2 mb-2 flex-wrap align-items-center">
                      <button 
                        type="button" 
                        className="btn btn-xs btn-outline-warning text-warning border-warning-subtle py-1 px-2" 
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => {
                          const fuIds = contactsList
                            .filter(c => c.firstEmailSent || c.status === 'Follow Up' || c.status === 'Follow Up Sent' || c.currentStatus?.startsWith('FOLLOW_UP'))
                            .map(c => c._id);
                          setTargetContactIds(fuIds);
                        }}
                      >
                        ⚡ Select Follow-up Contacts Only
                      </button>
                      <button 
                        type="button" 
                        className="btn btn-xs btn-outline-secondary py-1 px-2" 
                        style={{ fontSize: '0.75rem' }}
                        onClick={() => {
                          setTargetContactIds(contactsList.map(c => c._id));
                        }}
                      >
                        Select All ({contactsList.length})
                      </button>
                      {targetContactIds.length > 0 && (
                        <button 
                          type="button" 
                          className="btn btn-xs btn-outline-danger py-1 px-2 ms-auto" 
                          style={{ fontSize: '0.75rem' }}
                          onClick={() => setTargetContactIds([])}
                        >
                          Clear All
                        </button>
                      )}
                    </div>

                    {/* Dropdown list for matching contacts */}
                    {showRecipientDropdown && (
                      <>
                        <div 
                          className="position-fixed top-0 start-0 w-100 h-100" 
                          style={{ zIndex: 998 }} 
                          onClick={() => setShowRecipientDropdown(false)}
                        />
                        <div 
                          className="position-absolute w-100 bg-white border rounded shadow-lg overflow-auto mt-0" 
                          style={{ maxHeight: '200px', zIndex: 999 }}
                        >
                          <div className="list-group list-group-flush">
                            {contactsList.filter(c => {
                              const searchLower = recipientSearch.toLowerCase();
                              return (
                                (c.companyName || '').toLowerCase().includes(searchLower) ||
                                (c.email || '').toLowerCase().includes(searchLower) ||
                                (c.country || '').toLowerCase().includes(searchLower)
                              );
                            }).slice(0, 100).map(c => {
                              const isSelected = targetContactIds.includes(c._id);
                              return (
                                <button
                                  type="button"
                                  key={c._id}
                                  className={`list-group-item list-group-item-action d-flex justify-content-between align-items-center py-2 px-3 border-0 ${
                                    isSelected ? 'bg-light text-primary fw-semibold' : ''
                                  }`}
                                  onClick={() => {
                                    if (isSelected) {
                                      setTargetContactIds(prev => prev.filter(id => id !== c._id));
                                    } else {
                                      setTargetContactIds(prev => [...prev, c._id]);
                                    }
                                  }}
                                >
                                  <div className="text-start">
                                    <div style={{ fontSize: '0.85rem' }}>{cleanHtmlText(c.companyName)}</div>
                                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>{c.email} {c.country ? `(${c.country})` : ''}</div>
                                  </div>
                                  {isSelected ? (
                                    <span className="badge bg-primary rounded-pill">Selected</span>
                                  ) : (
                                    <span className="text-muted" style={{ fontSize: '0.75rem' }}>Click to select</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    {/* Display container of currently selected recipients */}
                    {targetContactIds.length > 0 ? (
                      <div 
                        className="border rounded p-2 bg-light d-flex flex-wrap gap-2 overflow-auto" 
                        style={{ maxHeight: '110px' }}
                      >
                        {targetContactIds.map(id => {
                          const c = contactsList.find(x => x._id === id);
                          if (!c) return null;
                          return (
                            <div 
                              key={id} 
                              className="badge bg-primary text-white d-flex align-items-center gap-2 py-2 px-2.5 rounded border"
                              style={{ fontSize: '0.75rem', fontWeight: '500' }}
                            >
                              <span>{cleanHtmlText(c.companyName)}</span>
                              <span className="opacity-75">({c.email})</span>
                              <button 
                                type="button" 
                                className="btn-close btn-close-white ms-1" 
                                style={{ fontSize: '0.55rem', padding: 0 }}
                                onClick={() => setTargetContactIds(prev => prev.filter(x => x !== id))}
                                aria-label="Remove"
                              />
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div 
                        className="text-muted border rounded p-3 text-center bg-light" 
                        style={{ fontSize: '0.8rem' }}
                      >
                        No recipients selected. Use the search input above to add contacts or select them from the Contacts Directory.
                      </div>
                    )}
                    
                    <small className="text-secondary mt-1 d-block" style={{ fontSize: '0.75rem' }}>
                      Selected: <strong>{targetContactIds.length}</strong> recipient(s).
                    </small>
                  </div>
                )}
              </div>

              {/* Template Selector */}
              <div className="mb-3">
                <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Apply Template</label>
                <select className="form-select" value={selectedTemplateId} onChange={handleTemplateChange}>
                  <option value="">Start from Scratch</option>
                  {templates.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
                </select>
              </div>

              {/* Subject */}
              <div className="mb-3">
                <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Subject Line *</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="e.g. Premium Handmade Singing Bowls catalog for {{company}}"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              {/* Helper variables panel */}
              <div className="mb-2 d-flex flex-wrap align-items-center gap-2">
                <span className="text-muted" style={{ fontSize: '0.75rem', fontWeight: '500' }}>Insert Variables:</span>
                <button type="button" onClick={() => insertTag('{{company}}')} className="btn btn-sm btn-light py-1 px-2.5 border" style={{ fontSize: '0.75rem' }}>Company</button>
                <button type="button" onClick={() => insertTag('{{name}}')} className="btn btn-sm btn-light py-1 px-2.5 border" style={{ fontSize: '0.75rem' }}>Contact Name</button>
                <button type="button" onClick={() => insertTag('{{country}}')} className="btn btn-sm btn-light py-1 px-2.5 border" style={{ fontSize: '0.75rem' }}>Country</button>
                <button type="button" onClick={() => insertTag('{{website}}')} className="btn btn-sm btn-light py-1 px-2.5 border" style={{ fontSize: '0.75rem' }}>Website</button>
              </div>

              {/* Body Content — Edit / Live Preview Tabs */}
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold mb-0" style={{ fontSize: '0.8rem' }}>Email Body *</label>
                  <div className="d-flex gap-1">
                    <button
                      type="button"
                      onClick={() => setBodyTab('edit')}
                      className={`btn btn-sm py-1 px-3 border ${ bodyTab === 'edit' ? 'btn-dark text-white' : 'btn-light text-secondary' }`}
                      style={{ fontSize: '0.75rem', borderRadius: '6px 6px 0 0', borderBottom: 'none' }}
                    >
                      ✏️ Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setBodyTab('preview')}
                      className={`btn btn-sm py-1 px-3 border ${ bodyTab === 'preview' ? 'btn-primary text-white' : 'btn-light text-secondary' }`}
                      style={{ fontSize: '0.75rem', borderRadius: '6px 6px 0 0', borderBottom: 'none' }}
                    >
                      👁 Live Preview
                    </button>
                  </div>
                </div>

                {bodyTab === 'edit' ? (
                  <textarea
                    id="emailBody"
                    className="form-control"
                    style={{ height: '200px', fontFamily: 'monospace', fontSize: '0.9rem', borderRadius: '0 6px 6px 6px' }}
                    placeholder="Hello {{name}},&#10;&#10;We noticed {{company}} imports high quality wellness products in {{country}}..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                  />
                ) : (
                  <div
                    className="border bg-white overflow-hidden"
                    style={{ borderRadius: '0 6px 6px 6px', fontFamily: 'Arial, sans-serif' }}
                  >
                    {previewContacts.length === 0 ? (
                      <div className="text-center text-muted py-5">
                        <div style={{ fontSize: '2rem' }}>👥</div>
                        <div style={{ fontSize: '0.82rem', marginTop: '8px' }}>Select recipients above to see personalized email previews.</div>
                      </div>
                    ) : (
                      <>
                        {/* Contact pills strip */}
                        <div
                          className="d-flex align-items-center gap-1 px-3 py-2 border-bottom"
                          style={{ backgroundColor: '#f8f9ff', overflowX: 'auto', flexWrap: 'nowrap' }}
                        >
                          <span style={{ fontSize: '0.72rem', color: '#64748b', whiteSpace: 'nowrap', fontWeight: 600 }}>
                            {previewContacts.length} recipient{previewContacts.length > 1 ? 's' : ''}:
                          </span>
                          {previewContacts.map((c, idx) => (
                            <button
                              key={c._id}
                              type="button"
                              onClick={() => setPreviewIndex(idx)}
                              title={cleanHtmlText(c.companyName)}
                              style={{
                                flexShrink: 0,
                                fontSize: '0.72rem',
                                padding: '3px 10px',
                                borderRadius: '20px',
                                border: idx === previewIndex ? '2px solid #6366f1' : '1px solid #d1d5db',
                                background: idx === previewIndex ? '#6366f1' : '#fff',
                                color: idx === previewIndex ? '#fff' : '#374151',
                                fontWeight: idx === previewIndex ? 700 : 400,
                                cursor: 'pointer',
                                maxWidth: '140px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                            >
                              {idx + 1}. {cleanHtmlText(c.companyName)}
                            </button>
                          ))}
                        </div>

                        {/* Email preview card */}
                        <div className="p-3">
                          {/* Navigation header */}
                          <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                            <div style={{ fontSize: '0.78rem', color: '#6366f1' }}>
                              🔍 <strong>{cleanHtmlText(previewContact.companyName)}</strong>
                              <span style={{ color: '#94a3b8', fontWeight: 400 }}> · {previewContact.email}</span>
                              {previewContact.country && (
                                <span className="ms-2 badge" style={{ background: '#f1f5f9', color: '#475569', fontWeight: 500, fontSize: '0.7rem' }}>
                                  📍 {previewContact.country}
                                </span>
                              )}
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                                {previewIndex + 1} / {previewContacts.length}
                              </span>
                              <button
                                type="button"
                                disabled={previewIndex === 0}
                                onClick={() => setPreviewIndex(i => i - 1)}
                                className="btn btn-sm btn-light border px-2 py-1"
                                style={{ fontSize: '0.75rem', lineHeight: 1 }}
                              >
                                ‹ Prev
                              </button>
                              <button
                                type="button"
                                disabled={previewIndex === previewContacts.length - 1}
                                onClick={() => setPreviewIndex(i => i + 1)}
                                className="btn btn-sm btn-light border px-2 py-1"
                                style={{ fontSize: '0.75rem', lineHeight: 1 }}
                              >
                                Next ›
                              </button>
                            </div>
                          </div>

                          {/* Full HTML Email Preview in iframe */}
                          {(() => {
                            const interpolatedBody = interpolate(body, previewContact);
                            const interpolatedSubject = interpolate(subject, previewContact);
                            const toName = cleanHtmlText(previewContact.companyName) || previewContact.email;
                            const toEmail = previewContact.email;

                            // Detect if body is HTML or plain text
                            const isHtml = /<[a-z][\s\S]*>/i.test(interpolatedBody);

                            // If HTML: use as-is. If plain text: convert \n\n → <p>, \n → <br>
                            const bodyHtml = isHtml
                              ? interpolatedBody
                              : interpolatedBody
                                  .split(/\n\n+/)
                                  .map(para => para.trim())
                                  .filter(Boolean)
                                  .map(para => `<p style="margin:0 0 16px 0;color:#334155;font-size:14.5px;line-height:1.75;">${para.replace(/\n/g, '<br/>')}</p>`)
                                  .join('');

                            // Build the email chrome (From/To/Subject strip)
                            const senderEmail = user?.smtpSettings?.user || user?.email || 'outreach@yourdomain.com';
                            const senderName = user?.username || 'Outreach Manager';
                            const metaStrip = `
                              <div style="background:#fff;border:1px solid #e2e8f0;border-radius:10px 10px 0 0;padding:14px 20px;border-bottom:none;font-family:'Segoe UI',Arial,sans-serif;">
                                <div style="display:flex;gap:6px;font-size:12px;color:#64748b;padding:3px 0;"><strong style="color:#334155;min-width:52px;">From:</strong> ${senderName} &lt;${senderEmail}&gt;</div>
                                <div style="display:flex;gap:6px;font-size:12px;color:#64748b;padding:3px 0;"><strong style="color:#334155;min-width:52px;">To:</strong> ${toName} &lt;${toEmail}&gt;</div>
                                <div style="display:flex;gap:6px;font-size:12px;color:#64748b;padding:3px 0;"><strong style="color:#334155;min-width:52px;">Subject:</strong> ${interpolatedSubject}</div>
                              </div>`;

                            // If the body is already full HTML (has <html> or <body> tag), inject meta strip before it
                            const isFullDocument = /<html[\s>]/i.test(interpolatedBody);

                            let emailHtml;
                            if (isFullDocument) {
                              // Insert the meta strip right after <body> tag
                              emailHtml = interpolatedBody.replace(
                                /(<body[^>]*>)/i,
                                `$1<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:660px;margin:0 auto;padding:16px 0;">${metaStrip}</div>`
                              );
                            } else {
                              // Wrap body content in a clean email shell with meta strip
                              emailHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<style>
  * { box-sizing: border-box; }
  body { background: #f0f4f8; margin: 0; padding: 16px; font-family: 'Segoe UI', Arial, sans-serif; }
  .email-shell { max-width: 640px; margin: 0 auto; border-radius: 0 0 10px 10px; border: 1px solid #e2e8f0; border-top: none; background: #fff; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); }
  .email-content { padding: 28px 32px; }
</style>
</head>
<body>
${metaStrip}
<div class="email-shell">
  <div class="email-content">
    ${bodyHtml}
  </div>
</div>
</body>
</html>`;
                            }

                            return (
                              <iframe
                                key={interpolatedBody + toEmail}
                                title="email-preview"
                                srcDoc={emailHtml}
                                sandbox="allow-same-origin"
                                style={{
                                  width: '100%',
                                  height: '540px',
                                  border: 'none',
                                  borderRadius: '0 0 8px 8px',
                                  background: '#f0f4f8',
                                  display: 'block',
                                }}
                              />
                            );
                          })()}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Attachments */}
              <div className="mb-4">
                <label className="form-label fw-semibold d-flex align-items-center gap-1" style={{ fontSize: '0.8rem' }}>
                  <FiPaperclip />
                  <span>Attach Presentation Catalogs (PDF/PPT/PPTX)</span>
                </label>
                <input 
                  type="file" 
                  id="fileInput"
                  multiple
                  className="form-control"
                  onChange={(e) => setAttachments(Array.from(e.target.files))}
                />
              </div>

              {/* Schedule Panel */}
              <div className="mb-4 p-3 bg-light rounded border">
                <div className="form-check text-start">
                  <input 
                    type="checkbox" 
                    className="form-check-input" 
                    id="scheduleCheck" 
                    checked={isScheduled}
                    onChange={(e) => setIsScheduled(e.target.checked)}
                  />
                  <label className="form-check-label fw-semibold text-secondary" htmlFor="scheduleCheck" style={{ fontSize: '0.85rem' }}>
                    Schedule this outreach campaign
                  </label>
                </div>
                
                {isScheduled && (
                  <div className="mt-3">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Select Target Send Date</label>
                    <input 
                      type="date" 
                      className="form-control" 
                      value={scheduledFor}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      required={isScheduled}
                    />
                  </div>
                )}
              </div>

              {/* Submit Buttons */}
              <div className="d-flex justify-content-end gap-2">
                <button 
                  type="submit" 
                  className="btn btn-primary text-white py-2.5 px-4 d-flex align-items-center gap-2"
                  disabled={sending}
                >
                  {sending ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      <span>Initiating campaign...</span>
                    </>
                  ) : (
                    <>
                      <FiSend />
                      <span>{isScheduled ? 'Schedule Campaign' : 'Send Campaign'}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* History / Delivery Logs List */}
        <div className="col-12 col-xl-5">
          <div className="glass-card p-4 border h-100">
            <div className="d-flex justify-content-between align-items-center mb-4">
              <h5 className="fw-bold m-0" style={{ fontSize: '1rem' }}>Delivery Queue Logs</h5>
              
              {/* Filter */}
              <select 
                className="form-select form-select-sm" 
                style={{ width: '130px' }}
                value={logsStatusFilter}
                onChange={(e) => { setLogsStatusFilter(e.target.value); setLogsPage(1); }}
              >
                <option value="">All Statuses</option>
                <option value="Sent">Sent</option>
                <option value="Failed">Failed</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Pending">Pending</option>
              </select>
            </div>

            {logs.length > 0 ? (
              <div className="d-flex flex-column gap-3">
                {logs.map((log) => {
                  const tr = log.tracking || {};
                  const leadScore = log.contactId?.leadScore || tr.leadScore || 0;
                  const leadStatus = log.contactId?.leadStatus || tr.leadStatus || 'Cold';

                  return (
                    <div className="p-3 bg-light rounded border text-start position-relative shadow-sm" key={log._id}>
                      {/* Top Header Row */}
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <div>
                          <strong className="d-block" style={{ fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                            {log.contactId?.companyName || 'Unknown Recipient'}
                          </strong>
                          <span className="text-secondary" style={{ fontSize: '0.75rem' }}>
                            To: {log.contactId?.email || 'No email address'}
                          </span>
                        </div>
                        <div className="d-flex flex-column align-items-end gap-1">
                          <span className={`badge rounded-pill px-2 py-0.5 ${
                            log.status === 'Sent' ? 'bg-success-subtle text-success' :
                            log.status === 'Failed' ? 'bg-danger-subtle text-danger' :
                            log.status === 'Scheduled' ? 'bg-warning-subtle text-warning' :
                            'bg-secondary-subtle text-secondary'
                          }`} style={{ fontSize: '0.7rem' }}>
                            {log.status}
                          </span>
                          
                          {/* Tracking Open Status Badge */}
                          {tr.opened ? (
                            <span className="badge bg-success text-white border border-success-subtle px-2 py-0.5 fw-medium" style={{ fontSize: '0.68rem' }}>
                              👁 Opened ({tr.openCount}x)
                            </span>
                          ) : log.status === 'Sent' ? (
                            <span className="badge bg-secondary-subtle text-secondary px-2 py-0.5" style={{ fontSize: '0.68rem' }}>
                              ✅ Delivered (Unopened)
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Subject */}
                      <div className="text-secondary text-truncate mb-2" style={{ fontSize: '0.8rem' }}>
                        <strong>Subj:</strong> {log.subject}
                      </div>

                      {/* Lead Score & Status Pill */}
                      <div className="d-flex align-items-center gap-2 mb-2 p-1.5 rounded bg-white border" style={{ fontSize: '0.72rem' }}>
                        <span className={`badge rounded-pill ${
                          leadStatus === 'Hot' ? 'bg-danger text-white' :
                          leadStatus === 'Warm' ? 'bg-warning text-dark' :
                          'bg-secondary-subtle text-secondary'
                        }`} style={{ fontSize: '0.68rem' }}>
                          {leadStatus === 'Hot' ? '🔥 Hot' : leadStatus === 'Warm' ? '⚡ Warm' : '❄ Cold'}
                        </span>
                        <span className="fw-bold text-dark">
                          Score: {leadScore}/100
                        </span>
                      </div>

                      {/* Extended Tracking Details Box */}
                      <div className="mb-2 p-2 rounded border bg-white text-muted" style={{ fontSize: '0.72rem', lineHeight: '1.4' }}>
                        <div className="d-flex align-items-center gap-1 mb-1 fw-semibold text-dark">
                          <FiEye size={12} className="text-primary" />
                          <span>Tracking & Device Data</span>
                        </div>
                        <div className="d-flex flex-wrap gap-x-3 gap-y-1">
                          <span>
                            📍 <strong>Location:</strong> {tr.city && tr.city !== 'Unknown' ? `${tr.city}, ` : ''}{tr.country || log.contactId?.country || '—'}
                          </span>
                          <span>
                            💻 <strong>Device:</strong> {tr.browser && tr.browser !== 'Unknown' ? `${tr.browser} (${tr.operatingSystem || 'Desktop'})` : '—'}
                          </span>
                          {tr.ipAddress && (
                            <span>
                              🌐 <strong>IP:</strong> {tr.ipAddress}
                            </span>
                          )}
                        </div>
                        {tr.firstOpenedAt && (
                          <div className="mt-1 pt-1 border-top d-flex justify-content-between text-secondary" style={{ fontSize: '0.68rem' }}>
                            <span>First opened: {new Date(tr.firstOpenedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</span>
                            {tr.lastOpenedAt && (
                              <span>Last: {new Date(tr.lastOpenedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })}</span>
                            )}
                          </div>
                        )}
                      </div>

                      {log.error && (
                        <div className="mb-2 p-2 rounded bg-danger-subtle text-danger" style={{ fontSize: '0.75rem' }}>
                          <strong>Error:</strong> {log.error}
                        </div>
                      )}

                      {/* Footer Row */}
                      <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                        <span className="text-muted" style={{ fontSize: '0.7rem' }}>
                          {log.sentAt 
                            ? `Delivered: ${new Date(log.sentAt).toLocaleString()}`
                            : log.scheduledFor
                              ? `Scheduled: ${new Date(log.scheduledFor).toLocaleDateString()}`
                              : 'Queueing...'}
                        </span>
                        
                        <div className="d-flex gap-2">
                          {log.status === 'Failed' && (
                            <button 
                              onClick={() => handleRetry(log._id)} 
                              className="btn btn-sm btn-outline-primary py-0.5 px-2 d-flex align-items-center gap-1"
                              style={{ fontSize: '0.7rem' }}
                              title="Retry Delivery"
                            >
                              <FiRefreshCw size={11} />
                              <span>Retry</span>
                            </button>
                          )}
                          <button 
                            onClick={() => handleDeleteLog(log._id)} 
                            className="btn btn-sm btn-outline-danger p-1 d-flex align-items-center"
                            style={{ fontSize: '0.7rem' }}
                            title="Delete Log"
                          >
                            <FiTrash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Pagination */}
                {logsTotalPages > 1 && (
                  <div className="d-flex justify-content-between align-items-center mt-3 pt-2">
                    <span style={{ fontSize: '0.75rem' }} className="text-secondary">Page {logsPage} of {logsTotalPages}</span>
                    <div className="d-flex gap-1">
                      <button 
                        onClick={() => setLogsPage(prev => Math.max(prev - 1, 1))} 
                        className="btn btn-sm glass-card border p-1"
                        disabled={logsPage === 1}
                      >
                        <FiChevronLeft />
                      </button>
                      <button 
                        onClick={() => setLogsPage(prev => Math.min(prev + 1, logsTotalPages))} 
                        className="btn btn-sm glass-card border p-1"
                        disabled={logsPage === logsTotalPages}
                      >
                        <FiChevronRight />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
                <span className="fs-2 mb-2">📋</span>
                <span style={{ fontSize: '0.85rem' }}>No outbound logs recorded.</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Test Email Modal */}
      <AnimatePresence>
        {testEmailOpen && (
          <div 
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', zIndex: 1050, backdropFilter: 'blur(4px)' }}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card p-4 border text-start bg-white shadow-lg"
              style={{ width: '400px', maxWidth: '90%' }}
            >
              <h5 className="fw-bold mb-3">Send Connection Test Email</h5>
              <p className="text-secondary" style={{ fontSize: '0.8rem' }}>
                Verify if your SMTP credentials or connected Google OAuth tokens deliver outbound emails correctly.
              </p>

              <form onSubmit={handleTestEmail}>
                <div className="mb-4">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Recipient Test Email Address</label>
                  <input 
                    type="email" 
                    className="form-control"
                    placeholder="my-personal-inbox@gmail.com"
                    value={testTarget}
                    onChange={(e) => setTestTarget(e.target.value)}
                    required
                  />
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-secondary py-2" onClick={() => setTestEmailOpen(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary text-white py-2" disabled={testing}>
                    {testing ? 'Testing...' : 'Send Test Mail'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EmailModule;
