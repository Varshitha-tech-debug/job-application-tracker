/**
 * src/pages/Profile.jsx
 * Profile editor — auto-fill data for the Chrome Extension
 */
import { useState, useEffect } from 'react';
import { getProfile, updateProfile } from '../api';
import { useToast } from '../context/ToastContext';
import { User, Phone, Link2, FileText, Plus, Trash2, Save } from 'lucide-react';

export default function Profile() {
  const [profile,  setProfile]  = useState(null);
  const [form,     setForm]     = useState({ first_name:'', last_name:'', phone:'', linkedin_url:'', resume_url:'' });
  const [answers,  setAnswers]  = useState([]); // [{ key, value }]
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState('');
  const { toast } = useToast();

  useEffect(() => {
    getProfile()
      .then(r => {
        const p = r.data.profile;
        setProfile(p);
        setForm({ first_name: p.first_name||'', last_name: p.last_name||'', phone: p.phone||'', linkedin_url: p.linkedin_url||'', resume_url: p.resume_url||'' });
        setAnswers(Object.entries(p.common_answers || {}).map(([key, value]) => ({ key, value })));
      })
      .catch(() => setError('Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const addAnswer  = () => setAnswers(a => [...a, { key: '', value: '' }]);
  const delAnswer  = (i) => setAnswers(a => a.filter((_,j) => j !== i));
  const setAnswer  = (i, field, val) => setAnswers(a => a.map((item, j) => j === i ? { ...item, [field]: val } : item));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true); setError('');
    const common_answers = answers.reduce((acc, { key, value }) => { if (key.trim()) acc[key.trim()] = value; return acc; }, {});
    try {
      await updateProfile({ ...form, common_answers });
      toast.success('Profile saved successfully!');
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Save failed';
      setError(msg);
      toast.error(msg);
    } finally { setSaving(false); }
  };

  if (loading) return <div className="empty-state"><div className="skeleton" style={{width:200,height:20,margin:'auto'}}/></div>;

  return (
    <div style={{maxWidth: 700}}>
      <div className="page-header">
        <div className="page-title-group">
          <h1>Profile</h1>
          <p className="page-subtitle">Your auto-fill data — used by the Chrome Extension for one-click form filling</p>
        </div>
      </div>

      {error && <div className="banner banner-error">{error}</div>}

      <form onSubmit={handleSave}>
        {/* Basic Info */}
        <div className="card" style={{marginBottom:'1.5rem'}}>
          <h3 style={{marginBottom:'1.25rem'}}>
            <User size={16} style={{verticalAlign:'middle',marginRight:8,color:'var(--accent)'}}/>
            Basic Information
          </h3>
          <div className="form-grid" style={{marginBottom:'1rem'}}>
            <div className="form-group">
              <label className="form-label">First Name</label>
              <input placeholder="Varsha" value={form.first_name} onChange={set('first_name')}/>
            </div>
            <div className="form-group">
              <label className="form-label">Last Name</label>
              <input placeholder="Sharma" value={form.last_name} onChange={set('last_name')}/>
            </div>
          </div>
          <div className="form-group" style={{marginBottom:'1rem'}}>
            <label className="form-label">
              <Phone size={13} style={{verticalAlign:'middle',marginRight:6}}/>Phone
            </label>
            <input type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set('phone')}/>
          </div>
          <div className="form-group" style={{marginBottom:'1rem'}}>
            <label className="form-label">
              <Link2 size={13} style={{verticalAlign:'middle',marginRight:6}}/>LinkedIn URL
            </label>
            <input type="url" placeholder="https://linkedin.com/in/yourname" value={form.linkedin_url} onChange={set('linkedin_url')}/>
          </div>
          <div className="form-group">
            <label className="form-label">
              <FileText size={13} style={{verticalAlign:'middle',marginRight:6}}/>Resume URL
            </label>
            <input type="url" placeholder="https://drive.google.com/..." value={form.resume_url} onChange={set('resume_url')}/>
          </div>
        </div>

        {/* Common Answers */}
        <div className="card" style={{marginBottom:'1.5rem'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'1rem'}}>
            <div>
              <h3>Common Answers</h3>
              <p className="text-sm text-muted" style={{marginTop:4}}>Key → Answer pairs auto-filled by the extension (e.g. "why_cs", "biggest_strength")</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={addAnswer}>
              <Plus size={14}/> Add
            </button>
          </div>

          {answers.length === 0 && (
            <div className="empty-state" style={{padding:'1.5rem'}}>
              <p>No common answers yet — click "Add" to create one</p>
            </div>
          )}

          {answers.map((ans, i) => (
            <div key={i} style={{display:'grid',gridTemplateColumns:'1fr 2fr auto',gap:'0.75rem',marginBottom:'0.75rem',alignItems:'center'}}>
              <input placeholder='e.g. "why_cs"' value={ans.key}   onChange={e => setAnswer(i,'key',  e.target.value)} style={{fontFamily:'monospace',fontSize:'0.82rem'}}/>
              <input placeholder="Your answer…"   value={ans.value} onChange={e => setAnswer(i,'value',e.target.value)}/>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => delAnswer(i)}><Trash2 size={13}/></button>
            </div>
          ))}
        </div>

        <button type="submit" className="btn btn-primary" disabled={saving} style={{minWidth:140}}>
          <Save size={15}/>
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
