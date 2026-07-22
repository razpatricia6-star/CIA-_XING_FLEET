const db = require('../config/database');

// Position en temps réel — tous les camions
exports.getAllPositions = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT c.id, c.immatriculation, c.marque, c.modele, c.statut,
        ch.nom as chauffeur_nom, ch.prenom as chauffeur_prenom,
        gp.latitude, gp.longitude, gp.vitesse, gp.direction,
        gp.statut as gps_statut, gp.adresse, gp.created_at as derniere_maj
      FROM camions c
      LEFT JOIN chauffeurs ch ON c.chauffeur_id = ch.id
      LEFT JOIN gps_positions gp ON gp.id = (
        SELECT id FROM gps_positions WHERE camion_id = c.id ORDER BY created_at DESC LIMIT 1
      )
      WHERE c.statut != 'inactif'
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Envoyer position (depuis appareil GPS)
exports.sendPosition = async (req, res) => {
  try {
    const { camion_id, latitude, longitude, vitesse, direction, altitude, adresse } = req.body;
    const safeVitesse = parseFloat(vitesse) || 0;
    const statut      = safeVitesse > 2 ? 'en_route' : 'arret';

    await db.execute(`
      INSERT INTO gps_positions (camion_id, latitude, longitude, vitesse, direction, altitude, adresse, statut)
      VALUES (?,?,?,?,?,?,?,?)
    `, [camion_id, latitude, longitude, safeVitesse, direction || 0, altitude || null, adresse || null, statut]);

    if (safeVitesse > 90) {
      await db.execute(`INSERT INTO alertes (camion_id, type, message, valeur) VALUES (?, 'exces_vitesse', ?, ?)`,
        [camion_id, `Excès de vitesse: ${safeVitesse} km/h`, safeVitesse]);
      if (req.app.get('io')) req.app.get('io').emit('alerte', { type: 'exces_vitesse', camion_id, vitesse: safeVitesse });
    }
    if (req.app.get('io')) req.app.get('io').emit('position_update', { camion_id, latitude, longitude, vitesse: safeVitesse });

    res.json({ success: true, message: 'Position enregistrée' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Trajet d'un camion par jour
exports.getTrajet = async (req, res) => {
  try {
    const dateFilter = req.query.date || new Date().toISOString().split('T')[0];
    const [rows] = await db.execute(`
      SELECT latitude, longitude, vitesse, direction, statut, adresse, created_at
      FROM gps_positions WHERE camion_id = ? AND DATE(created_at) = ?
      ORDER BY created_at ASC
    `, [req.params.id, dateFilter]);
    res.json({ success: true, data: rows, total: rows.length });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Pointage journalier d'un camion
exports.getPointageJournalier = async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().split('T')[0];
    const [positions] = await db.execute(`
      SELECT latitude, longitude, vitesse, statut, created_at
      FROM gps_positions WHERE camion_id = ? AND DATE(created_at) = ?
      ORDER BY created_at ASC
    `, [req.params.id, date]);

    if (!positions.length) return res.json({ success: true, data: null });

    const premiere = positions[0];
    const derniere = positions[positions.length - 1];
    const duree_totale = (new Date(derniere.created_at) - new Date(premiere.created_at)) / 60000;

    let duree_en_route = 0, nb_arrets = 0, distance = 0;
    for (let i = 1; i < positions.length; i++) {
      const diff = (new Date(positions[i].created_at) - new Date(positions[i-1].created_at)) / 60000;
      if (positions[i-1].statut === 'en_route') duree_en_route += diff;
      if (positions[i-1].statut === 'en_route' && positions[i].statut === 'arret') nb_arrets++;
      distance += haversine(parseFloat(positions[i-1].latitude), parseFloat(positions[i-1].longitude),
                            parseFloat(positions[i].latitude),   parseFloat(positions[i].longitude));
    }

    const vitesse_max = Math.max(...positions.map((p) => parseFloat(p.vitesse) || 0));
    const enRoute     = positions.filter((p) => p.statut === 'en_route');
    const vitesse_moy = enRoute.length ? enRoute.reduce((s, p) => s + parseFloat(p.vitesse || 0), 0) / enRoute.length : 0;

    res.json({
      success: true,
      data: {
        date, premiere_position: premiere.created_at, derniere_position: derniere.created_at,
        duree_totale: Math.round(duree_totale), duree_en_route: Math.round(duree_en_route),
        duree_arret: Math.round(duree_totale - duree_en_route), nb_arrets,
        distance_estimee: Math.round(distance * 10) / 10,
        vitesse_max: Math.round(vitesse_max), vitesse_moyenne: Math.round(vitesse_moy),
        nb_positions: positions.length, positions,
      }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// Alertes
exports.getAlertes = async (req, res) => {
  try {
    let query = `SELECT a.*, c.immatriculation FROM alertes a LEFT JOIN camions c ON a.camion_id=c.id`;
    if (req.query.lu === '0') query += ' WHERE a.lu = 0';
    query += ' ORDER BY a.created_at DESC LIMIT 100';
    const [rows] = await db.execute(query);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.markAlerteLu = async (req, res) => {
  try {
    await db.execute('UPDATE alertes SET lu = 1 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Alerte lue' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLat = (lat2-lat1)*Math.PI/180, dLon = (lon2-lon1)*Math.PI/180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
