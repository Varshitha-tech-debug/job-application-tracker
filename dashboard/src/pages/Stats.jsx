/**
 * src/pages/Stats.jsx
 * Stats & analytics page — Recharts visualisations
 */
import { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area,
} from 'recharts';
import { getApplications } from '../api';
import { TrendingUp, Target, CheckCircle, XCircle } from 'lucide-react';

const COLORS = ['#6c63ff','#22d3a5','#f5a623','#38bdf8','#ff5f6d'];

const STATUS_LABELS = {
  applied: 'Applied', oa_test: 'OA/Test', interview: 'Interview', offer: 'Offer', rejected: 'Rejected'
};

// Group apps by ISO week (YYYY-WW)
function weekKey(dateStr) {
  const d  = new Date(dateStr);
  const jan1 = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7);
  return `W${String(week).padStart(2,'0')}`;
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{background:'var(--bg-elevated)',border:'1px solid var(--border)',borderRadius:8,padding:'0.6rem 0.9rem',fontSize:'0.82rem'}}>
      <p style={{color:'var(--text-secondary)',marginBottom:4}}>{label}</p>
      {payload.map(p => (
        <p key={p.name} style={{color: p.color || 'var(--text-primary)'}}>{p.name}: <b>{p.value}</b></p>
      ))}
    </div>
  );
};

export default function Stats() {
  const [apps,    setApps]    = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getApplications().then(r => { setApps(r.data.applications); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="empty-state"><p>Loading stats…</p></div>;
  if (!apps.length) return (
    <div>
      <div className="page-header"><div className="page-title-group"><h1>Stats</h1></div></div>
      <div className="empty-state"><div className="empty-state-icon">📊</div><p>Add some applications to see stats here.</p></div>
    </div>
  );

  // ── Derived data ──────────────────────────────────────────────────

  // Status distribution (pie chart)
  const statusDist = Object.entries(
    apps.reduce((acc, a) => { acc[a.status] = (acc[a.status] || 0) + 1; return acc; }, {})
  ).map(([name, value]) => ({ name: STATUS_LABELS[name] || name, value }));

  // Applications per week (area chart)
  const weekMap = apps.reduce((acc, a) => {
    const k = weekKey(a.applied_date || a.last_updated);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
  const weekData = Object.entries(weekMap).sort(([a],[b]) => a.localeCompare(b))
    .map(([week, count]) => ({ week, Applications: count }));

  // Top companies by applications (bar chart)
  const companyMap = apps.reduce((acc, a) => { acc[a.company] = (acc[a.company]||0)+1; return acc; }, {});
  const companyData = Object.entries(companyMap).sort(([,a],[,b]) => b-a).slice(0,8)
    .map(([company, count]) => ({ company: company.length > 12 ? company.slice(0,12)+'…' : company, Applications: count }));

  // Summary stats
  const total       = apps.length;
  const interviews  = apps.filter(a => ['interview','offer'].includes(a.status)).length;
  const offers      = apps.filter(a => a.status === 'offer').length;
  const rejected    = apps.filter(a => a.status === 'rejected').length;
  const responseRate = total > 0 ? Math.round((interviews + offers) / total * 100) : 0;

  const STATS = [
    { label: 'Total Applied',    value: total,        icon: Target,      color: 'var(--accent)'  },
    { label: 'Interviews',       value: interviews,   icon: TrendingUp,  color: 'var(--info)'    },
    { label: 'Offers',           value: offers,       icon: CheckCircle, color: 'var(--success)' },
    { label: 'Response Rate',    value: `${responseRate}%`, icon: TrendingUp, color: 'var(--warning)' },
  ];

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>Stats</h1>
          <p className="page-subtitle">Your application analytics at a glance</p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="stats-grid">
        {STATS.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="stat-card">
            <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'0.5rem'}}>
              <Icon size={18} style={{color}}/>
            </div>
            <div className="stat-value" style={{color}}>{value}</div>
            <div className="stat-label">{label}</div>
          </div>
        ))}
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'1.5rem',marginBottom:'1.5rem'}}>
        {/* Applications per week */}
        <div className="card">
          <h3 style={{marginBottom:'1.25rem',fontSize:'0.95rem'}}>📅 Applications per Week</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={weekData}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#6c63ff" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#6c63ff" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)"/>
              <XAxis dataKey="week" tick={{fill:'var(--text-muted)',fontSize:11}}/>
              <YAxis allowDecimals={false} tick={{fill:'var(--text-muted)',fontSize:11}}/>
              <Tooltip content={<CustomTooltip/>}/>
              <Area type="monotone" dataKey="Applications" stroke="#6c63ff" strokeWidth={2} fill="url(#areaGrad)"/>
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Status distribution */}
        <div className="card">
          <h3 style={{marginBottom:'1.25rem',fontSize:'0.95rem'}}>🎯 Status Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusDist} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                {statusDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]}/>)}
              </Pie>
              <Tooltip content={<CustomTooltip/>}/>
              <Legend wrapperStyle={{fontSize:'0.78rem',color:'var(--text-secondary)'}}/>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top companies */}
      <div className="card">
        <h3 style={{marginBottom:'1.25rem',fontSize:'0.95rem'}}>🏢 Top Companies Applied To</h3>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={companyData} margin={{left:-10}}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false}/>
            <XAxis dataKey="company" tick={{fill:'var(--text-muted)',fontSize:11}}/>
            <YAxis allowDecimals={false} tick={{fill:'var(--text-muted)',fontSize:11}}/>
            <Tooltip content={<CustomTooltip/>}/>
            <Bar dataKey="Applications" radius={[4,4,0,0]}>
              {companyData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]}/>)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
