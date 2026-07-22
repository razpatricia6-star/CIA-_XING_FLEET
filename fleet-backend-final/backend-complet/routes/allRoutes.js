// ═══════════════════════════════════════════════
// routes/categories.js
// ═══════════════════════════════════════════════
const express = require('express');
const { verifyToken, authorize } = require('../middleware/auth');

const catRouter  = express.Router();
const catCtrl    = require('../controllers/categorieController');
const compta     = authorize('administrateur', 'comptable');

catRouter.get   ('/',     verifyToken,         catCtrl.getAll);
catRouter.post  ('/',     verifyToken, compta, catCtrl.create);
catRouter.put   ('/:id',  verifyToken, compta, catCtrl.update);
catRouter.delete('/:id',  verifyToken, compta, catCtrl.delete);

// ═══════════════════════════════════════════════
// routes/maintenances.js
// ═══════════════════════════════════════════════
const maintRouter = express.Router();
const maintCtrl   = require('../controllers/maintenanceController');
const ag          = authorize('administrateur', 'gestionnaire');

maintRouter.get ('/',         verifyToken,     maintCtrl.getAll);
maintRouter.get ('/alertes',  verifyToken,     maintCtrl.getAlertes);
maintRouter.post('/',         verifyToken, ag, maintCtrl.create);

// ═══════════════════════════════════════════════
// routes/factures.js
// ═══════════════════════════════════════════════
const factRouter = express.Router();
const factCtrl   = require('../controllers/factureController');

factRouter.get ('/',            verifyToken,                            factCtrl.getAll);
factRouter.post('/',            verifyToken, authorize('administrateur','comptable'), factCtrl.create);
factRouter.put ('/:id/statut',  verifyToken, authorize('administrateur','comptable'), factCtrl.updateStatut);
factRouter.get ('/:id/pdf',     verifyToken,                            factCtrl.getPDF);
factRouter.delete('/:id', verifyToken, authorize('administrateur','comptable'), factCtrl.delete);

// ═══════════════════════════════════════════════
// routes/gps.js
// ═══════════════════════════════════════════════
const gpsRouter    = express.Router();
const gpsCtrl      = require('../controllers/gpsController');
const gpsRapCtrl   = require('../controllers/gpsRapportController');

gpsRouter.get ('/',                   verifyToken, gpsCtrl.getAllPositions);
gpsRouter.post('/position',           verifyToken, gpsCtrl.sendPosition);
gpsRouter.get ('/trajet/:id',         verifyToken, gpsCtrl.getTrajet);
gpsRouter.get ('/pointage/:id',       verifyToken, gpsCtrl.getPointageJournalier);
gpsRouter.get ('/alertes',            verifyToken, gpsCtrl.getAlertes);
gpsRouter.put ('/alertes/:id/lu',     verifyToken, gpsCtrl.markAlerteLu);
gpsRouter.get ('/rapport/snapshots',  verifyToken, gpsRapCtrl.getRapportSnapshots);
gpsRouter.get ('/rapport/resume',     verifyToken, gpsRapCtrl.getResumeJournalier);
gpsRouter.get ('/rapport/pdf',        verifyToken, gpsRapCtrl.exportPDF);

module.exports = { catRouter, maintRouter, factRouter, gpsRouter };
