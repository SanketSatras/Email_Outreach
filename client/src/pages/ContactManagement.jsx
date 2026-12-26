import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { cleanCompanyName, formatWebsiteUrl } from '../utils/cleaner';
import { 
  FiSearch, FiFilter, FiEdit2, FiTrash2, FiDownload, 
  FiChevronLeft, FiChevronRight, FiMail, FiCheck, FiX 
} from 'react-icons/fi';

const ContactManagement = () => {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Search / Query params
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [country, setCountry] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  
  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalContacts, setTotalContacts] = useState(0);

  // Filters option lists
  const [categoriesList, setCategoriesList] = useState([]);
  const [countriesList, setCountriesList] = useState([]);

  // Selections
  const [selectedIds, setSelectedIds] = useState([]);

  // Editing state
  const [editContact, setEditContact] = useState(null);
  const [updating, setUpdating] = useState(false);

  const navigate = useNavigate();

  const fetchContacts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/contacts', {
        params: {
          page,
          limit,
          search,
          category,
          country,
          status,
          sortBy,
          sortOrder
        }
      });
      if (res.data.success) {
        setContacts(res.data.contacts);
        setTotalPages(res.data.pagination.pages);
        setTotalContacts(res.data.pagination.total);
        setCategoriesList(res.data.filters.categories);
        setCountriesList(res.data.filters.countries);
      }
    } catch (err) {
      toast.error('Failed to load contacts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, [page, limit, category, country, status, sortBy, sortOrder]);

  // Handle manual search trigger to avoid excess database round-trips
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchContacts();
  };

  // Toggle sorting
  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
    setPage(1);
  };

  // Bulk selector triggers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedIds(contacts.map(c => c._id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  // Trigger Bulk Outreach redirection
  const handleBulkOutreach = () => {
    if (selectedIds.length === 0) return;
    navigate('/email', { state: { selectedContactIds: selectedIds } });
  };

  // Quick inline status change handler
  const handleStatusChange = async (contactId, newStatus) => {
    try {
      const res = await api.put(`/contacts/${contactId}`, { status: newStatus });
      if (res.data.success) {
        toast.success(`Status updated to ${newStatus}`);
        setContacts(prev => prev.map(c => c._id === contactId ? { ...c, status: newStatus } : c));
      }
    } catch (err) {
      toast.error('Failed to update status.');
    }
  };

  // Edit contact save
  const handleUpdate = async (e) => {
    e.preventDefault();
    setUpdating(true);
    try {
      const res = await api.put(`/contacts/${editContact._id}`, editContact);
      if (res.data.success) {
        toast.success('Contact updated.');
        setEditContact(null);
        fetchContacts();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    } finally {
      setUpdating(false);
    }
  };

  // Delete Contact with "Undo" capabilities
  const handleDelete = async (id) => {
    try {
      const res = await api.delete(`/contacts/${id}`);
      if (res.data.success) {
        const deletedContact = res.data.deletedContact;
        fetchContacts();
        setSelectedIds(prev => prev.filter(x => x !== id));

        // Display Undo Toast notification
        toast((t) => (
          <div className="d-flex align-items-center gap-2">
            <span>Contact deleted.</span>
            <button 
              onClick={async () => {
                toast.dismiss(t.id);
                try {
                  // Restore by posting back
                  await api.post('/contacts', deletedContact);
                  toast.success('Contact restored successfully!');
                  fetchContacts();
                } catch (restoreErr) {
                  toast.error('Restoration failed.');
                }
              }}
              className="btn btn-sm btn-link p-0 text-primary text-decoration-none fw-bold"
              style={{ fontSize: '0.85rem' }}
            >
              Undo
            </button>
          </div>
        ), { duration: 5000 });
      }
    } catch (err) {
      toast.error('Failed to delete contact.');
    }
  };

  // Download export XLSX sheets
  const handleExport = async () => {
    try {
      toast.loading('Preparing contacts Excel export...', { id: 'export-toast' });
      const response = await api.get('/contacts/export', {
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Contacts_Export_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success('Contacts Excel downloaded successfully!', { id: 'export-toast' });
    } catch (err) {
      toast.error('Failed to export contacts.', { id: 'export-toast' });
    }
  };

  return (
    <div className="container-fluid p-0 text-start position-relative">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-4 gap-3">
        <div>
          <h2 className="fw-bold m-0">Contact Directory</h2>
          <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>Manage, segment, and export buyer databases</p>
        </div>
        <div className="d-flex gap-2">
          {selectedIds.length > 0 && (
            <button 
              onClick={handleBulkOutreach}
              className="btn btn-sm btn-primary text-white d-flex align-items-center gap-2 py-2"
            >
              <FiMail />
              <span>Email Selected ({selectedIds.length})</span>
            </button>
          )}
          <button 
            onClick={handleExport}
            className="btn btn-sm btn-outline-primary d-flex align-items-center gap-2 py-2 glass-card"
          >
            <FiDownload />
            <span>Export XLSX</span>
          </button>
        </div>
      </div>

      {/* Advanced Filter Layout */}
      <div className="glass-card p-3 border mb-4">
        <form onSubmit={handleSearchSubmit} className="row g-3 align-items-center">
          {/* Search */}
          <div className="col-12 col-md-4">
            <div className="input-group">
              <span className="input-group-text bg-transparent border-end-0">
                <FiSearch className="text-muted" />
              </span>
              <input 
                type="text" 
                className="form-control border-start-0" 
                placeholder="Search Company, Person, Email, Country..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Category Filter */}
          <div className="col-6 col-md-2">
            <select 
              className="form-select"
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            >
              <option value="">All Categories</option>
              {categoriesList.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Country Filter */}
          <div className="col-6 col-md-2">
            <select 
              className="form-select"
              value={country}
              onChange={(e) => { setCountry(e.target.value); setPage(1); }}
            >
              <option value="">All Countries</option>
              {countriesList.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Status Filter */}
          <div className="col-6 col-md-2">
            <select 
              className="form-select"
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Lead">Lead</option>
              <option value="Contacted">Contacted</option>
              <option value="Follow Up">Follow Up</option>
              <option value="Follow Up Sent">Follow Up Sent</option>
              <option value="Failed">Failed</option>
              <option value="Unsubscribed">Unsubscribed</option>
            </select>
          </div>

          {/* Search Button */}
          <div className="col-6 col-md-2">
            <button type="submit" className="btn btn-secondary w-100 d-flex align-items-center justify-content-center gap-2">
              <FiFilter />
              <span>Apply Filters</span>
            </button>
          </div>
        </form>
      </div>

      {/* Main Table Panel */}
      <div className="glass-card border overflow-hidden mb-4">
        {loading ? (
          <div className="d-flex justify-content-center align-items-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Fetching database...</span>
            </div>
          </div>
        ) : contacts.length > 0 ? (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0" style={{ minWidth: '1280px', fontSize: '0.88rem' }}>
              <thead className="table-light border-bottom" style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>
                <tr>
                  <th style={{ width: '40px' }} className="ps-3">
                    <input 
                      type="checkbox" 
                      className="form-check-input"
                      checked={selectedIds.length === contacts.length && contacts.length > 0}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th onClick={() => handleSort('companyName')} style={{ cursor: 'pointer', minWidth: '180px' }}>
                    Company {sortBy === 'companyName' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('contactPerson')} style={{ cursor: 'pointer', minWidth: '130px' }}>
                    Contact Person {sortBy === 'contactPerson' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('email')} style={{ cursor: 'pointer', minWidth: '170px' }}>
                    Email {sortBy === 'email' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th style={{ minWidth: '130px' }}>Website</th>
                  <th onClick={() => handleSort('country')} style={{ cursor: 'pointer', minWidth: '120px' }}>
                    Country {sortBy === 'country' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('category')} style={{ cursor: 'pointer', minWidth: '140px' }}>
                    Category {sortBy === 'category' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('status')} style={{ cursor: 'pointer', minWidth: '110px' }}>
                    Status {sortBy === 'status' && (sortOrder === 'asc' ? '▲' : '▼')}
                  </th>
                  <th style={{ minWidth: '140px' }}>Email Open Tracking</th>
                  <th style={{ minWidth: '130px' }}>Score & Lead Status</th>
                  <th style={{ minWidth: '140px' }}>Device & Location</th>
                  <th className="text-end pe-3" style={{ minWidth: '90px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => {
                  const cleanedName = cleanCompanyName(c.companyName);
                  const tr = c.tracking || {};
                  return (
                    <tr key={c._id}>
                      <td className="ps-3">
                        <input 
                          type="checkbox" 
                          className="form-check-input"
                          checked={selectedIds.includes(c._id)}
                          onChange={() => handleSelectRow(c._id)}
                        />
                      </td>
                      <td className="company-name-cell" style={{ maxWidth: '220px' }}>
                        <div className="d-flex flex-column gap-1">
                          <div className="d-flex align-items-center gap-1.5 flex-wrap">
                            <span className="company-title-text" title={c.companyName}>
                              {cleanedName}
                            </span>
                            {c.isHighMatch && (
                              <span className="badge bg-warning-subtle text-warning border border-warning-subtle" style={{ fontSize: '0.62rem', fontWeight: 600, padding: '2px 6px' }}>
                                ✨ Singing Bowl Lead
                              </span>
                            )}
                          </div>
                          {c.isHighMatch && c.matchReason && (
                            <span className="text-muted text-truncate" style={{ fontSize: '0.68rem', fontStyle: 'italic', maxWidth: '200px' }} title={c.matchReason}>
                              Uses: {c.matchReason}
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ maxWidth: '140px' }}>
                        <span className="fw-medium text-truncate d-block" title={c.contactPerson || '—'}>
                          {c.contactPerson || '—'}
                        </span>
                      </td>
                      <td style={{ maxWidth: '180px' }}>
                        <a href={`mailto:${c.email}`} className="text-decoration-none text-primary fw-medium text-truncate d-block" title={c.email}>
                          {c.email}
                        </a>
                      </td>
                      <td style={{ maxWidth: '140px' }}>
                        {c.website ? (
                          <a 
                            href={c.website.startsWith('http') ? c.website : `https://${c.website}`} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="text-primary text-decoration-none text-truncate d-block" 
                            title={c.website}
                          >
                            {formatWebsiteUrl(c.website)}
                          </a>
                        ) : '—'}
                      </td>
                      <td style={{ maxWidth: '130px' }}>
                        <span className="fw-medium text-truncate d-block" title={c.country || '—'}>
                          {c.country || '—'}
                        </span>
                      </td>
                      <td style={{ maxWidth: '150px' }}>
                        <span 
                          className="badge bg-secondary-subtle text-secondary rounded-pill px-2.5 py-1 text-truncate d-inline-block align-middle" 
                          style={{ fontSize: '0.75rem', fontWeight: 500, maxWidth: '140px' }}
                          title={c.category || 'General'}
                        >
                          {c.category || 'General'}
                        </span>
                      </td>
                      <td>
                        <select
                          className={`form-select form-select-sm fw-semibold rounded-pill border-0 px-2 py-1 ${
                            c.status === 'Active' ? 'bg-success-subtle text-success' :
                            c.status === 'Lead' ? 'bg-primary-subtle text-primary' :
                            c.status === 'Contacted' ? 'bg-info-subtle text-info' :
                            c.status === 'Follow Up' ? 'bg-warning text-dark' :
                            c.status === 'Follow Up Sent' ? 'bg-warning-subtle text-warning-emphasis border border-warning-subtle' :
                            c.status === 'Failed' ? 'bg-danger-subtle text-danger' :
                            'bg-secondary-subtle text-secondary'
                          }`}
                          style={{ fontSize: '0.75rem', width: 'auto', cursor: 'pointer' }}
                          value={c.status}
                          onChange={(e) => handleStatusChange(c._id, e.target.value)}
                          title="Click to manually change status"
                        >
                          <option value="Active">Active</option>
                          <option value="Lead">Lead</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Follow Up">Follow Up</option>
                          <option value="Follow Up Sent">Follow Up Sent</option>
                          <option value="Failed">Failed</option>
                          <option value="Unsubscribed">Unsubscribed</option>
                        </select>
                      </td>
                      {/* Email Open Tracking */}
                      <td>
                        <div className="d-flex flex-column gap-1" style={{ fontSize: '0.78rem' }}>
                          <div>
                            {tr.opened ? (
                              <span className="badge bg-success-subtle text-success border border-success-subtle" style={{ whiteSpace: 'nowrap' }}>
                                👁 Opened ({tr.openCount}x)
                              </span>
                            ) : (c.status === 'Contacted' || c.status === 'Follow Up' || c.status === 'Follow Up Sent') ? (
                              <span className="badge bg-secondary-subtle text-secondary" style={{ whiteSpace: 'nowrap' }}>
                                ✅ Delivered
                              </span>
                            ) : (
                              <span className="text-muted" style={{ whiteSpace: 'nowrap' }}>Unsent</span>
                            )}
                          </div>
                          {tr.firstOpenedAt && (
                            <span className="text-muted" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                              First: {new Date(tr.firstOpenedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                          {tr.lastOpenedAt && (
                            <span className="text-muted" style={{ fontSize: '0.7rem', whiteSpace: 'nowrap' }}>
                              Last: {new Date(tr.lastOpenedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                            </span>
                          )}
                        </div>
                      </td>
                      {/* Score & Lead Status */}
                      <td>
                        <div className="d-flex flex-column gap-1">
                          <span className={`badge rounded-pill ${
                            (c.leadStatus || 'Cold') === 'Hot' ? 'bg-danger text-white' :
                            (c.leadStatus || 'Cold') === 'Warm' ? 'bg-warning text-dark' :
                            'bg-secondary-subtle text-secondary'
                          }`} style={{ fontSize: '0.72rem', width: 'fit-content', whiteSpace: 'nowrap' }}>
                            {(c.leadStatus || 'Cold') === 'Hot' ? '🔥 Hot' : (c.leadStatus || 'Cold') === 'Warm' ? '⚡ Warm' : '❄ Cold'}
                          </span>
                          <span className="fw-bold" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                            Score: {c.leadScore || 0}/100
                          </span>
                        </div>
                      </td>
                      {/* Device & Location */}
                      <td>
                        <div className="d-flex flex-column text-muted" style={{ fontSize: '0.72rem', maxWidth: '140px' }}>
                          <span className="text-truncate" title={tr.city && tr.city !== 'Unknown' ? `${tr.city}, ${tr.country || c.country || ''}` : tr.country || c.country || '—'}>
                            📍 {tr.city && tr.city !== 'Unknown' ? `${tr.city}, ` : ''}{tr.country || c.country || '—'}
                          </span>
                          <span className="text-truncate" title={tr.browser !== '—' ? `${tr.browser} (${tr.operatingSystem || 'Desktop'})` : '—'}>
                            💻 {tr.browser !== '—' ? `${tr.browser} (${tr.operatingSystem || 'Desktop'})` : '—'}
                          </span>
                        </div>
                      </td>
                      <td className="text-end pe-3">
                        <div className="d-inline-flex gap-1.5">
                          <button 
                            onClick={() => setEditContact(c)}
                            className="btn btn-sm btn-outline-secondary p-1.5 border d-flex align-items-center"
                            title="Edit Contact"
                          >
                            <FiEdit2 size={14} />
                          </button>
                          <button 
                            onClick={() => handleDelete(c._id)}
                            className="btn btn-sm btn-outline-danger p-1.5 border d-flex align-items-center"
                            title="Delete Contact"
                          >
                            <FiTrash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
            <span className="fs-2 mb-2">📂</span>
            <span className="fw-semibold">No contacts registered</span>
            <small className="text-secondary mt-1">Use the Discovery panel to import or crawl for leads.</small>
          </div>
        )}

        {/* Custom Pagination controls */}
        {contacts.length > 0 && (
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center p-3 border-top gap-3">
            <div className="d-flex align-items-center gap-2">
              <span className="text-secondary" style={{ fontSize: '0.8rem' }}>Showing page {page} of {totalPages} ({totalContacts} total contacts)</span>
              <select 
                className="form-select form-select-sm" 
                style={{ width: '70px' }}
                value={limit}
                onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
              >
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
            </div>
            <div className="d-flex gap-1">
              <button 
                onClick={() => setPage(prev => Math.max(prev - 1, 1))} 
                className="btn btn-sm glass-card border d-flex align-items-center p-2"
                disabled={page === 1}
              >
                <FiChevronLeft size={16} />
              </button>
              <button 
                onClick={() => setPage(prev => Math.min(prev + 1, totalPages))} 
                className="btn btn-sm glass-card border d-flex align-items-center p-2"
                disabled={page === totalPages}
              >
                <FiChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Contact Modal Backdrop */}
      <AnimatePresence>
        {editContact && (
          <div 
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.4)', zIndex: 1050, backdropFilter: 'blur(4px)' }}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-card p-4 border text-start bg-white shadow-lg"
              style={{ width: '500px', maxWidth: '90%' }}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold m-0">Edit Contact Details</h5>
                <button className="btn p-0 d-flex" onClick={() => setEditContact(null)}><FiX size={20} /></button>
              </div>

              <form onSubmit={handleUpdate}>
                <div className="mb-3">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Company Name</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={editContact.companyName}
                    onChange={(e) => setEditContact({ ...editContact, companyName: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Contact Person Name</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={editContact.contactPerson || ''}
                    onChange={(e) => setEditContact({ ...editContact, contactPerson: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Email Address</label>
                  <input 
                    type="email" 
                    className="form-control"
                    value={editContact.email}
                    onChange={(e) => setEditContact({ ...editContact, email: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Website</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={editContact.website || ''}
                    onChange={(e) => setEditContact({ ...editContact, website: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Country</label>
                  <input 
                    type="text" 
                    className="form-control"
                    value={editContact.country || ''}
                    onChange={(e) => setEditContact({ ...editContact, country: e.target.value })}
                  />
                </div>
                <div className="row g-3 mb-4">
                  <div className="col-6">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Category</label>
                    <input 
                      type="text" 
                      className="form-control"
                      value={editContact.category || ''}
                      onChange={(e) => setEditContact({ ...editContact, category: e.target.value })}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Status</label>
                    <select 
                      className="form-select"
                      value={editContact.status}
                      onChange={(e) => setEditContact({ ...editContact, status: e.target.value })}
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
                </div>

                <div className="d-flex justify-content-end gap-2">
                  <button type="button" className="btn btn-secondary py-2" onClick={() => setEditContact(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary text-white py-2" disabled={updating}>
                    {updating ? 'Saving...' : 'Save Changes'}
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

export default ContactManagement;
