import React, { useState } from 'react';
import { api } from '../context/AuthContext';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { cleanCompanyName } from '../utils/cleaner';
import { FiUpload, FiGlobe, FiPlus, FiCpu, FiCheck, FiAlertTriangle, FiSearch, FiSave, FiRefreshCw } from 'react-icons/fi';

const ContactDiscovery = () => {
  // Keyword Lead Search state
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchCountry, setSearchCountry] = useState('USA');
  const [searchingKeywords, setSearchingKeywords] = useState(false);
  const [keywordResults, setKeywordResults] = useState(null);
  const [savingDiscovered, setSavingDiscovered] = useState(false);

  // Campaign State
  const [campaignStats, setCampaignStats] = useState(null);
  const [campaignExhausted, setCampaignExhausted] = useState(false);

  // URL Scraper state
  const [crawlUrl, setCrawlUrl] = useState('');
  const [crawling, setCrawling] = useState(false);
  const [crawlResults, setCrawlResults] = useState(null);

  // Manual Add state
  const [manualContact, setManualContact] = useState({
    companyName: '',
    contactPerson: '',
    email: '',
    website: '',
    country: '',
    category: 'General',
    status: 'Active'
  });
  const [adding, setAdding] = useState(false);

  // File Import state
  const [file, setFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState(null);

  // Keyword Lead Search trigger
  const handleKeywordSearch = async (e) => {
    if (e) e.preventDefault();
    if (!searchKeyword.trim()) return toast.error('Enter a search keyword.');

    const cleanKw = searchKeyword.trim();
    const cleanCountry = searchCountry.trim() || 'USA';

    setSearchingKeywords(true);
    try {
      const res = await api.post('/contacts/search-keywords', { 
        keyword: cleanKw, 
        country: cleanCountry
      });

      if (res.data.success) {
        const payload = res.data.data;
        const newResults = payload.results || [];
        const stats = payload.campaignStats || null;
        const exhausted = !!payload.campaignExhausted;

        setKeywordResults(newResults);
        setCampaignStats(stats);
        setCampaignExhausted(exhausted);

        if (newResults.length > 0) {
          toast.success(`Discovered ${newResults.length} new distinct lead(s) for your campaign!`);
        } else if (exhausted) {
          toast('No new leads available for this search. Try another keyword or location.', { icon: 'ℹ️' });
        } else {
          toast('Batch execution complete. Click Find Next Batch for more.', { icon: 'ℹ️' });
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Campaign search failed.');
    } finally {
      setSearchingKeywords(false);
    }
  };

  // Fetch next batch of distinct leads from campaign queue
  const handleNextBatch = () => {
    handleKeywordSearch(null);
  };

  // Bulk Save Discovered Keyword Leads
  const handleSaveKeywordLeads = async () => {
    if (!keywordResults || keywordResults.length === 0) return;

    setSavingDiscovered(true);
    try {
      const res = await api.post('/contacts/bulk-save', { contacts: keywordResults });
      if (res.data.success) {
        toast.success(res.data.message);
        setKeywordResults(null);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save leads.');
    } finally {
      setSavingDiscovered(false);
    }
  };

  // Crawl Website URL trigger
  const handleCrawl = async (e) => {
    e.preventDefault();
    if (!crawlUrl) return;

    setCrawling(true);
    setCrawlResults(null);
    try {
      const res = await api.post('/contacts/scrape', { url: crawlUrl });
      if (res.data.success) {
        setCrawlResults(res.data.data);
        if (res.data.data.emails.length > 0) {
          toast.success(`Discovered ${res.data.data.emails.length} email(s)!`);
        } else {
          toast.error('No public email addresses detected.');
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Crawler failure.');
    } finally {
      setCrawling(false);
    }
  };

  // Add Contact manually
  const handleManualAdd = async (e) => {
    e.preventDefault();
    if (!manualContact.companyName || !manualContact.email) {
      return toast.error('Company Name and Email are required.');
    }

    setAdding(true);
    try {
      const res = await api.post('/contacts', manualContact);
      if (res.data.success) {
        toast.success(`Added ${manualContact.companyName} successfully!`);
        setManualContact({
          companyName: '',
          contactPerson: '',
          email: '',
          website: '',
          country: '',
          category: 'General',
          status: 'Active'
        });
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to add contact.';
      toast.error(errMsg, { duration: 5000 });
    } finally {
      setAdding(false);
    }
  };

  const applyEmail = (email) => {
    setManualContact(prev => ({
      ...prev,
      email,
      companyName: crawlResults?.companyName || prev.companyName,
      website: crawlUrl
    }));
    toast.success('Applied email to manual add form below.');
  };

  // Handle Sheet import
  const handleImport = async (e) => {
    e.preventDefault();
    if (!file) return toast.error('Choose a CSV or Excel file first.');

    setImporting(true);
    setImportSummary(null);
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await api.post('/contacts/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      if (res.data.success) {
        setImportSummary(res.data.summary);
        toast.success(`Import complete! Loaded ${res.data.summary.imported} contacts.`);
        setFile(null);
        document.getElementById('importFile').value = '';
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'File import failed.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="container-fluid p-0 text-start">
      <div className="mb-4">
        <h2 className="fw-bold m-0">Contact Discovery & Scraper</h2>
        <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>Search public buyer keywords, crawl target URLs, or import spreadsheets</p>
      </div>

      <div className="row g-4 mb-4">
        {/* 1. Keyword Lead Search Card */}
        <div className="col-12 col-xl-6">
          <div className="glass-card p-4 border h-100 bg-white">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="fs-4 text-primary">🔍</span>
              <h5 className="fw-bold m-0" style={{ fontSize: '1rem' }}>Keyword Lead Discovery</h5>
            </div>
            
            <p className="text-secondary mb-2" style={{ fontSize: '0.85rem' }}>
              Search for target Singing Bowl B2B buyers (Yoga studios, Meditation centers, Sound healing practitioners, Wellness retreats).
            </p>

            <form onSubmit={handleKeywordSearch} className="mb-2">
              <div className="row g-2">
                <div className="col-6">
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. yoga center, meditation center"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    required
                  />
                </div>
                <div className="col-4">
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="Location (Area, City, State, Country...)"
                    value={searchCountry}
                    onChange={(e) => setSearchCountry(e.target.value)}
                  />
                </div>
                <div className="col-2">
                  <button 
                    type="submit" 
                    className="btn btn-primary text-white w-100 d-flex align-items-center justify-content-center"
                    disabled={searchingKeywords}
                  >
                    {searchingKeywords ? <span className="spinner-border spinner-border-sm"></span> : <FiSearch />}
                  </button>
                </div>
              </div>
            </form>

            {/* Quick Buyer Category Chips */}
            <div className="d-flex flex-wrap align-items-center gap-1.5 mb-3">
              <span className="text-muted" style={{ fontSize: '0.72rem', fontWeight: 600 }}>Quick Targets:</span>
              {[
                { label: '🧘 Yoga Center', value: 'yoga center' },
                { label: '🧘‍♀️ Yoga Studio', value: 'yoga studio' },
                { label: '🧘‍♂️ Meditation Center', value: 'meditation center' },
                { label: '🔔 Sound Healing', value: 'sound healing' },
                { label: '🌿 Wellness Retreat', value: 'wellness center' }
              ].map(chip => (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() => {
                    setSearchKeyword(chip.value);
                  }}
                  className="btn btn-xs btn-outline-secondary rounded-pill py-0 px-2"
                  style={{ fontSize: '0.72rem' }}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* Campaign Progress Dashboard & Results */}
            {campaignStats && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 p-3 bg-light rounded border">
                {/* Campaign Progress Header */}
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <h6 className="fw-bold text-primary m-0" style={{ fontSize: '0.88rem' }}>
                      Campaign Search Engine ({campaignStats.keyword} - {campaignStats.country})
                    </h6>
                    <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                      Queued Queries: {campaignStats.queriesCompleted} / {campaignStats.totalQueries} completed
                    </span>
                  </div>
                  <div className="d-flex gap-2">
                    <button 
                      onClick={handleNextBatch}
                      type="button"
                      className="btn btn-sm btn-primary text-white py-1 px-3 d-flex align-items-center gap-1.5 shadow-sm"
                      style={{ fontSize: '0.78rem' }}
                      disabled={searchingKeywords || campaignExhausted}
                    >
                      <FiRefreshCw className={searchingKeywords ? 'spin' : ''} />
                      <span>{searchingKeywords ? 'Processing...' : 'Find Next Batch'}</span>
                    </button>
                    {keywordResults && keywordResults.length > 0 && (
                      <button 
                        onClick={handleSaveKeywordLeads}
                        type="button"
                        className="btn btn-sm btn-success text-white py-1 px-3 d-flex align-items-center gap-1 shadow-sm"
                        style={{ fontSize: '0.78rem' }}
                        disabled={savingDiscovered}
                      >
                        <FiSave />
                        <span>{savingDiscovered ? 'Saving...' : 'Save All to Contacts'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Visual Progress Bar */}
                <div className="progress mb-3" style={{ height: '6px' }}>
                  <div 
                    className="progress-bar bg-primary progress-bar-striped progress-bar-animated" 
                    role="progressbar" 
                    style={{ width: `${Math.round((campaignStats.queriesCompleted / (campaignStats.totalQueries || 1)) * 100)}%` }}
                  />
                </div>

                {/* Campaign Metrics Stats Grid */}
                <div className="row g-2 mb-3">
                  <div className="col-3">
                    <div className="p-2 bg-white rounded border text-center">
                      <span className="text-muted d-block" style={{ fontSize: '0.65rem', textTransform: 'uppercase' }}>Queries Run</span>
                      <strong className="text-primary" style={{ fontSize: '0.85rem' }}>{campaignStats.queriesCompleted} / {campaignStats.totalQueries}</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="p-2 bg-white rounded border text-center">
                      <span className="text-muted d-block" style={{ fontSize: '0.65rem', textTransform: 'uppercase' }}>Found</span>
                      <strong className="text-dark" style={{ fontSize: '0.85rem' }}>{campaignStats.companiesFound}</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="p-2 bg-white rounded border text-center">
                      <span className="text-muted d-block" style={{ fontSize: '0.65rem', textTransform: 'uppercase' }}>Returned</span>
                      <strong className="text-success" style={{ fontSize: '0.85rem' }}>{campaignStats.companiesReturned}</strong>
                    </div>
                  </div>
                  <div className="col-3">
                    <div className="p-2 bg-white rounded border text-center">
                      <span className="text-muted d-block" style={{ fontSize: '0.65rem', textTransform: 'uppercase' }}>Remaining</span>
                      <strong className="text-secondary" style={{ fontSize: '0.85rem' }}>{campaignStats.remainingQueries}</strong>
                    </div>
                  </div>
                </div>

                {/* Batch Breakdown Metrics */}
                <div className="d-flex justify-content-between align-items-center mb-2 px-1">
                  <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                    Batch Results: <strong className="text-dark">{campaignStats.newLeadsInBatch} New Leads</strong> | {campaignStats.alreadyKnownCount} Already Known | {campaignStats.skippedCount} Skipped
                  </span>
                </div>

                {/* Exhausted Campaign Banner */}
                {campaignExhausted && keywordResults?.length === 0 && (
                  <div className="p-3 bg-warning-subtle text-warning-emphasis border border-warning rounded text-center my-2">
                    <FiAlertTriangle className="me-1 mb-0.5" />
                    <strong>No new leads available for this search.</strong>
                    <div style={{ fontSize: '0.78rem', marginTop: 2 }}>
                      All queries in this campaign have been processed. Try another keyword or location.
                    </div>
                  </div>
                )}

                {/* Discovered Lead Cards */}
                {keywordResults && keywordResults.length > 0 && (
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: '220px', overflowY: 'auto' }}>
                    {keywordResults.map((r, idx) => (
                      <div className="p-2.5 bg-white rounded border d-flex justify-content-between align-items-center shadow-xs" key={idx} style={{ borderLeft: '4px solid #7C3AED' }}>
                        <div>
                          <div className="d-flex align-items-center gap-2">
                            <strong className="text-body fw-semibold" style={{ fontSize: '0.85rem' }}>{cleanCompanyName(r.companyName)}</strong>
                            <a href={r.website} target="_blank" rel="noopener noreferrer" className="text-primary text-decoration-none" style={{ fontSize: '0.72rem' }}>
                              <FiGlobe size={11} className="me-0.5" />
                              {r.domain || 'website'}
                            </a>
                          </div>
                          <div className="d-flex align-items-center gap-2 mt-0.5" style={{ fontSize: '0.75rem' }}>
                            <span className="text-secondary fw-medium">{r.email || 'No public email'}</span>
                            {r.phones && r.phones.length > 0 && (
                              <span className="text-muted">| 📞 {r.phones[0]}</span>
                            )}
                            <span className="text-muted">| 📍 {r.country}</span>
                          </div>
                        </div>
                        <div className="d-flex flex-column align-items-end gap-1">
                          <span className={`badge ${r.buyerScore >= 70 ? 'bg-success text-white' : r.buyerScore >= 40 ? 'bg-warning text-dark' : 'bg-secondary text-white'}`} style={{ fontSize: '0.68rem', fontWeight: 600 }}>
                            Score: {r.buyerScore}/100
                          </span>
                          <span className="badge bg-primary-subtle text-primary" style={{ fontSize: '0.68rem' }}>{r.category}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>

        {/* 2. Web Page URL Crawler */}
        <div className="col-12 col-xl-6">
          <div className="glass-card p-4 border h-100 bg-white">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="fs-4 text-primary">🌐</span>
              <h5 className="fw-bold m-0" style={{ fontSize: '1rem' }}>Target Page Email Crawler</h5>
            </div>
            
            <p className="text-secondary" style={{ fontSize: '0.85rem' }}>
              Input any target business homepage URL. The crawler scans the root page and contact subpages for email addresses.
            </p>

            <form onSubmit={handleCrawl} className="mb-3">
              <div className="input-group">
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="https://zenmeditationshop.com"
                  value={crawlUrl}
                  onChange={(e) => setCrawlUrl(e.target.value)}
                  required
                />
                <button 
                  type="submit" 
                  className="btn btn-primary d-flex align-items-center gap-2 text-white"
                  disabled={crawling}
                >
                  {crawling ? (
                    <>
                      <span className="spinner-border spinner-border-sm" role="status"></span>
                      <span>Crawling...</span>
                    </>
                  ) : (
                    <>
                      <FiGlobe />
                      <span>Crawl</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {crawlResults && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-3 bg-light rounded border">
                <h6 className="fw-bold text-secondary mb-2" style={{ fontSize: '0.8rem' }}>Discovery Result:</h6>
                <p className="m-0 text-secondary mb-2" style={{ fontSize: '0.8rem' }}>{crawlResults.message}</p>
                
                {crawlResults.emails.length > 0 && (
                  <div className="d-flex flex-column gap-2 mt-2">
                    {crawlResults.emails.map(email => (
                      <div className="d-flex justify-content-between align-items-center p-2 rounded bg-white border" key={email}>
                        <span className="fw-medium text-break" style={{ fontSize: '0.85rem' }}>{email}</span>
                        <button 
                          onClick={() => applyEmail(email)} 
                          className="btn btn-sm btn-outline-primary py-1 px-2 d-flex align-items-center gap-1"
                          style={{ fontSize: '0.75rem' }}
                        >
                          <FiPlus />
                          <span>Use Email</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* 3. Spreadsheet Import Wizard */}
        <div className="col-12 col-lg-5">
          <div className="glass-card p-4 border h-100 bg-white">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="fs-4 text-primary">📊</span>
              <h5 className="fw-bold m-0" style={{ fontSize: '1rem' }}>Spreadsheet Import Wizard</h5>
            </div>
            
            <p className="text-secondary" style={{ fontSize: '0.85rem' }}>
              Upload CSV or Excel (`.xlsx`/`.xls`) files to bulk add contacts with automatic header mapping and duplicate purging.
            </p>

            <form onSubmit={handleImport} className="mb-3">
              <div className="mb-3">
                <input 
                  type="file" 
                  className="form-control" 
                  id="importFile"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => setFile(e.target.files[0])}
                  required
                />
              </div>
              <button 
                type="submit" 
                className="btn btn-primary d-flex align-items-center gap-2 text-white w-100 py-2 justify-content-center"
                disabled={importing}
              >
                {importing ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status"></span>
                    <span>Importing data...</span>
                  </>
                ) : (
                  <>
                    <FiUpload />
                    <span>Upload Contacts File</span>
                  </>
                )}
              </button>
            </form>

            {importSummary && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-3 bg-light rounded border text-start" style={{ fontSize: '0.85rem' }}>
                <h6 className="fw-bold mb-2">📊 Import Summary:</h6>
                <ul className="list-unstyled m-0 d-flex flex-column gap-1">
                  <li className="text-success d-flex align-items-center gap-2">
                    <FiCheck />
                    <span><strong>{importSummary.imported}</strong> contacts imported</span>
                  </li>
                  <li className="text-secondary d-flex align-items-center gap-2">
                    <FiAlertTriangle />
                    <span><strong>{importSummary.duplicatesSkipped}</strong> duplicates skipped</span>
                  </li>
                  {importSummary.invalidEmailsSkipped > 0 && (
                    <li className="text-danger d-flex align-items-center gap-2">
                      <FiAlertTriangle />
                      <span><strong>{importSummary.invalidEmailsSkipped}</strong> row(s) missing a valid email</span>
                    </li>
                  )}
                  {importSummary.contactedCount > 0 && (
                    <li className="text-warning d-flex align-items-center gap-2 mt-1 p-2 bg-warning-subtle rounded border border-warning">
                      <FiAlertTriangle className="text-warning" />
                      <span><strong>{importSummary.contactedCount}</strong> contact(s) were skipped because their status is already <strong>CONTACTED</strong>.</span>
                    </li>
                  )}
                </ul>
              </motion.div>
            )}
          </div>
        </div>

        {/* 4. Manual Add Form */}
        <div className="col-12 col-lg-7">
          <div className="glass-card p-4 border bg-white h-100">
            <div className="d-flex align-items-center gap-2 mb-3">
              <span className="fs-4 text-primary">✍</span>
              <h5 className="fw-bold m-0" style={{ fontSize: '1rem' }}>Manual Lead Entry</h5>
            </div>

            <form onSubmit={handleManualAdd}>
              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Company Name *</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. Zen Meditation Spa"
                    value={manualContact.companyName}
                    onChange={(e) => setManualContact({...manualContact, companyName: e.target.value})}
                    required
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Contact Person Name</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. Sarah Jenkins"
                    value={manualContact.contactPerson}
                    onChange={(e) => setManualContact({...manualContact, contactPerson: e.target.value})}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Email Address *</label>
                  <input 
                    type="email" 
                    className="form-control" 
                    placeholder="e.g. contact@zenmeditation.com"
                    value={manualContact.email}
                    onChange={(e) => setManualContact({...manualContact, email: e.target.value})}
                    required
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Website Link</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. www.zenmeditation.com"
                    value={manualContact.website}
                    onChange={(e) => setManualContact({...manualContact, website: e.target.value})}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Country</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. Germany"
                    value={manualContact.country}
                    onChange={(e) => setManualContact({...manualContact, country: e.target.value})}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Category</label>
                  <input 
                    type="text" 
                    className="form-control" 
                    placeholder="e.g. Yoga Studio"
                    value={manualContact.category}
                    onChange={(e) => setManualContact({...manualContact, category: e.target.value})}
                  />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Outreach Status</label>
                  <select 
                    className="form-select"
                    value={manualContact.status}
                    onChange={(e) => setManualContact({...manualContact, status: e.target.value})}
                  >
                    <option value="Active">Active</option>
                    <option value="Lead">Lead</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Follow Up">Follow Up</option>
                    <option value="Follow Up Sent">Follow Up Sent</option>
                    <option value="Failed">Failed</option>
                    <option value="Unsubscribed">Unsubscribed</option>
                  </select>
                </div>
                <div className="col-12 d-flex justify-content-end mt-4">
                  <button 
                    type="submit" 
                    className="btn btn-primary py-2 px-4 d-flex align-items-center justify-content-center text-white gap-2"
                    disabled={adding}
                  >
                    {adding ? (
                      <>
                        <span className="spinner-border spinner-border-sm" role="status"></span>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <FiCpu />
                        <span>Add To Database</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactDiscovery;
