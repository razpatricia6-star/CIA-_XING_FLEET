const db = require('../config/database');

exports.getAll = async (req, res) => {
  try {
    const { camion_id, statut } = req.query;
    let q = `SELECT m.*, c.immatriculation, c.marque, c.modele FROM maintenances m LEFT JOIN camions c ON m.camion_id=c.id WHERE 1=1`;
    const p = [];
    if (camion_id) { q += ' AND m.camion_id=?'; p.push(camion_id); }
    if (statut)    { q += ' AND m.statut=?';    p.push(statut); }
    q += ' ORDER BY m.date_maintenance DESC';
    const [rows] = await db.execute(q, p);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.create = async (req, res) => {
  try {
    const { camion_id, type, description, cout, kilometrage, date_maintenance, prochaine_maintenance, prochain_km, prestataire } = req.body;
    const [result] = await db.execute(`
      INSERT INTO maintenances (camion_id,type,description,cout,kilometrage,date_maintenance,prochaine_maintenance,prochain_km,statut,prestataire)
      VALUES (?,?,?,?,?,?,?,?,'effectue',?)
    `, [camion_id, type, description || null, cout || null, kilometrage || null,
        date_maintenance, prochaine_maintenance || null, prochain_km || null, prestataire || null]);
    if (cout > 0) {
      await db.execute(`INSERT INTO depenses (camion_id,categorie,montant,description,date_depense) VALUES (?,'entretien',?,?,?)`,
        [camion_id, cout, `Maintenance: ${type}`, date_maintenance]);
    }
    res.status(201).json({ success: true, message: 'Maintenance enregistrée', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getAlertes = async (req, res) => {
  try {
    const [maintenances] = await db.execute(`
      SELECT m.*, c.immatriculation FROM maintenances m JOIN camions c ON m.camion_id=c.id
      WHERE m.prochaine_maintenance <= DATE_ADD(CURDATE(), INTERVAL 30 DAY) AND m.statut='effectue'
      ORDER BY m.prochaine_maintenance ASC
    `);
    const [expirations] = await db.execute(`
      SELECT id, immatriculation, assurance_expiration, visite_technique_expiration FROM camions
      WHERE assurance_expiration <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
        OR visite_technique_expiration <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
    `);
    res.json({ success: true, data: { maintenances, expirations } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
