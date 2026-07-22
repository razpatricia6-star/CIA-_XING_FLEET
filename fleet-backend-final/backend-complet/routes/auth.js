const router = require('express').Router();
const ctrl   = require('../controllers/authController');
const { verifyToken, authorize } = require('../middleware/auth');

router.post('/login',               ctrl.login);
router.get ('/me',                  verifyToken, ctrl.getProfile);
router.put ('/change-password',     verifyToken, ctrl.changePassword);
router.post('/register',            verifyToken, authorize('administrateur'), ctrl.register);
router.get ('/users',               verifyToken, authorize('administrateur'), ctrl.getUsers);
router.put ('/users/:id/toggle',    verifyToken, authorize('administrateur'), ctrl.toggleUser);

module.exports = router;
