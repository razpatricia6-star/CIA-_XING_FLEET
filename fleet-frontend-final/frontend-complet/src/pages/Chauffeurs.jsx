import { useEffect, useState } from 'react';
import { Plus, Search, Users, X, Pencil, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const STATUTS = {
  disponible: { label: 'Disponible', color: 'var(--accent-gps)' },
  en_mission: { label: 'En mission', color: 'var(--accent-route)' },
  conge:      { label: 'Congé',      color: 'var(--accent-info)' },
  inactif:    { label: 'Inactif',    color: 'var(--text-tertiary)' },
};

export default function Chauffeurs() {
  const [chauffeurs, setChauffeurs] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [showForm, setShowForm]     = useState(false);
  const [editing, setEditing]       = useState(null);
  const { user } = useAuth();
  const canEdit   = ['administrateur','gestionnaire'].includes(user?.role);
  const canDelete = user?.role === 'administrateur';

  const load = () => {
    setLoading(true);
    api.get('/chauffeurs').then((r) => setChauffeurs(r.data.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = chauffeurs.filter((c) =>
    `${c.nom} ${c.prenom || ''} ${c.telephone || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id) => {
    if (!window.confirm('Hamafa io chauffeur io marina ve?')) return;
    await api.delete(`/chauffeurs/${id}`);
    load();
  };

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Chauffeurs</h1>
          <p style={s.subtitle}>{chauffeurs.length} chauffeur(s) enregistré(s)</p>
        </div>
        {canEdit && (
          <button style={s.addBtn} onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={16} /> Ajouter un chauffeur
          </button>
        )}
      </header>

      <div style={s.searchBar}>
        <Search size={16} color="var(--text-tertiary)" />
        <input placeholder="Rechercher par nom, téléphone..." value={search}
          onChange={(e) => setSearch(e.target.value)} style={s.searchInput} />
      </div>

      {loading ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : filtered.length === 0 ? (
          <div style={s.emptyState}><Users size={32} color="var(--text-tertiary)"/><p>Aucun chauffeur trouvé.</p></div>
        ) : (
          <div style={s.tableCard}>
            <table style={s.table}>
              <thead>
                <tr>
                  {['Nom','CIN','Permis','Téléphone','Statut','Missions', canEdit && 'Actions'].filter(Boolean).map((h) => (
                    <th key={h} style={s.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const st = STATUTS[c.statut] || STATUTS.disponible;
                  return (
                    <tr key={c.id} style={s.tr}>
                      <td style={s.td}><div style={{ fontWeight: 600 }}>{c.nom} {c.prenom || ''}</div></td>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontSize: 12 }}>{c.cin || '—'}</td>
                      <td style={s.td}>{c.numero_permis || '—'}</td>
                      <td style={s.td}>{c.telephone || '—'}</td>
                      <td style={s.td}>
                        <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, color: st.color, background: st.color + '1A' }}>
                          {st.label}
                        </span>
                      </td>
                      <td style={s.td}>{c.total_missions || 0}</td>
                      {canEdit && (
                        <td style={s.td}>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button style={s.iconBtn} onClick={() => { setEditing(c); setShowForm(true); }}><Pencil size={14}/></button>
                            {canDelete && <button style={{ ...s.iconBtn, color: 'var(--accent-alert)' }} onClick={() => handleDelete(c.id)}><Trash2 size={14}/></button>}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

      {showForm && (
        <ChauffeurFormModal chauffeur={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function ChauffeurFormModal({ chauffeur, onClose, onSaved }) {
  const [form, setForm] = useState({
    nom: chauffeur?.nom || '', prenom: chauffeur?.prenom || '',
    cin: chauffeur?.cin || '', numero_permis: chauffeur?.numero_permis || '',
    categorie_permis: chauffeur?.categorie_permis || '',
    permis_expiration: chauffeur?.permis_expiration?.slice(0,10) || '',
    telephone: chauffeur?.telephone || '', adresse: chauffeur?.adresse || '',
    date_naissance: chauffeur?.date_naissance?.slice(0,10) || '',
    date_recrutement: chauffeur?.date_recrutement?.slice(0,10) || '',
    salaire: chauffeur?.salaire || '', statut: chauffeur?.statut || 'disponible',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const update = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      if (chauffeur) await api.put(`/chauffeurs/${chauffeur.id}`, form);
      else await api.post('/chauffeurs', form);
      onSaved();
    } catch (err) { setError(err.response?.data?.message || 'Erreur'); }
    finally { setSaving(false); }
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>{chauffeur ? 'Modifier le chauffeur' : 'Nouveau chauffeur'}</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} style={s.formGrid}>
          <Field label="Nom *"><input required value={form.nom} onChange={(e) => update('nom', e.target.value)} style={s.input}/></Field>
          <Field label="Prénom"><input value={form.prenom} onChange={(e) => update('prenom', e.target.value)} style={s.input}/></Field>
          <Field label="CIN"><input value={form.cin} onChange={(e) => update('cin', e.target.value)} style={s.input}/></Field>
          <Field label="N° Permis"><input value={form.numero_permis} onChange={(e) => update('numero_permis', e.target.value)} style={s.input}/></Field>
          <Field label="Catégorie permis"><input value={form.categorie_permis} onChange={(e) => update('categorie_permis', e.target.value)} style={s.input}/></Field>
          <Field label="Expiration permis"><input type="date" value={form.permis_expiration} onChange={(e) => update('permis_expiration', e.target.value)} style={s.input}/></Field>
          <Field label="Téléphone"><input value={form.telephone} onChange={(e) => update('telephone', e.target.value)} style={s.input}/></Field>
          <Field label="Salaire (Ar)"><input type="number" value={form.salaire} onChange={(e) => update('salaire', e.target.value)} style={s.input}/></Field>
          <Field label="Date naissance"><input type="date" value={form.date_naissance} onChange={(e) => update('date_naissance', e.target.value)} style={s.input}/></Field>
          <Field label="Date recrutement"><input type="date" value={form.date_recrutement} onChange={(e) => update('date_recrutement', e.target.value)} style={s.input}/></Field>
          {chauffeur && (
            <Field label="Statut">
              <select value={form.statut} onChange={(e) => update('statut', e.target.value)} style={s.input}>
                {Object.entries(STATUTS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </Field>
          )}
          <Field label="Adresse" full><textarea value={form.adresse} onChange={(e) => update('adresse', e.target.value)} style={{ ...s.input, minHeight: 60, resize: 'vertical' }}/></Field>
          {error && <div style={{ gridColumn: '1/-1', color: 'var(--accent-alert)', fontSize: 13 }}>{error}</div>}
          <div style={s.formActions}>
            <button type="button" onClick={onClose} style={s.cancelBtn}>Annuler</button>
            <button type="submit" disabled={saving} style={s.saveBtn}>{saving ? 'Enregistrement...' : chauffeur ? 'Mettre à jour' : 'Créer'}</button>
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
  header:      { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  title:       { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 },
  subtitle:    { fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 },
  addBtn:      { display: 'flex', alignItems: 'center', gap: 8, padding: '10px 16px', background: 'var(--accent-route)', color: '#14181F', border: 'none', borderRadius: 'var(--radius-sm)', fontWeight: 600, fontSize: 13.5 },
  searchBar:   { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', marginBottom: 20, maxWidth: 420 },
  searchInput: { border: 'none', background: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 13.5, flex: 1 },
  emptyState:  { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '60px 0', color: 'var(--text-secondary)', fontSize: 13.5 },
  tableCard:   { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', overflow: 'auto' },
  table:       { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:          { textAlign: 'left', padding: '10px 14px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 11.5, borderBottom: '1px solid var(--border-soft)' },
  tr:          { borderBottom: '1px solid var(--border-soft)' },
  td:          { padding: '12px 14px', color: 'var(--text-primary)' },
  iconBtn:     { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, background: 'var(--bg-panel-alt)', border: 'none', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)' },
  overlay:     { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 },
  modal:       { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', width: 580, maxHeight: '90vh', overflowY: 'auto', padding: 24 },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle:  { fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn:    { background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex' },
  formGrid:    { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  input:       { width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none' },
  formActions: { gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn:   { padding: '10px 18px', background: 'none', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5 },
  saveBtn:     { padding: '10px 18px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontWeight: 600, fontSize: 13.5 },
};
