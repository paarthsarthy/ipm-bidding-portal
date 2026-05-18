const express = require('express');
const router = express.Router();
const authStudent = require('../middleware/authStudent');
const ctrl = require('../controllers/studentController');

// All routes require valid student JWT
router.use(authStudent);

router.get('/dashboard', ctrl.getDashboard);
router.get('/area-interest', ctrl.getAreaInterest);
router.post('/area-interest', ctrl.submitAreaInterest);
router.get('/prebid', ctrl.getPrebid);
router.post('/prebid', ctrl.submitPrebid);
router.get('/demand-dashboard', ctrl.getDemandDashboard);
router.get('/final-bid', ctrl.getFinalBid);
router.post('/final-bid', ctrl.submitFinalBid);
router.get('/allocation', ctrl.getAllocation);

module.exports = router;
