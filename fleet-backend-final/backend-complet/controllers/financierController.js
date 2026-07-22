const db = require('../config/database');

// ── DÉPENSES ───────────────────────────────────────────────
exports.getDepenses = async (req, res) => {
  try {
    const { camion_id, categorie, date_debut, date_fin } = req.query;
    let query = `
      SELECT d.*, c.immatriculation, ch.nom as chauffeur_nom
      FROM depenses d
      LEFT JOIN camions c ON d.camion_id = c.id
      LEFT JOIN chauffeurs ch ON d.chauffeur_id = ch.id
      WHERE 1=1
    `;
    const params = [];
    if (camion_id)  { query += ' AND d.camion_id = ?';      params.push(camion_id); }
    if (categorie)  { query += ' AND d.categorie = ?';      params.push(categorie); }
    if (date_debut) { query += ' AND d.date_depense >= ?';  params.push(date_debut); }
    if (date_fin)   { query += ' AND d.date_depense <= ?';  params.push(date_fin); }
    query += ' ORDER BY d.date_depense DESC';
    const [rows] = await db.execute(query, params);
    const total = rows.reduce((s, r) => s + parseFloat(r.montant), 0);
    res.json({ success: true, data: rows, total });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.createDepense = async (req, res) => {
  try {
    const { camion_id, chauffeur_id, categorie, montant, description, date_depense } = req.body;
    if (!categorie || !montant || !date_depense)
      return res.status(400).json({ success: false, message: 'Catégorie, montant et date sont requis' });
    const justificatif = req.file ? req.file.filename : null;
    const [result] = await db.execute(`
      INSERT INTO depenses (camion_id, chauffeur_id, categorie, montant, description, justificatif, date_depense, created_by)
      VALUES (?,?,?,?,?,?,?,?)
    `, [camion_id || null, chauffeur_id || null, categorie, montant,
        description || null, justificatif, date_depense, req.user.id]);
    res.status(201).json({ success: true, message: 'Dépense créée', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.deleteDepense = async (req, res) => {
  try {
    await db.execute('DELETE FROM depenses WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Dépense supprimée' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// ── CARBURANT ──────────────────────────────────────────────
exports.getCarburants = async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT ca.*, c.immatriculation, ch.nom as chauffeur_nom
      FROM carburants ca
      LEFT JOIN camions c ON ca.camion_id = c.id
      LEFT JOIN chauffeurs ch ON ca.chauffeur_id = ch.id
      ORDER BY ca.date_plein DESC
    `);
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.createCarburant = async (req, res) => {
  try {
    const { camion_id, chauffeur_id, station, litres, prix_litre, kilometrage_actuel, date_plein } = req.body;
    const montant = litres * prix_litre;
    const justificatif = req.file ? req.file.filename : null;
    await db.execute(`
      INSERT INTO carburants (camion_id, chauffeur_id, station, litres, prix_litre, montant, kilometrage_actuel, date_plein, justificatif)
      VALUES (?,?,?,?,?,?,?,?,?)
    `, [camion_id, chauffeur_id || null, station || null, litres, prix_litre,
        montant, kilometrage_actuel || null, date_plein, justificatif]);
    await db.execute(`
      INSERT INTO depenses (camion_id, chauffeur_id, categorie, montant, description, date_depense, created_by)
      VALUES (?,?,'carburant',?,?,?,?)
    `, [camion_id, chauffeur_id || null, montant, `Carburant ${litres}L${station ? ' @ ' + station : ''}`, date_plein, req.user.id]);
    res.status(201).json({ success: true, message: 'Carburant enregistré', montant });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// ── REVENUS ────────────────────────────────────────────────
exports.getRevenus = async (req, res) => {
  try {
    const { statut, date_debut, date_fin } = req.query;
    let query = `
      SELECT r.*, cl.nom as client_nom, cl.societe
      FROM revenus r
      LEFT JOIN clients cl ON r.client_id = cl.id
      WHERE 1=1
    `;
    const params = [];
    if (statut)    { query += ' AND r.statut = ?';       params.push(statut); }
    if (date_debut){ query += ' AND r.date_revenu >= ?'; params.push(date_debut); }
    if (date_fin)  { query += ' AND r.date_revenu <= ?'; params.push(date_fin); }
    query += ' ORDER BY r.date_revenu DESC';
    const [rows] = await db.execute(query, params);
    const totalFacture = rows.reduce((s, r) => s + parseFloat(r.montant_facture), 0);
    const totalPaye    = rows.reduce((s, r) => s + parseFloat(r.montant_paye),    0);
    res.json({ success: true, data: rows, totalFacture, totalPaye, totalImpaye: totalFacture - totalPaye });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.createRevenu = async (req, res) => {
  try {
    const { mission_id, client_id, montant_facture, montant_paye, date_revenu, description } = req.body;
    const paye   = parseFloat(montant_paye) || 0;
    const solde  = montant_facture - paye;
    const statut = paye >= montant_facture ? 'paye' : paye > 0 ? 'partiel' : 'en_attente';
    const [result] = await db.execute(`
      INSERT INTO revenus (mission_id, client_id, montant_facture, montant_paye, solde, date_revenu, description, statut)
      VALUES (?,?,?,?,?,?,?,?)
    `, [mission_id || null, client_id || null, montant_facture, paye, solde,
        date_revenu, description || null, statut]);
    res.status(201).json({ success: true, message: 'Revenu créé', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

// ── DASHBOARD ──────────────────────────────────────────────
exports.getDashboard = async (req, res) => {
  try {
    const [camions]    = await db.execute(`SELECT COUNT(*) as total, SUM(statut='actif') as actifs, SUM(statut='en_panne') as en_panne, SUM(statut='maintenance') as maintenance FROM camions`);
    const [chauffeurs] = await db.execute(`SELECT COUNT(*) as total, SUM(statut='en_mission') as en_mission, SUM(statut='disponible') as disponibles FROM chauffeurs`);
    const moisDebut    = new Date(); moisDebut.setDate(1);
    const moisDebutStr = moisDebut.toISOString().split('T')[0];
    const [revenus]    = await db.execute('SELECT COALESCE(SUM(montant_paye),0) as total FROM revenus WHERE date_revenu >= ?', [moisDebutStr]);
    const [depenses]   = await db.execute('SELECT COALESCE(SUM(montant),0) as total FROM depenses WHERE date_depense >= ?', [moisDebutStr]);
    const [missions]   = await db.execute('SELECT COUNT(*) as total, SUM(statut="en_cours") as en_cours FROM missions WHERE date_depart >= ?', [moisDebutStr]);
    const [alertes]    = await db.execute('SELECT COUNT(*) as total FROM alertes WHERE lu = 0');
    const [graphData]  = await db.execute(`
      SELECT DATE_FORMAT(date_depense,'%Y-%m') as mois, SUM(montant) as total_depenses
      FROM depenses WHERE date_depense >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
      GROUP BY mois ORDER BY mois
    `);
    res.json({
      success: true,
      data: {
        camions: camions[0], chauffeurs: chauffeurs[0],
        financier: { revenus: revenus[0].total, depenses: depenses[0].total, benefice: revenus[0].total - depenses[0].total },
        missions: missions[0], alertes: alertes[0].total, graphique: graphData,
      }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getRapportFinancier = async (req, res) => {
  try {
    const debut = req.query.date_debut || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
    const fin   = req.query.date_fin   || new Date().toISOString().split('T')[0];
    const [revenus]   = await db.execute('SELECT COALESCE(SUM(montant_facture),0) as facture, COALESCE(SUM(montant_paye),0) as paye FROM revenus WHERE date_revenu BETWEEN ? AND ?', [debut, fin]);
    const [depenses]  = await db.execute('SELECT categorie, COALESCE(SUM(montant),0) as total FROM depenses WHERE date_depense BETWEEN ? AND ? GROUP BY categorie', [debut, fin]);
    const [parCamion] = await db.execute(`
      SELECT c.immatriculation, COALESCE(SUM(d.montant),0) as depenses
      FROM camions c LEFT JOIN depenses d ON c.id=d.camion_id AND d.date_depense BETWEEN ? AND ?
      GROUP BY c.id, c.immatriculation
    `, [debut, fin]);
    const totalDepenses = depenses.reduce((s, r) => s + parseFloat(r.total), 0);
    res.json({ success: true, periode: { debut, fin }, data: { revenus: revenus[0], depenses_par_categorie: depenses, total_depenses: totalDepenses, benefice: revenus[0].paye - totalDepenses, depenses_par_camion: parCamion } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
