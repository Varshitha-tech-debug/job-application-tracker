import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Briefcase, Mail, Lock, ArrowRight, Zap } from 'lucide-react';
import axios from 'axios';

export default function Login() {
  const { login } = useAuth();
  const navigate  = useNavigate();
  const [form, setForm]   = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError(''); setDemoLoading(true);
    try {
      const res = await axios.post('/demo/login');
      const { token, user } = res.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      window.location.href = '/';
    } catch (err) {
      setError('Demo failed — is the backend running?');
    } finally { setDemoLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <Briefcase size={22} style={{verticalAlign:'middle',marginRight:8}}/>
          JobTracker
        </div>
        <p className="auth-subtitle">Welcome back — sign in to your account</p>

        {error && <div className="banner banner-error">{error}</div>}

        {/* ── Demo Banner ── */}
        <div style={{background:'linear-gradient(135deg,rgba(108,99,255,0.15),rgba(34,211,165,0.1))',border:'1px solid rgba(108,99,255,0.3)',borderRadius:10,padding:'0.85rem 1rem',marginBottom:'1.25rem',display:'flex',alignItems:'center',justifyContent:'space-between',gap:'0.75rem'}}>
          <div>
            <div style={{fontWeight:600,fontSize:'0.85rem',color:'var(--accent)'}}>👋 Recruiter? Try the live demo</div>
            <div style={{fontSize:'0.75rem',color:'var(--text-secondary)',marginTop:2}}>Pre-filled with 8 sample applications</div>
          </div>
          <button className="btn btn-primary btn-sm" onClick={handleDemo} disabled={demoLoading}
            style={{whiteSpace:'nowrap',minWidth:110}}>
            <Zap size={13}/>{demoLoading ? 'Loading…' : 'Try Demo'}
          </button>
        </div>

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
            <label className="form-label">Password</label>
            <div style={{position:'relative'}}>
              <Lock size={15} style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text-muted)'}}/>
              <input type="password" placeholder="••••••••" required minLength={8}
                style={{paddingLeft:'2.2rem'}}
                value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={loading}
            style={{justifyContent:'center',marginTop:'0.5rem'}}>
            {loading ? 'Signing in…' : <><span>Sign In</span><ArrowRight size={16}/></>}
          </button>
        </form>

        <p className="auth-switch">
          No account? <Link to="/register">Create one →</Link>
        </p>
      </div>
    </div>
  );
}
