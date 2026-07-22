const router  = require('express').Router();
const ctrl    = require('../controllers/financierController');
const { verifyToken, authorize } = require('../middleware/auth');
const multer  = require('multer');
const fs      = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/justificatifs';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s/g, '_'))
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

const compta = authorize('administrateur', 'comptable');

router.get   ('/dashboard',        verifyToken,          ctrl.getDashboard);
router.get   ('/rapport',          verifyToken, compta,  ctrl.getRapportFinancier);
router.get   ('/depenses',         verifyToken,          ctrl.getDepenses);
router.post  ('/depenses',         verifyToken, compta,  upload.single('justificatif'), ctrl.createDepense);
router.delete('/depenses/:id',     verifyToken, compta,  ctrl.deleteDepense);
router.get   ('/carburants',       verifyToken,          ctrl.getCarburants);
router.post  ('/carburants',       verifyToken,          upload.single('justificatif'), ctrl.createCarburant);
router.get   ('/revenus',          verifyToken,          ctrl.getRevenus);
router.post  ('/revenus',          verifyToken, compta,  ctrl.createRevenu);

module.exports = router;
