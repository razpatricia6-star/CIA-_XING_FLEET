import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, Eye, EyeOff, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd]   = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Connexion impossible. Vérifiez vos identifiants.');
    } finally { setLoading(false); }
  };

  return (
    <div style={s.page}>
      <div style={s.grid} />
      <div style={s.card}>
        <div style={s.logoRow}>
          <div style={s.logoBox}><Truck size={22} color="#14181F" strokeWidth={2.5} /></div>
          <div>
            <div style={s.brandName}>FLEET</div>
            <div style={s.brandSub}>GESTION DE FLOTTE — CIA XING </div>
          </div>
        </div>

        <h1 style={s.title}>Connexion</h1>
        <p style={s.subtitle}>Accédez à votre tableau de bord</p>

        <form onSubmit={handleSubmit} style={s.form}>
          <div style={s.field}>
            <label style={s.label}>Adresse e-mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@fleet.mg" required style={s.input} />
          </div>

          <div style={s.field}>
            <label style={s.label}>Mot de passe</label>
            <div style={{ position: 'relative' }}>
              <input type={showPwd ? 'text' : 'password'} value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••" required style={{ ...s.input, paddingRight: 44 }} />
              <button type="button" onClick={() => setShowPwd(!showPwd)} style={s.eyeBtn}>
                {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && (
            <div style={s.errorBox}>
              <AlertCircle size={16} /><span>{error}</span>
            </div>
          )}

          <button type="submit" disabled={loading} style={s.submitBtn}>
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>

        <div style={s.footer}>CIA XING · Antananarivo</div>
      </div>
    </div>
  );
}

const s = {
  page:      { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden', background: 'var(--bg-deep)' },
  grid:      { position: 'absolute', inset: 0, backgroundImage: 'linear-gradient(var(--border-soft) 1px, transparent 1px), linear-gradient(90deg, var(--border-soft) 1px, transparent 1px)', backgroundSize: '48px 48px', opacity: 0.25, maskImage: 'radial-gradient(circle at 50% 40%, black, transparent 75%)' },
  card:      { position: 'relative', zIndex: 1, width: 400, background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', padding: '36px 32px', boxShadow: '0 20px 60px rgba(0,0,0,0.4)' },
  logoRow:   { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 },
  logoBox:   { width: 40, height: 40, borderRadius: 'var(--radius-sm)', background: 'var(--accent-route)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  brandName: { fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, letterSpacing: '0.05em' },
  brandSub:  { fontSize: 12, color: 'var(--text-secondary)' },
  title:     { fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, margin: '0 0 4px 0' },
  subtitle:  { fontSize: 14, color: 'var(--text-secondary)', margin: '0 0 24px 0' },
  form:      { display: 'flex', flexDirection: 'column', gap: 16 },
  field:     { display: 'flex', flexDirection: 'column', gap: 6 },
  label:     { fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 500 },
  input:     { width: '100%', padding: '11px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 14, outline: 'none' },
  eyeBtn:    { position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex', padding: 4 },
  errorBox:  { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--accent-alert)', background: 'rgba(255,92,92,0.1)', border: '1px solid rgba(255,92,92,0.3)', borderRadius: 'var(--radius-sm)', padding: '10px 12px' },
  submitBtn: { marginTop: 4, padding: '12px', borderRadius: 'var(--radius-sm)', border: 'none', background: 'var(--accent-route)', color: '#14181F', fontWeight: 600, fontSize: 14.5 },
  footer:    { marginTop: 28, textAlign: 'center', fontSize: 11.5, color: 'var(--text-tertiary)' },
};
