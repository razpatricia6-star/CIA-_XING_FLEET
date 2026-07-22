import { useEffect, useState } from 'react';
import { Plus, FileText, X, Download, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const TYPES   = { devis: 'Devis', facture: 'Facture', recu: 'Reçu' };
const STATUTS = {
  brouillon: { label: 'Brouillon', color: 'var(--text-tertiary)' },
  envoye:    { label: 'Envoyé',    color: 'var(--accent-info)' },
  paye:      { label: 'Payé',      color: 'var(--accent-gps)' },
  annule:    { label: 'Annulé',    color: 'var(--accent-alert)' },
};

export default function Factures() {
  const [factures, setFactures] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShowForm] = useState(false);
  const { user } = useAuth();
  const canEdit = ['administrateur','comptable'].includes(user?.role);

  const load = () => {
    setLoading(true);
    api.get('/factures').then((r) => setFactures(r.data.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleUpdateStatut = async (id, statut) => {
    await api.put(`/factures/${id}/statut`, { statut });
    load();
  };

  const handleDownloadPDF = (id, numero) => {
    const token = localStorage.getItem('fleet_token');
    fetch(`/api/factures/${id}/pdf`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob()).then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `${numero}.pdf`; a.click();
        URL.revokeObjectURL(url);
      });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Hamafa io facture io marina ve?')) return;
    try {
      await api.delete(`/factures/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression');
    }
  };

  const fmt = (n) => Number(n || 0).toLocaleString('fr-FR') + ' Ar';

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Factures</h1>
          <p style={s.subtitle}>{factures.length} facture(s) enregistrée(s)</p>
        </div>
        {canEdit && (
          <button style={s.addBtn} onClick={() => setShowForm(true)}>
            <Plus size={16}/> Nouvelle facture
          </button>
        )}
      </header>

      {loading ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : factures.length === 0 ? (
          <div style={s.emptyState}><FileText size={32} color="var(--text-tertiary)"/><p>Aucune facture trouvée.</p></div>
        ) : (
          <div style={s.tableCard}>
            <table style={s.table}>
              <thead>
                <tr>{['Numéro','Type','Client','Montant HT','TVA','Total TTC','Statut','Actions'].map((h) => <th key={h} style={s.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {factures.map((f) => {
                  const st = STATUTS[f.statut] || STATUTS.brouillon;
                  return (
                    <tr key={f.id} style={s.tr}>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{f.numero}</td>
                      <td style={s.td}>{TYPES[f.type] || f.type}</td>
                      <td style={s.td}>{f.client_nom || '—'}{f.societe ? ` · ${f.societe}` : ''}</td>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)' }}>{fmt(f.montant_ht)}</td>
                      <td style={s.td}>{f.tva}%</td>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{fmt(f.montant_ttc)}</td>
                      <td style={s.td}>
                        {canEdit ? (
                          <select value={f.statut} onChange={(e) => handleUpdateStatut(f.id, e.target.value)}
                            style={{ ...s.select, fontSize: 11, padding: '3px 8px', color: st.color }}>
                            {Object.entries(STATUTS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                          </select>
                        ) : (
                          <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, color: st.color, background: st.color+'1A' }}>{st.label}</span>
                        )}
                      </td>
                      <td style={s.td}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button onClick={() => handleDownloadPDF(f.id, f.numero)} style={s.iconBtn} title="Télécharger PDF">
                            <Download size={14}/>
                          </button>
                          {canEdit && (
                            <button onClick={() => handleDelete(f.id)} style={{ ...s.iconBtn, color: 'var(--accent-alert)' }} title="Supprimer">
                              <Trash2 size={14}/>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      {showForm && <FactureFormModal onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }}/>}
    </div>
  );
}

function FactureFormModal({ onClose, onSaved }) {
  const today = new Date().toISOString().slice(0,10);
  const [form, setForm] = useState({ type: 'facture', client_id: '', montant_ht: '', tva: 20, notes: '', date_echeance: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const update = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try { await api.post('/factures', form); onSaved(); }
    catch (err) { setError(err.response?.data?.message || 'Erreur'); }
    finally { setSaving(false); }
  };

  const montantTTC = form.montant_ht ? (parseFloat(form.montant_ht) * (1 + parseFloat(form.tva)/100)).toLocaleString('fr-FR') : '—';

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>Nouvelle facture</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} style={s.formGrid}>
          <Field label="Type">
            <select value={form.type} onChange={(e) => update('type', e.target.value)} style={s.input}>
              {Object.entries(TYPES).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <Field label="Date échéance">
            <input type="date" value={form.date_echeance} onChange={(e) => update('date_echeance', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Montant HT (Ar) *">
            <input required type="number" value={form.montant_ht} onChange={(e) => update('montant_ht', e.target.value)} style={s.input}/>
          </Field>
          <Field label="TVA (%)">
            <input type="number" value={form.tva} onChange={(e) => update('tva', e.target.value)} style={s.input}/>
          </Field>
          <Field label="Total TTC (calculé)" full>
            <div style={{ padding: '10px 12px', background: 'var(--bg-deep)', borderRadius: 'var(--radius-sm)', fontSize: 16, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--accent-gps)' }}>
              {montantTTC} Ar
            </div>
          </Field>
          <Field label="Notes" full>
            <textarea value={form.notes} onChange={(e) => update('notes', e.target.value)} style={{ ...s.input, minHeight: 70, resize: 'vertical' }}/>
          </Field>
          {error && <div style={{ gridColumn: '1/-1', color: 'var(--accent-alert)', fontSize: 13 }}>{error}</div>}
          <div style={s.formActions}>
            <button type="button" onClick={onClose} style={s.cancelBtn}>Annuler</button>
            <button type="submit" disabled={saving} style={s.saveBtn}>{saving ? 'Création...' : 'Créer la facture'}</button>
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
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '60px 0', color: 'var(--text-secondary)', fontSize: 13.5 },
  tableCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', overflow: 'auto' },
  table:      { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:         { textAlign: 'left', padding: '10px 14px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 11.5, borderBottom: '1px solid var(--border-soft)' },
  tr:         { borderBottom: '1px solid var(--border-soft)' },
  td:         { padding: '12px 14px', color: 'var(--text-primary)' },
  select:     { padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13 },
  iconBtn:    { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, background: 'var(--bg-panel-alt)', border: 'none', borderRadius: 'var(--radius-sm)', color: 'var(--accent-info)' },
  overlay:    { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 },
  modal:      { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', width: 520, maxHeight: '90vh', overflowY: 'auto', padding: 24 },
  modalHeader:{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn:   { background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex' },
  formGrid:   { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  input:      { width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none' },
  formActions:{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn:  { padding: '10px 18px', background: 'none', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5 },
  saveBtn:    { padding: '10px 18px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontWeight: 600, fontSize: 13.5 },
};
