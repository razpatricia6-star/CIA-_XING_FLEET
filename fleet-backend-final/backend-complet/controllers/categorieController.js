const db = require('../config/database');

exports.getAll = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM categories_depenses ORDER BY nom');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.create = async (req, res) => {
  try {
    const { nom, couleur } = req.body;
    if (!nom?.trim()) return res.status(400).json({ success: false, message: 'Le nom est requis' });
    const slug = nom.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_');
    const [existing] = await db.execute('SELECT id FROM categories_depenses WHERE nom = ?', [slug]);
    if (existing.length) return res.status(400).json({ success: false, message: 'Cette catégorie existe déjà' });
    const [result] = await db.execute('INSERT INTO categories_depenses (nom, couleur) VALUES (?, ?)', [slug, couleur || '#8B95A3']);
    res.status(201).json({ success: true, message: 'Catégorie créée', id: result.insertId, nom: slug });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.update = async (req, res) => {
  try {
    await db.execute('UPDATE categories_depenses SET couleur = ? WHERE id = ?', [req.body.couleur, req.params.id]);
    res.json({ success: true, message: 'Catégorie mise à jour' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.delete = async (req, res) => {
  try {
    const [cat] = await db.execute('SELECT nom FROM categories_depenses WHERE id = ?', [req.params.id]);
    if (!cat.length) return res.status(404).json({ success: false, message: 'Catégorie non trouvée' });
    const [used] = await db.execute('SELECT COUNT(*) as total FROM depenses WHERE categorie = ?', [cat[0].nom]);
    if (used[0].total > 0)
      return res.status(400).json({ success: false, message: `Impossible: ${used[0].total} dépense(s) utilisent cette catégorie` });
    await db.execute('DELETE FROM categories_depenses WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Catégorie supprimée' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
