import { useEffect, useState, useCallback } from 'react';
import { MapPin, Clock, Navigation, TrendingUp, RefreshCw, Calendar, Truck, FileText, Filter } from 'lucide-react';
import api from '../services/api';

const today     = () => new Date().toISOString().slice(0, 10);
const yesterday = () => { const d = new Date(); d.setDate(d.getDate()-1); return d.toISOString().slice(0,10); };
const firstWeek = () => { const d = new Date(); d.setDate(d.getDate()-d.getDay()+1); return d.toISOString().slice(0,10); };
const firstMonth= () => { const d = new Date(); d.setDate(1); return d.toISOString().slice(0,10); };

const STATUT_COLORS = { en_route: '#3DDC97', arret: '#FF8A3D', hors_ligne: '#5C6573' };
const STATUT_LABELS = { en_route: 'En mouvement', arret: 'À l\'arrêt', hors_ligne: 'Hors ligne' };

const fmtTime = (dt) => dt ? new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDur  = (m) => { if (!m) return '—'; const h = Math.floor(m/60), mn = Math.round(m%60); return h>0 ? `${h}h ${mn}min` : `${mn}min`; };
const fmtDate = (s) => s ? new Date(s).toLocaleDateString('fr-FR') : '';

export default function GPS() {
  const [tab, setTab]             = useState('snapshots');
  const [camions, setCamions]     = useState([]);
  const [camionId, setCamionId]   = useState('');
  const [date, setDate]           = useState(today());
  const [periode, setPeriode]     = useState("Aujourd'hui");
  const [snapData, setSnapData]   = useState(null);
  const [resumeData, setResumeData] = useState([]);
  const [positions, setPositions] = useState([]);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [loadingSnap, setLoadingSnap] = useState(false);
  const [loadingResume, setLoadingResume] = useState(false);

  const loadPositions = useCallback(async () => {
    try { const r = await api.get('/gps'); setPositions(r.data.data || []); setLastRefresh(new Date()); } catch {}
  }, []);

  useEffect(() => {
    api.get('/camions').then((r) => setCamions(r.data.data || [])).catch(() => {});
    loadPositions();
    const iv = setInterval(loadPositions, 60 * 60 * 1000);
    return () => clearInterval(iv);
  }, [loadPositions]);

  const loadSnap = useCallback(async () => {
    setLoadingSnap(true);
    try { const r = await api.get('/gps/rapport/snapshots', { params: { date, ...(camionId && { camion_id: camionId }) } }); setSnapData(r.data.data); }
    catch { setSnapData(null); } finally { setLoadingSnap(false); }
  }, [date, camionId]);

  const loadResume = useCallback(async () => {
    setLoadingResume(true);
    try { const r = await api.get('/gps/rapport/resume', { params: { date, ...(camionId && { camion_id: camionId }) } }); setResumeData(r.data.data || []); }
    catch { setResumeData([]); } finally { setLoadingResume(false); }
  }, [date, camionId]);

  useEffect(() => { if (tab === 'snapshots') loadSnap(); if (tab === 'resume') loadResume(); }, [tab, date, camionId]);

  const setQuick = (label, val) => { setPeriode(label); setDate(val); };

  const handlePDF = () => {
    const params = new URLSearchParams({ date });
    if (camionId) params.append('camion_id', camionId);
    const token = localStorage.getItem('fleet_token');
    fetch(`/api/gps/rapport/pdf?${params}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob()).then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a'); a.href = url; a.download = `rapport-gps-${date}.pdf`; a.click();
        URL.revokeObjectURL(url);
      });
  };

  const enMouv = positions.filter((p) => p.gps_statut === 'en_route').length;
  const arret  = positions.filter((p) => p.gps_statut === 'arret').length;

  return (
    <div>
      <header style={s.header}>
        <div>
          <h1 style={s.title}>GPS & Rapports</h1>
          <p style={s.subtitle}>Snapshots automatiques toutes les 3h · Résumé journalier</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-tertiary)' }}>
            <Clock size={13}/> {lastRefresh.toLocaleTimeString('fr-FR')}
          </span>
          <button style={s.secBtn} onClick={loadPositions}><RefreshCw size={14}/> Actualiser</button>
          <button style={s.addBtn} onClick={handlePDF}><FileText size={14}/> PDF</button>
        </div>
      </header>

      {/* Stats temps réel */}
      <div style={s.statsRow}>
        <StatBox icon={<Truck size={16}/>}      label="Total camions"  value={positions.length}              color="var(--accent-info)" />
        <StatBox icon={<Navigation size={16}/>} label="En mouvement"   value={enMouv}                        color="var(--accent-gps)" />
        <StatBox icon={<MapPin size={16}/>}     label="À l'arrêt"      value={arret}                         color="var(--accent-route)" />
        <StatBox icon={<Clock size={16}/>}      label="Hors ligne"     value={positions.length-enMouv-arret} color="var(--text-tertiary)" />
      </div>

      {/* Filtres */}
      <div style={s.filterCard}>
        <div style={s.filterRow}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={s.filterLabel}><Filter size={12}/> Période rapide</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[["Aujourd'hui", today()],['Hier', yesterday()],['Cette semaine', firstWeek()],['Ce mois', firstMonth()]].map(([label, val]) => (
                <button key={label} onClick={() => setQuick(label, val)}
                  style={{ ...s.qBtn, ...(periode===label ? s.qBtnActive : {}) }}>{label}</button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={s.filterLabel}>Date précise</label>
            <input type="date" value={date} max={today()} onChange={(e) => { setDate(e.target.value); setPeriode('Personnalisé'); }} style={s.select}/>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label style={s.filterLabel}>Camion</label>
            <select value={camionId} onChange={(e) => setCamionId(e.target.value)} style={s.select}>
              <option value="">Tous les camions</option>
              {camions.map((c) => <option key={c.id} value={c.id}>{c.immatriculation} — {c.marque}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={s.tabs}>
        {[['snapshots','📸 Snapshots (3h)'],['resume','📋 Résumé journalier'],['realtime','🟢 Temps réel']].map(([k,l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ ...s.tab, ...(tab===k ? s.tabActive : {}) }}>{l}</button>
        ))}
      </div>

      {/* SNAPSHOTS */}
      {tab === 'snapshots' && (
        loadingSnap ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : !snapData || Object.keys(snapData.parHeure||{}).length === 0 ? (
          <Empty icon={<MapPin size={28}/>} text={`Aucun snapshot pour le ${fmtDate(date)}.\nLes snapshots sont sauvegardés automatiquement à 00h, 03h, 06h, 09h, 12h, 15h, 18h, 21h.`}/>
        ) : Object.entries(snapData.parHeure).map(([heure, items]) => (
          <div key={heure} style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-route)', marginBottom: 8, fontFamily: 'var(--font-display)' }}>⏱ {heure}</div>
            <div style={s.tableCard}>
              <table style={s.table}>
                <thead><tr>{['Camion','Position','Latitude','Longitude','Vitesse','État'].map((h) => <th key={h} style={s.th}>{h}</th>)}</tr></thead>
                <tbody>
                  {items.map((item, i) => (
                    <tr key={i} style={s.tr}>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{item.immatriculation}</td>
                      <td style={s.td}>{item.adresse || '—'}</td>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontSize: 11 }}>{parseFloat(item.latitude).toFixed(5)}</td>
                      <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontSize: 11 }}>{parseFloat(item.longitude).toFixed(5)}</td>
                      <td style={s.td}>{item.vitesse || 0} km/h</td>
                      <td style={s.td}><StatutBadge statut={item.statut}/></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}

      {/* RÉSUMÉ */}
      {tab === 'resume' && (
        loadingResume ? <p style={{ color: 'var(--text-secondary)' }}>Chargement...</p>
        : resumeData.length === 0 ? <Empty icon={<Calendar size={28}/>} text="Aucune donnée pour cette période."/>
        : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
            {resumeData.map((r) => (
              <div key={r.id} style={s.resumeCard}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--border-soft)' }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 700 }}>{r.immatriculation}</span>
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{r.marque} {r.modele}</span>
                </div>
                {r.aucune_donnee ? <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>Aucune donnée GPS.</p> : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {[
                      ['Départ',       fmtTime(r.heure_depart)],
                      ['Arrivée',      fmtTime(r.heure_arrivee)],
                      ['Distance',     `${r.distance} km`, true],
                      ['Tps route',    fmtDur(r.duree_conduite)],
                      ['Tps arrêt',    fmtDur(r.duree_arret)],
                      ['Arrêts',       `${r.nb_arrets} arrêt(s)`],
                      ['Vit. max',     `${r.vitesse_max} km/h`, false, r.vitesse_max > 90],
                      ['Vit. moy',     `${r.vitesse_moyenne} km/h`],
                    ].map(([label, value, highlight, alert]) => (
                      <div key={label} style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{label}</span>
                        <span style={{ fontSize: 13, fontFamily: 'var(--font-mono)', fontWeight: highlight||alert ? 700 : 500, color: alert ? 'var(--accent-alert)' : highlight ? 'var(--accent-gps)' : 'var(--text-primary)' }}>{value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      )}

      {/* TEMPS RÉEL */}
      {tab === 'realtime' && (
        positions.length === 0 ? <Empty icon={<Truck size={28}/>} text="Aucune position disponible.\nVérifiez que les appareils GPS envoient des données."/>
        : (
          <div style={s.tableCard}>
            <table style={s.table}>
              <thead><tr>{['Camion','Chauffeur','Position','Vitesse','État','Dernière MAJ'].map((h) => <th key={h} style={s.th}>{h}</th>)}</tr></thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id} style={s.tr}>
                    <td style={{ ...s.td, fontFamily: 'var(--font-mono)', fontWeight: 600 }}>{p.immatriculation}</td>
                    <td style={s.td}>{p.chauffeur_nom ? `${p.chauffeur_nom} ${p.chauffeur_prenom||''}` : '—'}</td>
                    <td style={s.td}>{p.adresse || (p.latitude ? `${parseFloat(p.latitude).toFixed(4)}, ${parseFloat(p.longitude).toFixed(4)}` : '—')}</td>
                    <td style={s.td}>{p.vitesse || 0} km/h</td>
                    <td style={s.td}><StatutBadge statut={p.gps_statut}/></td>
                    <td style={{ ...s.td, fontSize: 11.5, color: 'var(--text-tertiary)' }}>{p.derniere_maj ? new Date(p.derniere_maj).toLocaleString('fr-FR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}

function StatutBadge({ statut }) {
  const color = STATUT_COLORS[statut] || '#8B95A3';
  return (
    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, color, background: color + '1A' }}>
      {STATUT_LABELS[statut] || 'Hors ligne'}
    </span>
  );
}

function StatBox({ icon, label, value, color }) {
  return (
    <div style={s.statBox}>
      <div style={{ width: 34, height: 34, borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color, background: color+'1A' }}>{icon}</div>
      <div><div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{label}</div><div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>{value}</div></div>
    </div>
  );
}

function Empty({ icon, text }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '50px 0', color: 'var(--text-secondary)', fontSize: 13.5, textAlign: 'center' }}>
      {icon}{text.split('\n').map((t,i) => <p key={i} style={{ margin: '4px 0' }}>{t}</p>)}
    </div>
  );
}

const s = {
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title:      { fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 },
  subtitle:   { fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 },
  addBtn:     { display: 'flex', alignItems: 'center', gap: 7, padding: '9px 14px', background: 'var(--accent-route)', border: 'none', borderRadius: 'var(--radius-sm)', color: '#14181F', fontSize: 13, fontWeight: 600 },
  secBtn:     { display: 'flex', alignItems: 'center', gap: 7, padding: '9px 14px', background: 'var(--bg-panel-alt)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontSize: 13 },
  statsRow:   { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 },
  statBox:    { display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: '12px 14px' },
  filterCard: { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 20 },
  filterRow:  { display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end' },
  filterLabel:{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-secondary)', fontWeight: 500 },
  qBtn:       { padding: '6px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-secondary)', fontSize: 12.5 },
  qBtnActive: { background: 'var(--accent-route-dim)', color: 'var(--accent-route)', border: '1px solid var(--accent-route)' },
  select:     { padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-soft)', background: 'var(--bg-panel-alt)', color: 'var(--text-primary)', fontSize: 13 },
  tabs:       { display: 'flex', gap: 4, marginBottom: 20, background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-sm)', padding: 4, width: 'fit-content' },
  tab:        { display: 'flex', alignItems: 'center', gap: 7, padding: '8px 16px', borderRadius: 6, border: 'none', background: 'none', color: 'var(--text-secondary)', fontSize: 13, fontWeight: 500 },
  tabActive:  { background: 'var(--accent-route-dim)', color: 'var(--accent-route)' },
  tableCard:  { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', overflowX: 'auto' },
  table:      { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th:         { textAlign: 'left', padding: '10px 12px', color: 'var(--text-secondary)', fontWeight: 500, fontSize: 11.5, borderBottom: '1px solid var(--border-soft)' },
  tr:         { borderBottom: '1px solid var(--border-soft)' },
  td:         { padding: '10px 12px', color: 'var(--text-primary)' },
  resumeCard: { background: 'var(--bg-panel)', border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-md)', padding: 16 },
};
