const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/database');

exports.login = async (req, res) => {
  try {
    const { email, mot_de_passe } = req.body;
    if (!email || !mot_de_passe)
      return res.status(400).json({ success: false, message: 'Email et mot de passe requis' });

    const [rows] = await db.execute('SELECT * FROM users WHERE email = ? AND actif = 1', [email]);
    if (!rows.length)
      return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });

    const valid = await bcrypt.compare(mot_de_passe, rows[0].mot_de_passe);
    if (!valid)
      return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });

    await db.execute('UPDATE users SET derniere_connexion = NOW() WHERE id = ?', [rows[0].id]);
    const token = jwt.sign({ id: rows[0].id, role: rows[0].role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

    res.json({
      success: true, message: 'Connexion réussie', token,
      user: { id: rows[0].id, nom: rows[0].nom, prenom: rows[0].prenom, email: rows[0].email, role: rows[0].role }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getProfile = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT id, nom, prenom, email, telephone, role, derniere_connexion FROM users WHERE id = ?', [req.user.id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.register = async (req, res) => {
  try {
    const { nom, prenom, email, telephone, role, mot_de_passe } = req.body;
    const [existing] = await db.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length)
      return res.status(400).json({ success: false, message: 'Email déjà utilisé' });
    const hashed = await bcrypt.hash(mot_de_passe, 10);
    const [result] = await db.execute(
      'INSERT INTO users (nom, prenom, email, telephone, role, mot_de_passe) VALUES (?,?,?,?,?,?)',
      [nom, prenom || null, email, telephone || null, role, hashed]
    );
    res.status(201).json({ success: true, message: 'Utilisateur créé', id: result.insertId });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.getUsers = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT id, nom, prenom, email, telephone, role, actif, derniere_connexion, created_at FROM users ORDER BY created_at DESC');
    res.json({ success: true, data: rows });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.toggleUser = async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT actif FROM users WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    const newStatus = rows[0].actif ? 0 : 1;
    await db.execute('UPDATE users SET actif = ? WHERE id = ?', [newStatus, req.params.id]);
    res.json({ success: true, message: `Utilisateur ${newStatus ? 'activé' : 'désactivé'}` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

exports.changePassword = async (req, res) => {
  try {
    const { ancien, nouveau } = req.body;
    const [rows] = await db.execute('SELECT mot_de_passe FROM users WHERE id = ?', [req.user.id]);
    const valid = await bcrypt.compare(ancien, rows[0].mot_de_passe);
    if (!valid) return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect' });
    const hashed = await bcrypt.hash(nouveau, 10);
    await db.execute('UPDATE users SET mot_de_passe = ? WHERE id = ?', [hashed, req.user.id]);
    res.json({ success: true, message: 'Mot de passe changé' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};
