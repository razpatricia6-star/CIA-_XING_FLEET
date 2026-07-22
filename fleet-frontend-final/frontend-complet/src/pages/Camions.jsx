import { useEffect, useState } from 'react';
import { Plus, Search, Truck, X, Pencil, Trash2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

const STATUTS = {
  actif:       { label: 'Actif',       color: 'var(--accent-gps)' },
  en_panne:    { label: 'En panne',    color: 'var(--accent-alert)' },
  maintenance: { label: 'Maintenance', color: 'var(--accent-route)' },
  inactif:     { label: 'Inactif',     color: 'var(--text-tertiary)' },
};

export default function Camions() {
  const [camions, setCamions]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing]   = useState(null);
  const { user } = useAuth();
  const canEdit   = ['administrateur','gestionnaire'].includes(user?.role);
  const canDelete = user?.role === 'administrateur';

  const load = () => {
    setLoading(true);
    api.get('/camions').then((r) => setCamions(r.data.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = camions.filter((c) =>
    `${c.immatriculation} ${c.marque} ${c.modele}`.toLowerCase().includes(search.toLowerCase())
  );

  const handleDelete = async (id) => {
    if (!window.confirm('Hamafa io camion io marina ve?')) return;
    await api.delete(`/camions/${id}`);
    load();
  };

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>Camions</h1>
          <p style={s.subtitle}>{camions.length} camion(s) enregistré(s)</p>
        </div>
        {canEdit && (
          <button style={s.addBtn} onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={16} /> Ajouter un camion
          </button>
        )}
      </header>

      <div style={s.searchBar}>
        <Search size={16} color="var(--text-tertiary)" />
        <input placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} style={s.searchInput} />
      </div>

      {loading ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : filtered.length === 0 ? (
          <div style={s.emptyState}><Truck size={32} color="var(--text-tertiary)" /><p>Aucun camion trouvé.</p></div>
        ) : (
          <div style={s.grid}>
            {filtered.map((c) => (
              <CamionCard key={c.id} camion={c} canEdit={canEdit} canDelete={canDelete}
                onEdit={() => { setEditing(c); setShowForm(true); }}
                onDelete={() => handleDelete(c.id)} />
            ))}
          </div>
        )}

      {showForm && (
        <CamionFormModal camion={editing}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function CamionCard({ camion, canEdit, canDelete, onEdit, onDelete }) {
  const statut   = STATUTS[camion.statut] || STATUTS.actif;
  const photoUrl = camion.photo_avant ? `/uploads/camions/${camion.photo_avant}` : null;
  return (
    <div style={s.card}>
      <div style={s.cardImg}>
        {photoUrl ? <img src={photoUrl} alt={camion.immatriculation} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Truck size={28} color="var(--text-tertiary)" /></div>}
        <span style={{ ...s.badge, color: statut.color, background: statut.color + '1A' }}>{statut.label}</span>
      </div>
      <div style={s.cardBody}>
        <div style={s.plate}>{camion.immatriculation}</div>
        <div style={s.model}>{camion.marque} {camion.modele} {camion.annee ? `· ${camion.annee}` : ''}</div>
        {camion.chauffeur_nom && <div style={s.meta}>👤 {camion.chauffeur_nom} {camion.chauffeur_prenom || ''}</div>}
        <div style={s.meta}>{Number(camion.kilometrage || 0).toLocaleString('fr-FR')} km</div>
        {(canEdit || canDelete) && (
          <div style={s.actions}>
            {canEdit   && <button style={s.iconBtn} onClick={onEdit}><Pencil size={15} /></button>}
            {canDelete && <button style={{ ...s.iconBtn, color: 'var(--accent-alert)' }} onClick={onDelete}><Trash2 size={15} /></button>}
          </div>
        )}
      </div>
    </div>
  );
}

function CamionFormModal({ camion, onClose, onSaved }) {
  const [form, setForm] = useState({
    immatriculation: camion?.immatriculation || '', marque: camion?.marque || '',
    modele: camion?.modele || '', annee: camion?.annee || '', couleur: camion?.couleur || '',
    charge_maximale: camion?.charge_maximale || '', statut: camion?.statut || 'actif',
    kilometrage: camion?.kilometrage || 0,
    assurance_expiration: camion?.assurance_expiration?.slice(0,10) || '',
    visite_technique_expiration: camion?.visite_technique_expiration?.slice(0,10) || '',
  });
  const [photoAvant, setPhotoAvant] = useState(null);
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState('');
  const update = (f, v) => setForm((p) => ({ ...p, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('');
    try {
      if (camion) {
        await api.put(`/camions/${camion.id}`, form);
      } else {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        if (photoAvant) fd.append('photo_avant', photoAvant);
        await api.post('/camions', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      }
      onSaved();
    } catch (err) { setError(err.response?.data?.message || 'Erreur'); }
    finally { setSaving(false); }
  };

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.modal} onClick={(e) => e.stopPropagation()}>
        <div style={s.modalHeader}>
          <h2 style={s.modalTitle}>{camion ? 'Modifier le camion' : 'Nouveau camion'}</h2>
          <button onClick={onClose} style={s.closeBtn}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} style={s.formGrid}>
          {[['immatriculation','Immatriculation *',true],['marque','Marque *',true],['modele','Modèle *',true],
            ['annee','Année',false],['couleur','Couleur',false],['charge_maximale','Charge max (t)',false]].map(([field,label,req]) => (
            <Field key={field} label={label}>
              <input required={req} value={form[field]} onChange={(e) => update(field, e.target.value)} style={s.input} />
            </Field>
          ))}
          {camion && (
            <>
              <Field label="Statut">
                <select value={form.statut} onChange={(e) => update('statut', e.target.value)} style={s.input}>
                  {Object.entries(STATUTS).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </Field>
              <Field label="Kilométrage">
                <input type="number" value={form.kilometrage} onChange={(e) => update('kilometrage', e.target.value)} style={s.input} />
              </Field>
            </>
          )}
          <Field label="Expiration assurance">
            <input type="date" value={form.assurance_expiration} onChange={(e) => update('assurance_expiration', e.target.value)} style={s.input} />
          </Field>
          <Field label="Expiration visite technique">
            <input type="date" value={form.visite_technique_expiration} onChange={(e) => update('visite_technique_expiration', e.target.value)} style={s.input} />
          </Field>
          {!camion && (
            <Field label="Photo (avant)" full>
              <input type="file" accept="image/*" onChange={(e) => setPhotoAvant(e.target.files[0])} style={s.input} />
            </Field>
          )}
          {error && <div style={s.errorMsg}>{error}</div>}
          <div style={s.formActions}>
            <button type="button" onClick={onClose} style={s.cancelBtn}>Annuler</button>
            <button type="submit" disabled={saving} style={s.saveBtn}>{saving ? 'Enregistrement...' : camion ? 'Mettre à jour' : 'Créer'}</button>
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
  grid:        { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 },
  card:        { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', overflow: 'hidden' },
  cardImg:     { position: 'relative', height: 140, background: 'var(--bg-panel-alt)' },
  badge:       { position: 'absolute', top: 10, right: 10, fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 20 },
  cardBody:    { padding: 16 },
  plate:       { fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 600 },
  model:       { fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 },
  meta:        { fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 6 },
  actions:     { display: 'flex', gap: 6, marginTop: 14, borderTop: '1px solid var(--border-soft)', paddingTop: 12 },
  iconBtn:     { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, background: 'var(--bg-panel-alt)', border: 'none', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)' },
  overlay:     { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50, padding: 20 },
  modal:       { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', width: 560, maxHeight: '90vh', overflowY: 'auto', padding: 24 },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle:  { fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, margin: 0 },
  closeBtn:    { background: 'none', border: 'none', color: 'var(--text-secondary)', display: 'flex' },
  formGrid:    { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  input:       { width: '100%', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13.5, outline: 'none' },
  errorMsg:    { gridColumn: '1 / -1', color: 'var(--accent-alert)', fontSize: 13, background: 'rgba(255,92,92,0.1)', padding: '10px 12px', borderRadius: 'var(--radius-sm)' },
  formActions: { gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn:   { padding: '10px 18px', background: 'none', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)', fontSize: 13.5 },
  saveBtn:     { padding: '10px 18px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontWeight: 600, fontSize: 13.5 },
};
