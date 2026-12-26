import React, { useState, useEffect } from 'react';
import { api } from '../context/AuthContext';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiPlus, FiSave, FiCopy, FiTrash2, FiEdit, FiFileText } from 'react-icons/fi';

const Templates = () => {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form states
  const [activeTemplate, setActiveTemplate] = useState(null); // null means creating a new template
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchTemplates = async () => {
    setLoading(true);
    try {
      const res = await api.get('/templates');
      if (res.data.success) {
        setTemplates(res.data.templates);
      }
    } catch (err) {
      toast.error('Failed to load email templates.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  // Handle template selection for editing
  const selectTemplate = (tpl) => {
    setActiveTemplate(tpl);
    setName(tpl.name);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  // Start new template setup
  const initNewTemplate = () => {
    setActiveTemplate(null);
    setName('');
    setSubject('');
    setBody('');
  };

  // Insert variable tag at cursor helper
  const insertVariable = (tag, fieldId) => {
    const el = document.getElementById(fieldId);
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const currentVal = el.value;
    const newVal = currentVal.substring(0, start) + tag + currentVal.substring(end);
    
    if (fieldId === 'tplSubject') {
      setSubject(newVal);
    } else {
      setBody(newVal);
    }

    setTimeout(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + tag.length;
    }, 0);
  };

  // Save (Create or Update) template
  const handleSave = async (e) => {
    e.preventDefault();
    if (!name || !subject || !body) {
      return toast.error('All template fields are required.');
    }

    setSaving(true);
    try {
      if (activeTemplate) {
        // Update
        const res = await api.put(`/templates/${activeTemplate._id}`, { name, subject, body });
        if (res.data.success) {
          toast.success('Template updated successfully!');
          fetchTemplates();
          // update state reference
          setActiveTemplate(res.data.template);
        }
      } else {
        // Create
        const res = await api.post('/templates', { name, subject, body });
        if (res.data.success) {
          toast.success('New template created!');
          fetchTemplates();
          setActiveTemplate(res.data.template);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error saving template.');
    } finally {
      setSaving(false);
    }
  };

  // Duplicate template
  const handleDuplicate = async (id, e) => {
    e.stopPropagation(); // prevent select trigger
    toast.loading('Duplicating template...', { id: 'dup-toast' });
    try {
      const res = await api.post(`/templates/${id}/duplicate`);
      if (res.data.success) {
        toast.success('Template duplicated.', { id: 'dup-toast' });
        fetchTemplates();
      }
    } catch (err) {
      toast.error('Failed to duplicate template.', { id: 'dup-toast' });
    }
  };

  // Delete template
  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this template?')) return;

    try {
      const res = await api.delete(`/templates/${id}`);
      if (res.data.success) {
        toast.success('Template deleted.');
        if (activeTemplate && activeTemplate._id === id) {
          initNewTemplate();
        }
        fetchTemplates();
      }
    } catch (err) {
      toast.error('Failed to delete template.');
    }
  };

  return (
    <div className="container-fluid p-0 text-start">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold m-0">Template Manager</h2>
          <p className="text-secondary m-0" style={{ fontSize: '0.9rem' }}>Create reusable, personalized email structures</p>
        </div>
        <button 
          onClick={initNewTemplate}
          className="btn btn-sm btn-primary text-white d-flex align-items-center gap-2 py-2"
        >
          <FiPlus />
          <span>New Template</span>
        </button>
      </div>

      <div className="row g-4">
        {/* Left Side: Templates List */}
        <div className="col-12 col-lg-5">
          <div className="glass-card p-4 border h-100 bg-white" style={{ maxHeight: '680px', overflowY: 'auto' }}>
            <h5 className="fw-bold mb-3" style={{ fontSize: '1rem' }}>Saved Templates</h5>
            
            {loading ? (
              <div className="d-flex justify-content-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading templates...</span>
                </div>
              </div>
            ) : templates.length > 0 ? (
              <div className="d-flex flex-column gap-3">
                {templates.map((tpl) => {
                  const isActive = activeTemplate && activeTemplate._id === tpl._id;
                  return (
                    <div 
                      key={tpl._id}
                      onClick={() => selectTemplate(tpl)}
                      className={`p-3 rounded border text-start glass-card bg-transparent cursor-pointer position-relative ${
                        isActive ? 'border-primary' : ''
                      }`}
                      style={{ 
                        cursor: 'pointer',
                        borderColor: isActive ? 'var(--primary-color)' : 'var(--card-border)'
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <FiFileText className={isActive ? 'text-primary' : 'text-muted'} />
                          <strong style={{ fontSize: '0.9rem' }}>{tpl.name}</strong>
                        </div>
                        <div className="d-flex gap-1">
                          <button 
                            onClick={(e) => handleDuplicate(tpl._id, e)}
                            className="btn btn-sm btn-outline-secondary p-1 border"
                            title="Duplicate"
                          >
                            <FiCopy size={11} />
                          </button>
                          <button 
                            onClick={(e) => handleDelete(tpl._id, e)}
                            className="btn btn-sm btn-outline-danger p-1 border"
                            title="Delete"
                          >
                            <FiTrash2 size={11} />
                          </button>
                        </div>
                      </div>
                      
                      <div className="text-secondary text-truncate" style={{ fontSize: '0.8rem' }}>
                        <strong>Subj:</strong> {tpl.subject}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="d-flex flex-column align-items-center justify-content-center py-5 text-muted">
                <span className="fs-2 mb-2">📄</span>
                <span style={{ fontSize: '0.85rem' }}>No templates saved.</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Template Editor Form */}
        <div className="col-12 col-lg-7">
          <div className="glass-card p-4 border h-100 bg-white">
            <h5 className="fw-bold mb-4" style={{ fontSize: '1rem' }}>
              {activeTemplate ? 'Edit Template' : 'Compose New Template'}
            </h5>

            <form onSubmit={handleSave}>
              {/* Template Name */}
              <div className="mb-3">
                <label className="form-label fw-semibold" style={{ fontSize: '0.8rem' }}>Template Name *</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="e.g. Singing Bowl Wholesale Introduction"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              {/* Template Subject */}
              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold m-0" style={{ fontSize: '0.8rem' }}>Subject Line *</label>
                  {/* Subject Variable Buttons */}
                  <div className="d-flex gap-1">
                    <button type="button" onClick={() => insertVariable('{{company}}', 'tplSubject')} className="btn btn-sm btn-light py-0.5 px-2 border" style={{ fontSize: '0.65rem' }}>+ Company</button>
                    <button type="button" onClick={() => insertVariable('{{country}}', 'tplSubject')} className="btn btn-sm btn-light py-0.5 px-2 border" style={{ fontSize: '0.65rem' }}>+ Country</button>
                  </div>
                </div>
                <input 
                  id="tplSubject"
                  type="text" 
                  className="form-control" 
                  placeholder="e.g. Authentic singing bowls catalog for {{company}}"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              {/* Template Body */}
              <div className="mb-4">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold m-0" style={{ fontSize: '0.8rem' }}>Email Body Content (HTML allowed) *</label>
                  {/* Body Variable Buttons */}
                  <div className="d-flex gap-1">
                    <button type="button" onClick={() => insertVariable('{{company}}', 'tplBody')} className="btn btn-sm btn-light py-0.5 px-2 border" style={{ fontSize: '0.65rem' }}>+ Company</button>
                    <button type="button" onClick={() => insertVariable('{{name}}', 'tplBody')} className="btn btn-sm btn-light py-0.5 px-2 border" style={{ fontSize: '0.65rem' }}>+ Name</button>
                    <button type="button" onClick={() => insertVariable('{{country}}', 'tplBody')} className="btn btn-sm btn-light py-0.5 px-2 border" style={{ fontSize: '0.65rem' }}>+ Country</button>
                  </div>
                </div>
                <textarea 
                  id="tplBody"
                  className="form-control" 
                  style={{ height: '260px', fontFamily: 'monospace', fontSize: '0.9rem' }}
                  placeholder="Hello {{name}},&#10;&#10;Greetings from Kathmandu. We export premium singing bowls and would love to share our presentation catalog..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                />
              </div>

              <div className="d-flex justify-content-end gap-2">
                {activeTemplate && (
                  <button 
                    type="button" 
                    className="btn btn-secondary py-2 px-4"
                    onClick={initNewTemplate}
                  >
                    Cancel Edit
                  </button>
                )}
                <button 
                  type="submit" 
                  className="btn btn-primary text-white py-2 px-4 d-flex align-items-center gap-2"
                  disabled={saving}
                >
                  <FiSave />
                  <span>{saving ? 'Saving...' : 'Save Template'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Templates;
