export default function SuiviGPS() {
  return (
    <div style={{ height: 'calc(100vh - 96px)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ marginBottom: 16 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, margin: 0 }}>
          Suivi GPS
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 4 }}>
          Suivi en temps réel des camions
        </p>
      </header>
      <iframe
        src="/suivi_voyages_camions.html"
        style={{
          flex: 1,
          width: '100%',
          border: '1px solid var(--border-soft)',
          borderRadius: '10px',
          background: '#fff',
        }}
        title="Suivi GPS"
      />
    </div>
  );
}