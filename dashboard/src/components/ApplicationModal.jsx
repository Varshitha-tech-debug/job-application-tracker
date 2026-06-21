/**
 * src/components/ApplicationModal.jsx
 * Add / Edit application modal — shared between Board and anywhere else.
 */
import { useState, useEffect } from 'react';
import { X, Building2, Briefcase, Link, FileText, Calendar } from 'lucide-react';
import { createApplication, updateApplication } from '../api';

const STATUSES = [
  { value: 'applied',   label: '📨 Applied'   },
  { value: 'oa_test',   label: '📝 OA / Test'  },
  { value: 'interview', label: '🎤 Interview'  },
  { value: 'offer',     label: '🎉 Offer'      },
  { value: 'rejected',  label: '❌ Rejected'   },
];

export default function ApplicationModal({ app, onClose, onSaved }) {
  const isEdit = Boolean(app?.id);
  const [form, setForm] = useState({
    company:      '',
    role:         '',
    job_url:      '',
    status:       'applied',
    applied_date: new Date().toISOString().slice(0, 10),
    notes:        '',
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  useEffect(() => {
    if (app) setForm({ company: app.company || '', role: app.role || '', job_url: app.job_url || '', status: app.status || 'applied', applied_date: app.applied_date || new Date().toISOString().slice(0,10), notes: app.notes || '' });
  }, [app]);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (isEdit) await updateApplication(app.id, form);
      else        await createApplication(form);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Save failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <h3>{isEdit ? 'Edit Application' : 'Add Application'}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}><X size={16}/></button>
        </div>

        {error && <div className="banner banner-error">{error}</div>}

        <form onSubmit={handleSubmit} style={{display:'flex',flexDirection:'column',gap:'1rem'}}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Company *</label>
              <div style={{position:'relative'}}>
                <Building2 size={14} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
                <input required placeholder="Google" style={{paddingLeft:'2rem'}} value={form.company} onChange={set('company')}/>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Role *</label>
              <div style={{position:'relative'}}>
                <Briefcase size={14} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
                <input required placeholder="SWE Intern" style={{paddingLeft:'2rem'}} value={form.role} onChange={set('role')}/>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Job URL</label>
            <div style={{position:'relative'}}>
              <Link size={14} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
              <input type="url" placeholder="https://careers.google.com/..." style={{paddingLeft:'2rem'}} value={form.job_url} onChange={set('job_url')}/>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Status</label>
              <select value={form.status} onChange={set('status')}>
                {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Applied Date</label>
              <div style={{position:'relative'}}>
                <Calendar size={14} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
                <input type="date" style={{paddingLeft:'2rem'}} value={form.applied_date} onChange={set('applied_date')}/>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Notes</label>
            <div style={{position:'relative'}}>
              <FileText size={14} style={{position:'absolute',left:10,top:12,color:'var(--text-muted)'}}/>
              <textarea rows={3} placeholder="Referral, recruiter name, key notes…" style={{paddingLeft:'2rem',resize:'vertical'}} value={form.notes} onChange={set('notes')}/>
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving…' : isEdit ? 'Save Changes' : 'Add Application'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
