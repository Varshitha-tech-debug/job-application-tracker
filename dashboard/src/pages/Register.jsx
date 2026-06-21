import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Briefcase, Mail, Lock, ArrowRight } from 'lucide-react';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm]   = useState({ email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) { setError('Passwords do not match'); return; }
    setError(''); setLoading(true);
    try {
      await register(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.errors?.[0]?.msg || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <Briefcase size={22} style={{verticalAlign:'middle',marginRight:8}}/>
          JobTracker
        </div>
        <p className="auth-subtitle">Create your account — it's free</p>

        {error && <div className="banner banner-error">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <div style={{position:'relative'}}>
              <Mail size={15} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
              <input type="email" placeholder="you@example.com" required
                style={{paddingLeft:'2.2rem'}}
                value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password <span style={{color:'var(--text-muted)',fontWeight:400}}>(min 8 chars)</span></label>
            <div style={{position:'relative'}}>
              <Lock size={15} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
              <input type="password" placeholder="••••••••" required minLength={8}
                style={{paddingLeft:'2.2rem'}}
                value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <div style={{position:'relative'}}>
              <Lock size={15} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
              <input type="password" placeholder="••••••••" required
                style={{paddingLeft:'2.2rem'}}
                value={form.confirm} onChange={e => setForm(f => ({...f, confirm: e.target.value}))} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={loading}
            style={{justifyContent:'center',marginTop:'0.5rem'}}>
            {loading ? 'Creating account…' : <><span>Create Account</span><ArrowRight size={16}/></>}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in →</Link>
        </p>
      </div>
    </div>
  );
}
