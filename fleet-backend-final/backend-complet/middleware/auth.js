const jwt = require('jsonwebtoken');
const db  = require('../config/database');

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'Token manquant' });

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await db.execute('SELECT id, nom, email, role, actif FROM users WHERE id = ?', [decoded.id]);
    if (!rows.length || !rows[0].actif)
      return res.status(401).json({ success: false, message: 'Utilisateur non trouvé ou inactif' });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ success: false, message: 'Token invalide' });
  }
};

const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({ success: false, message: 'Accès non autorisé' });
  next();
};

module.exports = { verifyToken, authorize };
