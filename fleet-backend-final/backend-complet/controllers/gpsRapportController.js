const db     = require('../config/database');
const PDFDoc = require('pdfkit');

// Sauvegarde automatique snapshot (appelé par cron)
exports.saveSnapshot = async () => {
  try {
    const [positions] = await db.execute(`
      SELECT c.id as camion_id, c.immatriculation,
        gp.latitude, gp.longitude, gp.vitesse, gp.statut, gp.adresse
      FROM camions c
      LEFT JOIN gps_positions gp ON gp.id = (
        SELECT id FROM gps_positions WHERE camion_id = c.id ORDER BY created_at DESC LIMIT 1
      )
      WHERE c.statut != 'inactif'
    `);
    const now = new Date();
    for (const p of positions) {
      if (!p.latitude) continue;
      await db.execute(`
        INSERT INTO gps_snapshots (camion_id, immatriculation, latitude, longitude, vitesse, statut, adresse, snapshot_at)
        VALUES (?,?,?,?,?,?,?,?)
      `, [p.camion_id, p.immatriculation, p.latitude, p.longitude,
          p.vitesse || 0, p.statut || 'hors_ligne', p.adresse || null, now]);
    }
    console.log(`✅ Snapshot GPS — ${now.toLocaleTimeString('fr-FR')} (${positions.length} camions)`);
  } catch (err) { console.error('❌ Erreur snapshot GPS:', err.message); }
};

// Rapport snapshots par heure
exports.getRapportSnapshots = async (req, res) => {
  try {
    const { date, camion_id } = req.query;
    const dateFilter = date || new Date().toISOString().slice(0, 10);
    let query = `SELECT s.*, c.marque, c.modele FROM gps_snapshots s LEFT JOIN camions c ON s.camion_id=c.id WHERE DATE(s.snapshot_at)=?`;
    const params = [dateFilter];
    if (camion_id) { query += ' AND s.camion_id=?'; params.push(camion_id); }
    query += ' ORDER BY s.snapshot_at ASC, s.immatriculation ASC';
    const [rows] = await db.execute(query, params);

    const parHeure = {};
    rows.forEach((r) => {
      const h = new Date(r.snapshot_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (!parHeure[h]) parHeure[h] = [];
      parHeure[h].push(r);
    });

    res.json({
      success: true, date: dateFilter,
      data: {
        parHeure, lignes: rows, total: rows.length,
        enMouvement: rows.filter((r) => r.statut === 'en_route').length,
        arret:       rows.filter((r) => r.statut === 'arret').length,
        horsLigne:   rows.filter((r) => r.statut === 'hors_ligne').length,
      }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Résumé journalier par camion
exports.getResumeJournalier = async (req, res) => {
  try {
    const { date, camion_id } = req.query;
    const dateFilter = date || new Date().toISOString().slice(0, 10);
    let q = 'SELECT id, immatriculation, marque, modele FROM camions WHERE statut != "inactif"';
    const p = [];
    if (camion_id) { q += ' AND id=?'; p.push(camion_id); }
    const [camions] = await db.execute(q, p);
    const resumes = [];

    for (const camion of camions) {
      const [positions] = await db.execute(`
        SELECT latitude, longitude, vitesse, statut, created_at
        FROM gps_positions WHERE camion_id=? AND DATE(created_at)=? ORDER BY created_at ASC
      `, [camion.id, dateFilter]);

      if (!positions.length) { resumes.push({ ...camion, aucune_donnee: true }); continue; }

      let dist = 0, dureeRoute = 0, dureeArret = 0, nbArrets = 0;
      for (let i = 1; i < positions.length; i++) {
        const diff = (new Date(positions[i].created_at) - new Date(positions[i-1].created_at)) / 60000;
        dist += haversine(parseFloat(positions[i-1].latitude), parseFloat(positions[i-1].longitude),
                          parseFloat(positions[i].latitude),   parseFloat(positions[i].longitude));
        if (positions[i-1].statut === 'en_route') dureeRoute += diff; else dureeArret += diff;
        if (positions[i-1].statut === 'en_route' && positions[i].statut === 'arret') nbArrets++;
      }
      const vMax = Math.max(...positions.map((p) => parseFloat(p.vitesse) || 0));
      const enR  = positions.filter((p) => p.statut === 'en_route');
      const vMoy = enR.length ? enR.reduce((s, p) => s + parseFloat(p.vitesse || 0), 0) / enR.length : 0;

      resumes.push({
        ...camion, aucune_donnee: false,
        heure_depart: positions[0].created_at, heure_arrivee: positions[positions.length-1].created_at,
        distance: Math.round(dist * 10) / 10,
        duree_conduite: Math.round(dureeRoute), duree_arret: Math.round(dureeArret),
        nb_arrets: nbArrets, vitesse_max: Math.round(vMax), vitesse_moyenne: Math.round(vMoy),
      });
    }
    res.json({ success: true, date: dateFilter, data: resumes });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Export PDF rapport GPS
exports.exportPDF = async (req, res) => {
  try {
    const { date, camion_id } = req.query;
    const dateFilter = date || new Date().toISOString().slice(0, 10);
    const dateLabel  = new Date(dateFilter).toLocaleDateString('fr-FR');

    let snapQuery = `SELECT s.*, c.marque, c.modele FROM gps_snapshots s LEFT JOIN camions c ON s.camion_id=c.id WHERE DATE(s.snapshot_at)=?`;
    const snapParams = [dateFilter];
    if (camion_id) { snapQuery += ' AND s.camion_id=?'; snapParams.push(camion_id); }
    snapQuery += ' ORDER BY s.snapshot_at ASC, s.immatriculation ASC';
    const [snapshots] = await db.execute(snapQuery, snapParams);

    let q = 'SELECT id, immatriculation, marque, modele FROM camions WHERE statut != "inactif"';
    const qp = [];
    if (camion_id) { q += ' AND id=?'; qp.push(camion_id); }
    const [camions] = await db.execute(q, qp);

    const doc = new PDFDoc({ margin: 40, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="rapport-gps-${dateFilter}.pdf"`);
    doc.pipe(res);

    // En-tête
    doc.fontSize(16).font('Helvetica-Bold').text('GESTION DE FLOTTE', { align: 'center' });
    doc.fontSize(12).font('Helvetica').text('Rapport des positions GPS', { align: 'center' });
    doc.fontSize(11).text(dateLabel, { align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).lineWidth(2).stroke('#FF8A3D');
    doc.moveDown(0.5);

    const enMouvement = snapshots.filter((s) => s.statut === 'en_route').length;
    const camionsUniq = [...new Set(snapshots.map((s) => s.camion_id))].length;
    doc.fontSize(10).font('Helvetica-Bold').text(`Total véhicules : ${camionsUniq}`);
    doc.font('Helvetica').text(`En mouvement : ${enMouvement}   |   À l'arrêt : ${snapshots.length - enMouvement}`);
    doc.moveDown(0.5);

    // Snapshots par heure
    const parHeure = {};
    snapshots.forEach((s) => {
      const h = new Date(s.snapshot_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      if (!parHeure[h]) parHeure[h] = [];
      parHeure[h].push(s);
    });

    for (const [heure, items] of Object.entries(parHeure)) {
      if (doc.y > 700) doc.addPage();
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#FF8A3D').text(`⏱  ${heure}`);
      doc.fillColor('#000000');
      items.forEach((item) => {
        if (doc.y > 720) doc.addPage();
        const etat = item.statut === 'en_route' ? 'En mouvement' : 'À l\'arrêt';
        doc.fontSize(10).font('Helvetica-Bold').text(item.immatriculation, { continued: true });
        doc.font('Helvetica').text(`  ${item.marque || ''} ${item.modele || ''}`);
        doc.fontSize(9).fillColor('#444444')
           .text(`Position : ${item.adresse || 'N/A'}`)
           .text(`Lat: ${parseFloat(item.latitude).toFixed(5)}  Lng: ${parseFloat(item.longitude).toFixed(5)}`)
           .text(`Vitesse : ${item.vitesse || 0} km/h   État : ${etat}`);
        doc.fillColor('#000000');
        doc.moveTo(60, doc.y+3).lineTo(555, doc.y+3).lineWidth(0.3).stroke('#CCCCCC');
        doc.moveDown(0.3);
      });
      doc.moveDown(0.5);
    }

    // Résumés journaliers
    if (doc.y > 600) doc.addPage();
    doc.moveTo(40, doc.y).lineTo(555, doc.y).lineWidth(2).stroke('#FF8A3D');
    doc.moveDown(0.5);
    doc.fontSize(13).font('Helvetica-Bold').text('RÉSUMÉ JOURNALIER PAR VÉHICULE');
    doc.moveDown(0.5);

    for (const camion of camions) {
      if (doc.y > 680) doc.addPage();
      const [positions] = await db.execute(`
        SELECT vitesse, statut, created_at, latitude, longitude
        FROM gps_positions WHERE camion_id=? AND DATE(created_at)=? ORDER BY created_at ASC
      `, [camion.id, dateFilter]);

      doc.fontSize(11).font('Helvetica-Bold').fillColor('#FF8A3D').text(camion.immatriculation);
      doc.fillColor('#000000').font('Helvetica').fontSize(9);

      if (!positions.length) {
        doc.text('Aucune donnée GPS pour cette journée.');
      } else {
        const fmtT = (dt) => new Date(dt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        let dist = 0, dR = 0, dA = 0, nA = 0;
        for (let i = 1; i < positions.length; i++) {
          const diff = (new Date(positions[i].created_at) - new Date(positions[i-1].created_at)) / 60000;
          dist += haversine(parseFloat(positions[i-1].latitude), parseFloat(positions[i-1].longitude),
                            parseFloat(positions[i].latitude),   parseFloat(positions[i].longitude));
          if (positions[i-1].statut === 'en_route') dR += diff; else dA += diff;
          if (positions[i-1].statut === 'en_route' && positions[i].statut === 'arret') nA++;
        }
        const vMax = Math.max(...positions.map((p) => parseFloat(p.vitesse) || 0));
        const enR  = positions.filter((p) => p.statut === 'en_route');
        const vMoy = enR.length ? enR.reduce((s, p) => s + parseFloat(p.vitesse || 0), 0) / enR.length : 0;
        const fmtD = (m) => { const h = Math.floor(m/60), mn = Math.round(m%60); return h > 0 ? `${h}h ${mn}min` : `${mn}min`; };

        doc.text(`Départ      : ${fmtT(positions[0].created_at)}`);
        doc.text(`Arrivée     : ${fmtT(positions[positions.length-1].created_at)}`);
        doc.text(`Distance    : ${Math.round(dist*10)/10} km`);
        doc.text(`Tps route   : ${fmtD(Math.round(dR))}   Tps arrêt : ${fmtD(Math.round(dA))} (${nA} arrêt(s))`);
        doc.text(`Vit. max    : ${Math.round(vMax)} km/h   Vit. moy : ${Math.round(vMoy)} km/h`);
      }
      doc.moveTo(40, doc.y+4).lineTo(555, doc.y+4).lineWidth(0.5).stroke('#CCCCCC');
      doc.moveDown(0.6);
    }

    doc.fontSize(8).fillColor('#888888').text(`Généré le ${new Date().toLocaleString('fr-FR')} — Fleet Management`, 40, 800, { align: 'center' });
    doc.end();
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2-lat1)*Math.PI/180, dLon = (lon2-lon1)*Math.PI/180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
