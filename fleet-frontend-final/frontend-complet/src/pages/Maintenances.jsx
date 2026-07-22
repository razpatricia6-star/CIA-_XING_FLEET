import { useEffect, useState } from 'react';
import { Plus, Wrench, X, AlertTriangle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const TYPES = ['vidange','pneus','revision','freins','autre'];

export default function Maintenances() {
  const [maintenances, setMaintenances] = useState([]);
  const [camions, setCamions]           = useState([]);
  const [alertes, setAlertes]           = useState({ maintenances: [], expirations: [] });
  const [loading, setLoading]           = useState(true);
  const [showForm, setShowForm]         = useState(false);
  const [filterCamion, setFilterCamion] = useState('');
  const { user } = useAuth();
  const canEdit = ['administrateur','gestionnaire'].includes(user?.role);

  const load = () => {
    setLoading(true);
    const params = {};
    if (filterCamion) params.camion_id = filterCamion;
    Promise.all([
      api.get('/maintenances', { params }),
      api.get('/camions'),
      api.get('/maintenances/alertes'),
    ]).then(([m, c, a]) => {
      setMaintenances(m.data.data);
      setCamions(c.data.data);
      setAlertes(a.data.data);
    }).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [filterCamion]);

  const fmt = (n) => Number(n || 0).toLocaleString('fr-FR') + ' Ar';

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Maintenances</h1>
          <p style={s.subtitle}>{maintenances.length} maintenance(s) enregistrée(s)</p>
        </div>
        {canEdit && (
          <button style={s.addBtn} onClick={() => setShowForm(true)}>
            <Plus size={16} /> Ajouter
          </button>
        )}
      </header>

      {/* Alertes */}
      {(alertes.maintenances?.length > 0 || alertes.expirations?.length > 0) && (
        <div style={s.alertCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, color: 'var(--accent-alert)', fontWeight: 600 }}>
            <AlertTriangle size={18} /> Alertes à traiter
          </div>
          {alertes.expirations?.map((c) => (
            <div key={c.id} style={s.alertItem}>
              ⚠️ <strong>{c.immatriculation}</strong> —
              {c.assurance_expiration && ` Assurance expire le ${new Date(c.assurance_expiration).toLocaleDateString('fr-FR')}`}
              {c.visite_technique_expiration && ` · Visite technique expire le ${new Date(c.visite_technique_expiration).toLocaleDateString('fr-FR')}`}
            </div>
          ))}
          {alertes.maintenances?.map((m) => (
            <div key={m.id} style={s.alertItem}>
              🔧 <strong>{m.immatriculation}</strong> — {m.type} prévu le {new Date(m.prochaine_maintenance).toLocaleDateString('fr-FR')}
            </div>
          ))}
        </div>
      )}

      {/* Filtre */}
      <div style={s.filterBar}>
        <label style={s.filterLabel}>Camion</label>
        <select value={filterCamion} onChange={(e) => setFilterCamion(e.target.value)} style={s.select}>
          <option value="">Tous</option>
          {camions.map((c) => <option key={c.id} value={c.id}>{c.immatriculation} — {c.marque}</option>)}
        </select>
      </div>

      {loading ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : maintenances.length === 0 ? (
          <div style={s.emptyState}><Wrench size={32} color="var(--text-tertiary)"/><p>Aucune maintenance trouvée.</p></div>
        ) : (
          <div style={s.tableCard}>
            <table style={s.table}>
              <thead>
                <tr>
                  {['Date','Camion','Type','Description','Coût','Prochaine maintenance'].map((h) => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {maintenances.map((m) => (
                  <tr key={m.id} style={s.tr}>
                    <td style={s.td}>{new Date(m.date_maintenance).toLocaleDateString('fr-FR')}</td>
                    <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{m.immatriculation}</td>
                    <td style={s.td}>
                      <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, color: 'var(--accent-route)', background: 'var(--accent-route-dim)' }}>
                        {m.type}
                      </span>
                    </td>
                    <td style={s.td}>{m.description || '—'}</td>
                    <td style={{ ...s.td, fontFamily: 'var(--font-mono)' }}>{m.cout ? fmt(m.cout) : '—'}</td>
                    <td style={s.td}>{m.prochaine_maintenance ? new Date(m.prochaine_maintenance).toLocaleDateString('fr-FR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

      {showForm && (
        <MaintenanceFormModal camions={camions}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function MaintenanceFormModal({ camions, onClose, onSaved }) {
  const today = new Date().toISOString().slice(0,10);
  const [form, setForm] = useState({
    camion_id: '', type: 'vidange', description: '', cout: '',
    kilometrage: '', date_maintenance: today,
    prochaine_maintenance: '', prochain_km: '', prestataire: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const update = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try { await api.post('/maintenances', form); onSaved(); }
    catch (err) { setError(err.response?.data?.message || 'Erreur'); }
    finally { setSaving(false); }
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>Nouvelle maintenance</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} style={s.formGrid}>
          <Field label="Camion *" full>
            <select required value={form.camion_id} onChange={(e) => update('camion_id', e.target.value)} style={s.input}>
              <option value="">— Sélectionner —</option>
              {camions.map((c) => <option key={c.id} value={c.id}>{c.immatriculation} — {c.marque}</option>)}
            </select>
          </Field>
          <Field label="Type *">
            <select required value={form.type} onChange={(e) => update('type', e.target.value)} style={s.input}>
              {TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Date maintenance *">
            <input required type="date" value={form.date_maintenance} onChange={(e) => update('date_maintenance', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Coût (Ar)">
            <input type="number" value={form.cout} onChange={(e) => update('cout', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Kilométrage actuel">
            <input type="number" value={form.kilometrage} onChange={(e) => update('kilometrage', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Prestataire">
            <input value={form.prestataire} onChange={(e) => update('prestataire', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Prochaine maintenance">
            <input type="date" value={form.prochaine_maintenance} onChange={(e) => update('prochaine_maintenance', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Prochain km">
            <input type="number" value={form.prochain_km} onChange={(e) => update('prochain_km', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Description" full>
            <textarea value={form.description} onChange={(e) => update('description', e.target.value)} style={{ ...s.input, minHeight: 70, resize: 'vertical' }}/>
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

const s = {
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title:      { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 },
  subtitle:   { fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 },
  addBtn:     { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'var(--accent-route)', color: '#14181F', border: 'none', borderRadius: 'var(--radius-sm)', fontWeight: 600, fontSize: 13.5 },
  alertCard:  { background: 'rgba(255,92,92,0.08)', border: '1px solid rgba(255,92,92,0.3)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 20 },
  alertItem:  { fontSize: 13, color: 'var(--text-primary)', padding: '4px 0' },
  filterBar:  { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 },
  filterLabel:{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 500 },
  select:     { padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13 },
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '60px 0', color: 'var(--text-secondary)', fontSize: 13.5 },
  tableCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', overflow: 'auto' },
  table:      { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:         { textAlign: 'left', padding: '10px 14px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 11.5, borderBottom: '1px solid var(--border-soft)' },
  tr:         { borderBottom: '1px solid var(--border-soft)' },
  td:         { padding: '12px 14px', color: 'var(--text-primary)' },
  overlay:    { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 },
  modal:      { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', width: 560, maxHeight: '90vh', overflowY: 'auto', padding: 24 },
  modalHeader:{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn:   { background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex' },
  formGrid:   { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  input:      { width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none' },
  formActions:{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn:  { padding: '10px 18px', background: 'none', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5 },
  saveBtn:    { padding: '10px 18px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontWeight: 600, fontSize: 13.5 },
};
