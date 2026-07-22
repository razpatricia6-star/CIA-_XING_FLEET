const router  = require('express').Router();
const ctrl    = require('../controllers/camionController');
const { verifyToken, authorize } = require('../middleware/auth');
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads/camions';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s/g, '_'))
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ok = /jpeg|jpg|png|webp/.test(path.extname(file.originalname).toLowerCase());
    cb(ok ? null : new Error('Image uniquement'), ok);
  },
  limits: { fileSize: 5 * 1024 * 1024 }
});

const photos = upload.fields([
  { name: 'photo_avant',   maxCount: 1 },
  { name: 'photo_arriere', maxCount: 1 },
  { name: 'photo_lateral', maxCount: 1 },
]);

const ag = authorize('administrateur', 'gestionnaire');

router.get   ('/',           verifyToken,     ctrl.getAll);
router.get   ('/:id',        verifyToken,     ctrl.getOne);
router.get   ('/:id/gps',    verifyToken,     ctrl.getGpsHistory);
router.get   ('/:id/stats',  verifyToken,     ctrl.getStats);
router.post  ('/',           verifyToken, ag, photos, ctrl.create);
router.put   ('/:id',        verifyToken, ag, ctrl.update);
router.delete('/:id',        verifyToken, authorize('administrateur'), ctrl.delete);

module.exports = router;
