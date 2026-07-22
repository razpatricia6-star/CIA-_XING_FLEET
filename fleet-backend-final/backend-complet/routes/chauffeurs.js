const router  = require('express').Router();
const ctrl    = require('../controllers/chauffeurController');
const { verifyToken, authorize } = require('../middleware/auth');
const multer  = require('multer');
const fs      = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/chauffeurs';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s/g, '_'))
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

const ag = authorize('administrateur', 'gestionnaire');

router.get   ('/',                  verifyToken,     ctrl.getAll);
router.get   ('/:id',               verifyToken,     ctrl.getOne);
router.post  ('/',                  verifyToken, ag, upload.single('photo'), ctrl.create);
router.put   ('/:id',               verifyToken, ag, ctrl.update);
router.delete('/:id',               verifyToken, authorize('administrateur'), ctrl.delete);
router.post  ('/:id/infractions',   verifyToken, ag, ctrl.addInfraction);

module.exports = router;
