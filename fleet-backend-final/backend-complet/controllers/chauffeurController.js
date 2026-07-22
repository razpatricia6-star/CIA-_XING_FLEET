const db = require('../config/database');

exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT ch.*, c.immatriculation as camion_actuel, COUNT(DISTINCT m.id) as total_missions
      FROM chauffeurs ch
      LEFT JOIN camions c ON c.chauffeur_id = ch.id
      LEFT JOIN missions m ON m.chauffeur_id = ch.id
      GROUP BY ch.id ORDER BY ch.nom
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getOne = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM chauffeurs WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Chauffeur non trouvé' });
    const [missions]    = await db.execute('SELECT * FROM missions WHERE chauffeur_id = ? ORDER BY date_depart DESC LIMIT 20', [req.params.id]);
    const [infractions] = await db.execute('SELECT * FROM infractions WHERE chauffeur_id = ? ORDER BY date_infraction DESC', [req.params.id]);
    res.json({ success: true, data: { ...rows[0], missions, infractions } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.create = async (req, res) => {
  try {
    const { nom, prenom, cin, numero_permis, categorie_permis, permis_expiration,
      telephone, adresse, date_naissance, date_recrutement, salaire } = req.body;
    const photo = req.file ? req.file.filename : null;
    const [result] = await db.execute(`
      INSERT INTO chauffeurs (nom, prenom, cin, numero_permis, categorie_permis, permis_expiration,
        telephone, adresse, date_naissance, date_recrutement, salaire, photo)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    `, [nom, prenom || null, cin || null, numero_permis || null, categorie_permis || null,
        permis_expiration || null, telephone || null, adresse || null,
        date_naissance || null, date_recrutement || null, salaire || null, photo]);
    res.status(201).json({ success: true, message: 'Chauffeur créé', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.update = async (req, res) => {
  try {
    const { nom, prenom, cin, numero_permis, categorie_permis, permis_expiration,
      telephone, adresse, date_naissance, date_recrutement, salaire, statut } = req.body;
    await db.execute(`
      UPDATE chauffeurs SET nom=?,prenom=?,cin=?,numero_permis=?,categorie_permis=?,
        permis_expiration=?,telephone=?,adresse=?,date_naissance=?,date_recrutement=?,salaire=?,statut=?
      WHERE id=?
    `, [nom, prenom || null, cin || null, numero_permis || null, categorie_permis || null,
        permis_expiration || null, telephone || null, adresse || null,
        date_naissance || null, date_recrutement || null, salaire || null,
        statut || 'disponible', req.params.id]);
    res.json({ success: true, message: 'Chauffeur mis à jour' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.delete = async (req, res) => {
  try {
    await db.execute('DELETE FROM chauffeurs WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Chauffeur supprimé' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.addInfraction = async (req, res) => {
  try {
    const { camion_id, type, description, montant_amende, date_infraction, lieu } = req.body;
    await db.execute(`
      INSERT INTO infractions (chauffeur_id, camion_id, type, description, montant_amende, date_infraction, lieu)
      VALUES (?,?,?,?,?,?,?)
    `, [req.params.id, camion_id || null, type || null, description || null,
        montant_amende || null, date_infraction || null, lieu || null]);
    res.status(201).json({ success: true, message: 'Infraction enregistrée' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
