import { useEffect, useState } from 'react';
import { Truck, Users, Wallet, TrendingUp, TrendingDown, AlertTriangle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../services/api';

export default function Dashboard() {
  const [data, setData]   = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/finances/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Erreur de chargement'));
  }, []);

  if (error) return <div style={{ color: 'var(--accent-alert)', padding: 40, textAlign: 'center' }}>{error}</div>;
  if (!data)  return <div style={{ color: 'var(--text-secondary)', padding: 40, textAlign: 'center' }}>Chargement...</div>;

  const fmt = (n) => Number(n || 0).toLocaleString('fr-FR') + ' Ar';
  const benefice = data.financier.benefice;

  const chartData = (data.graphique || []).map((g) => ({
    mois: g.mois, depenses: parseFloat(g.total_depenses) || 0,
  }));

  return (
    <div>
      <header style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 }}>Tableau de bord</h1>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>Vue d'ensemble — ce mois-ci</p>
      </header>

      <div style={s.statsGrid}>
        <StatCard icon={<Truck size={20} />}   label="Camions actifs"  value={`${data.camions.actifs || 0} / ${data.camions.total || 0}`} accent="route" footer={`${data.camions.en_panne || 0} en panne`} />
        <StatCard icon={<Users size={20} />}   label="Chauffeurs"      value={data.chauffeurs.total || 0} accent="info" footer={`${data.chauffeurs.en_mission || 0} en mission`} />
        <StatCard icon={<Wallet size={20} />}  label="Revenus du mois" value={fmt(data.financier.revenus)} accent="gps" />
        <StatCard icon={benefice >= 0 ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
          label="Bénéfice" value={fmt(benefice)} accent={benefice >= 0 ? 'gps' : 'alert'}
          footer={`Dépenses: ${fmt(data.financier.depenses)}`} />
      </div>

      {data.alertes > 0 && (
        <div style={s.alertBanner}>
          <AlertTriangle size={18} />
          <span>{data.alertes} alerte(s) non lue(s)</span>
        </div>
      )}

      <div style={s.chartCard}>
        <h2 style={{ fontSize: 14.5, fontWeight: 600, margin: '0 0 16px 0' }}>Dépenses — 6 derniers mois</h2>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="cDep" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF8A3D" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#FF8A3D" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#2C3440" vertical={false} />
              <XAxis dataKey="mois" stroke="#8B95A3" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#8B95A3" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: '#1B212B', border: '1px solid #2C3440', borderRadius: 8, fontSize: 13 }} />
              <Area type="monotone" dataKey="depenses" name="Dépenses" stroke="#FF8A3D" fill="url(#cDep)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <p style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>Pas encore de données.</p>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, footer, accent }) {
  const colors = { route: 'var(--accent-route)', gps: 'var(--accent-gps)', alert: 'var(--accent-alert)', info: 'var(--accent-info)' };
  const c = colors[accent];
  return (
    <div style={s.statCard}>
      <div style={{ width: 36, height: 36, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14, color: c, background: c + '1A' }}>{icon}</div>
      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700 }}>{value}</div>
      {footer && <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 8 }}>{footer}</div>}
    </div>
  );
}

const s = {
  statsGrid:  { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 24 },
  statCard:   { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: '18px 20px' },
  alertBanner: { display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: 'rgba(255,92,92,0.1)', border: '1px solid rgba(255,92,92,0.3)', borderRadius: 'var(--radius-sm)', color: 'var(--accent-alert)', fontSize: 13.5, marginBottom: 24 },
  chartCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 20 },
};
