const db = require('../config/database');

exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT c.*, ch.nom as chauffeur_nom, ch.prenom as chauffeur_prenom,
        gp.latitude, gp.longitude, gp.vitesse, gp.statut as gps_statut, gp.created_at as derniere_position
      FROM camions c
      LEFT JOIN chauffeurs ch ON c.chauffeur_id = ch.id
      LEFT JOIN gps_positions gp ON gp.id = (
        SELECT id FROM gps_positions WHERE camion_id = c.id ORDER BY created_at DESC LIMIT 1
      )
      ORDER BY c.created_at DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getOne = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT c.*, ch.nom as chauffeur_nom, ch.prenom as chauffeur_prenom
      FROM camions c LEFT JOIN chauffeurs ch ON c.chauffeur_id = ch.id
      WHERE c.id = ?
    `, [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Camion non trouvé' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.create = async (req, res) => {
  try {
    const { immatriculation, marque, modele, annee, couleur, charge_maximale, assurance_expiration, visite_technique_expiration } = req.body;
    const photos = req.files || {};
    const photo_avant   = photos.photo_avant   ? photos.photo_avant[0].filename   : null;
    const photo_arriere = photos.photo_arriere ? photos.photo_arriere[0].filename : null;
    const photo_lateral = photos.photo_lateral ? photos.photo_lateral[0].filename : null;

    const [result] = await db.execute(`
      INSERT INTO camions (immatriculation, marque, modele, annee, couleur, charge_maximale,
        assurance_expiration, visite_technique_expiration, photo_avant, photo_arriere, photo_lateral)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)
    `, [immatriculation, marque, modele, annee || null, couleur || null, charge_maximale || null,
        assurance_expiration || null, visite_technique_expiration || null,
        photo_avant, photo_arriere, photo_lateral]);

    res.status(201).json({ success: true, message: 'Camion créé', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.update = async (req, res) => {
  try {
    const { immatriculation, marque, modele, annee, couleur, charge_maximale,
      statut, assurance_expiration, visite_technique_expiration, chauffeur_id, kilometrage } = req.body;

    await db.execute(`
      UPDATE camions SET immatriculation=?, marque=?, modele=?, annee=?, couleur=?,
        charge_maximale=?, statut=?, assurance_expiration=?, visite_technique_expiration=?,
        chauffeur_id=?, kilometrage=?
      WHERE id=?
    `, [immatriculation, marque, modele, annee || null, couleur || null,
        charge_maximale || null, statut || 'actif',
        assurance_expiration || null, visite_technique_expiration || null,
        chauffeur_id || null, kilometrage || 0, req.params.id]);

    res.json({ success: true, message: 'Camion mis à jour' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.delete = async (req, res) => {
  try {
    await db.execute('DELETE FROM camions WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Camion supprimé' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getGpsHistory = async (req, res) => {
  try {
    const { date_debut, date_fin } = req.query;
    let query = 'SELECT * FROM gps_positions WHERE camion_id = ?';
    const params = [req.params.id];
    if (date_debut) { query += ' AND created_at >= ?'; params.push(date_debut); }
    if (date_fin)   { query += ' AND created_at <= ?'; params.push(date_fin); }
    query += ' ORDER BY created_at ASC';
    const [rows] = await db.execute(query, params);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getStats = async (req, res) => {
  try {
    const id = req.params.id;
    const [missions]     = await db.execute('SELECT COUNT(*) as total, SUM(distance_km) as km_total FROM missions WHERE camion_id = ?', [id]);
    const [depenses]     = await db.execute('SELECT COALESCE(SUM(montant),0) as total_depenses FROM depenses WHERE camion_id = ?', [id]);
    const [carburant]    = await db.execute('SELECT COALESCE(SUM(litres),0) as total_litres, COALESCE(SUM(montant),0) as total_cout FROM carburants WHERE camion_id = ?', [id]);
    const [maintenances] = await db.execute('SELECT COUNT(*) as total_maintenances FROM maintenances WHERE camion_id = ? AND statut = "effectue"', [id]);
    res.json({ success: true, data: { missions: missions[0], depenses: depenses[0], carburant: carburant[0], maintenances: maintenances[0] } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
