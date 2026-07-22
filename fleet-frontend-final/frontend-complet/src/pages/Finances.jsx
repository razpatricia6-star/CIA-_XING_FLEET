import { useEffect, useState, useCallback } from 'react';
import { Plus, Wallet, TrendingUp, TrendingDown, X, Settings, Trash2 } from 'lucide-react';
import { PieChart, Pie, Cell, Legend, Tooltip as RTooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const today     = () => new Date().toISOString().slice(0, 10);
const firstDay  = () => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0, 10); };
const labelize  = (slug) => slug.charAt(0).toUpperCase() + slug.slice(1).replace(/_/g, ' ');

export default function Finances() {
  const [camions, setCamions]         = useState([]);
  const [categories, setCategories]   = useState([]);
  const [camionId, setCamionId]       = useState('');
  const [dateDebut, setDateDebut]     = useState(firstDay());
  const [dateFin, setDateFin]         = useState(today());
  const [depenses, setDepenses]       = useState([]);
  const [revenusTotal, setRevenusTotal] = useState(0);
  const [loading, setLoading]         = useState(true);
  const [showForm, setShowForm]       = useState(false);
  const [showCatMgr, setShowCatMgr]  = useState(false);
  const { user } = useAuth();
  const canEdit = ['administrateur','comptable'].includes(user?.role);

  const CATEGORIES = {};
  categories.forEach((c) => { CATEGORIES[c.nom] = { label: labelize(c.nom), color: c.couleur }; });

  const loadCats = () => api.get('/categories').then((r) => setCategories(r.data.data)).catch(() => {});

  const loadDepenses = useCallback(() => {
    setLoading(true);
    const params = { date_debut: dateDebut, date_fin: dateFin };
    if (camionId) params.camion_id = camionId;
    api.get('/finances/depenses', { params }).then((r) => setDepenses(r.data.data)).catch(() => {}).finally(() => setLoading(false));
  }, [camionId, dateDebut, dateFin]);

  useEffect(() => { api.get('/camions').then((r) => setCamions(r.data.data)).catch(() => {}); loadCats(); }, []);
  useEffect(() => { loadDepenses(); }, [loadDepenses]);
  useEffect(() => {
    api.get('/finances/revenus', { params: { date_debut: dateDebut, date_fin: dateFin } })
      .then((r) => setRevenusTotal(r.data.totalPaye || 0)).catch(() => {});
  }, [dateDebut, dateFin]);

  const totalDep  = depenses.reduce((s, d) => s + parseFloat(d.montant), 0);
  const benefice  = revenusTotal - totalDep;
  const fmt       = (n) => Number(n || 0).toLocaleString('fr-FR') + ' Ar';

  const parCat = Object.keys(CATEGORIES).map((cat) => ({
    name: CATEGORIES[cat].label,
    value: depenses.filter((d) => d.categorie === cat).reduce((s, d) => s + parseFloat(d.montant), 0),
    color: CATEGORIES[cat].color || '#8B95A3',
  })).filter((c) => c.value > 0);

  const parJour = {};
  depenses.forEach((d) => { const j = d.date_depense.slice(0,10); parJour[j] = (parJour[j]||0) + parseFloat(d.montant); });
  const evolution = Object.entries(parJour).sort(([a],[b]) => a.localeCompare(b)).map(([date,montant]) => ({ date: date.slice(5), montant }));

  const handleDeleteDep = async (id) => {
    if (!window.confirm('Hamafa io dépense io marina ve?')) return;
    await api.delete(`/finances/depenses/${id}`);
    loadDepenses();
  };

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Finances</h1>
          <p style={s.subtitle}>{camions.find((c) => String(c.id) === String(camionId))?.immatriculation || 'Tous les camions'}</p>
        </div>
        {canEdit && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={s.secBtn} onClick={() => setShowCatMgr(true)}><Settings size={16} /> Catégories</button>
            <button style={s.addBtn} onClick={() => setShowForm(true)}><Plus size={16} /> Ajouter</button>
          </div>
        )}
      </header>

      {/* Filtres */}
      <div style={s.filterCard}>
        <div style={s.filterRow}>
          <FilterField label="Camion">
            <select value={camionId} onChange={(e) => setCamionId(e.target.value)} style={s.select}>
              <option value="">Tous les camions</option>
              {camions.map((c) => <option key={c.id} value={c.id}>{c.immatriculation} — {c.marque}</option>)}
            </select>
          </FilterField>
          <FilterField label="Du">
            <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} style={s.select} />
          </FilterField>
          <FilterField label="Au">
            <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} style={s.select} />
          </FilterField>
        </div>
      </div>

      {/* Stats */}
      <div style={s.statsRow}>
        <StatBox icon={<Wallet size={18}/>}      label="Total dépenses"   value={fmt(totalDep)}    color="var(--accent-route)" />
        <StatBox icon={<TrendingUp size={18}/>}  label="Revenus encaissés" value={fmt(revenusTotal)} color="var(--accent-gps)" />
        <StatBox icon={benefice>=0?<TrendingUp size={18}/>:<TrendingDown size={18}/>}
          label="Solde" value={fmt(benefice)} color={benefice>=0?'var(--accent-gps)':'var(--accent-alert)'} />
      </div>

      {loading ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : depenses.length === 0 ? (
          <div style={s.emptyState}><Wallet size={32} color="var(--text-tertiary)"/><p>Aucune dépense sur cette période.</p></div>
        ) : (
          <div style={s.chartsRow}>
            <div style={s.chartCard}>
              <h3 style={s.chartTitle}>Répartition par catégorie</h3>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie data={parCat} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {parCat.map((e,i) => <Cell key={i} fill={e.color} stroke="var(--bg-panel)" strokeWidth={2} />)}
                  </Pie>
                  <RTooltip formatter={(v) => fmt(v)} contentStyle={{ background: '#1B212B', border: '1px solid #2C3440', borderRadius: 8, fontSize: 12.5 }} />
                  <Legend layout="vertical" align="right" verticalAlign="middle"
                    formatter={(v) => <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{v}</span>} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={s.chartCard}>
              <h3 style={s.chartTitle}>Évolution des dépenses</h3>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={evolution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2C3440" vertical={false} />
                  <XAxis dataKey="date" stroke="#8B95A3" fontSize={11.5} tickLine={false} axisLine={false} />
                  <YAxis stroke="#8B95A3" fontSize={11.5} tickLine={false} axisLine={false} />
                  <RTooltip formatter={(v) => fmt(v)} contentStyle={{ background: '#1B212B', border: '1px solid #2C3440', borderRadius: 8, fontSize: 12.5 }} />
                  <Line type="monotone" dataKey="montant" stroke="#FF8A3D" strokeWidth={2.5} dot={{ r: 3, fill: '#FF8A3D' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

      {/* Tableau */}
      <div style={s.tableCard}>
        <h3 style={s.chartTitle}>Détail des dépenses ({depenses.length})</h3>
        <div style={{ overflowX: 'auto' }}>
          <table style={s.table}>
            <thead>
              <tr>
                {['Date','Camion','Catégorie','Description','Montant', canEdit && 'Action'].filter(Boolean).map((h) => (
                  <th key={h} style={{ ...s.th, textAlign: h==='Montant'?'right':'left' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {depenses.map((d) => (
                <tr key={d.id} style={s.tr}>
                  <td style={s.td}>{new Date(d.date_depense).toLocaleDateString('fr-FR')}</td>
                  <td style={s.td}>{d.immatriculation || '—'}</td>
                  <td style={s.td}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20,
                      color: CATEGORIES[d.categorie]?.color || '#8B95A3',
                      background: (CATEGORIES[d.categorie]?.color || '#8B95A3') + '1A' }}>
                      {CATEGORIES[d.categorie]?.label || labelize(d.categorie)}
                    </span>
                  </td>
                  <td style={s.td}>{d.description || '—'}</td>
                  <td style={{ ...s.td, textAlign: 'right', fontFamily: 'var(--font-mono)' }}>{fmt(d.montant)}</td>
                  {canEdit && (
                    <td style={s.td}>
                      <button onClick={() => handleDeleteDep(d.id)} style={s.delBtn}><Trash2 size={14}/></button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {showCatMgr && <CategoryModal categories={categories} onClose={() => setShowCatMgr(false)} onChanged={loadCats} />}
      {showForm   && <DepenseModal camions={camions} categories={categories} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); loadDepenses(); }} />}
    </div>
  );
}

function StatBox({ icon, label, value, color }) {
  return (
    <div style={s.statBox}>
      <div style={{ width: 38, height: 38, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color, background: color + '1A' }}>{icon}</div>
      <div><div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>{label}</div><div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700, marginTop: 2 }}>{value}</div></div>
    </div>
  );
}

function CategoryModal({ categories, onClose, onChanged }) {
  const [list, setList] = useState(categories);
  const [newNom, setNewNom]   = useState('');
  const [newColor, setNewColor] = useState('#FF8A3D');
  const [error, setError] = useState('');

  const refresh = async () => { const r = await api.get('/categories'); setList(r.data.data); onChanged(); };
  const handleAdd = async (e) => {
    e.preventDefault(); if (!newNom.trim()) return;
    try { await api.post('/categories', { nom: newNom, couleur: newColor }); setNewNom(''); await refresh(); }
    catch (err) { setError(err.response?.data?.message || 'Erreur'); }
  };
  const handleColorChange = async (id, couleur) => {
    setList((l) => l.map((c) => (c.id===id ? {...c, couleur} : c)));
    await api.put(`/categories/${id}`, { couleur }); onChanged();
  };
  const handleDelete = async (id, nom) => {
    if (!window.confirm(`Hamafa ny catégorie "${labelize(nom)}"?`)) return;
    try { await api.delete(`/categories/${id}`); await refresh(); }
    catch (err) { alert(err.response?.data?.message || 'Erreur'); }
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={{ ...s.modal, width: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>Gérer les catégories</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18}/></button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
          {list.map((c) => (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'var(--bg-panel-alt)', borderRadius: 'var(--radius-sm)' }}>
              <input type="color" value={c.couleur} onChange={(e) => handleColorChange(c.id, e.target.value)} style={s.colorInput} />
              <span style={{ flex: 1, fontSize: 13.5 }}>{labelize(c.nom)}</span>
              <button onClick={() => handleDelete(c.id, c.nom)} style={s.delBtn}><Trash2 size={14}/></button>
            </div>
          ))}
        </div>
        <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8 }}>
          <input value={newNom} onChange={(e) => setNewNom(e.target.value)} placeholder="Nouvelle catégorie..." style={{ ...s.input, flex: 1 }} />
          <input type="color" value={newColor} onChange={(e) => setNewColor(e.target.value)} style={s.colorInput} />
          <button type="submit" style={s.saveBtn}><Plus size={15}/></button>
        </form>
        {error && <div style={{ color: 'var(--accent-alert)', fontSize: 13, marginTop: 10 }}>{error}</div>}
      </div>
    </div>
  );
}

function DepenseModal({ camions, categories, onClose, onSaved }) {
  const [form, setForm] = useState({ camion_id: '', categorie: categories[0]?.nom || '', montant: '', description: '', date_depense: today() });
  const [justificatif, setJustificatif] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const update = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k,v]) => fd.append(k, v));
      if (justificatif) fd.append('justificatif', justificatif);
      await api.post('/finances/depenses', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onSaved();
    } catch (err) { setError(err.response?.data?.message || 'Erreur'); }
    finally { setSaving(false); }
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>Nouvelle dépense</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} style={s.formGrid}>
          <Field label="Camion" full>
            <select value={form.camion_id} onChange={(e) => update('camion_id', e.target.value)} style={s.input}>
              <option value="">— Dépense générale —</option>
              {camions.map((c) => <option key={c.id} value={c.id}>{c.immatriculation} — {c.marque}</option>)}
            </select>
          </Field>
          <Field label="Catégorie *">
            <select required value={form.categorie} onChange={(e) => update('categorie', e.target.value)} style={s.input}>
              {categories.map((c) => <option key={c.id} value={c.nom}>{labelize(c.nom)}</option>)}
            </select>
          </Field>
          <Field label="Montant (Ar) *">
            <input required type="number" value={form.montant} onChange={(e) => update('montant', e.target.value)} style={s.input} />
          </Field>
          <Field label="Date *">
            <input required type="date" value={form.date_depense} onChange={(e) => update('date_depense', e.target.value)} style={s.input} />
          </Field>
          <Field label="Justificatif">
            <input type="file" accept="image/*" onChange={(e) => setJustificatif(e.target.files[0])} style={s.input} />
          </Field>
          <Field label="Description" full>
            <textarea value={form.description} onChange={(e) => update('description', e.target.value)} style={{ ...s.input, minHeight: 70, resize: 'vertical' }} />
          </Field>
          {error && <div style={{ gridColumn: '1/-1', color: 'var(--accent-alert)', fontSize: 13 }}>{error}</div>}
          <div style={s.formActions}>
            <button type="button" onClick={onClose} style={s.cancelBtn}>Annuler</button>
            <button type="submit" disabled={saving} style={s.saveBtn}>{saving ? 'Enregistrement...' : 'Enregistrer'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children, full }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, gridColumn: full ? '1 / -1' : 'auto' }}>
      <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</label>
      {children}
    </div>
  );
}

function FilterField({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 180 }}>
      <label style={{ fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 }}>{label}</label>
      {children}
    </div>
  );
}

const s = {
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title:      { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 },
  subtitle:   { fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 },
  addBtn:     { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'var(--accent-route)', color: '#14181F', border: 'none', borderRadius: 'var(--radius-sm)', fontWeight: 600, fontSize: 13.5 },
  secBtn:     { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', fontWeight: 500, fontSize: 13.5 },
  filterCard: { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 20 },
  filterRow:  { display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end' },
  select:     { padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13 },
  statsRow:   { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 24 },
  statBox:    { display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: '14px 16px' },
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '50px 0', color: 'var(--text-secondary)', fontSize: 13.5 },
  chartsRow:  { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 },
  chartCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 18 },
  chartTitle: { fontSize: 14, fontWeight: 600, margin: '0 0 12px 0' },
  tableCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 18 },
  table:      { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:         { padding: '8px 10px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 11.5, borderBottom: '1px solid var(--border-soft)' },
  tr:         { borderBottom: '1px solid var(--border-soft)' },
  td:         { padding: '10px 10px', color: 'var(--text-primary)' },
  delBtn:     { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, background: 'none', border: 'none', color: 'var(--accent-alert)', borderRadius: 'var(--radius-sm)', flexShrink: 0 },
  overlay:    { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 },
  modal:      { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', width: 540, maxHeight: '90vh', overflowY: 'auto', padding: 24 },
  modalHeader:{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn:   { background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex' },
  formGrid:   { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  input:      { width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none' },
  formActions:{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn:  { padding: '10px 18px', background: 'none', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5 },
  saveBtn:    { padding: '10px 18px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontWeight: 600, fontSize: 13.5 },
  colorInput: { width: 32, height: 32, padding: 0, border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', background: 'none', cursor: 'pointer', flexShrink: 0 },
};
