const express = require('express');
const router = express.Router();
const authAdmin = require('../middleware/authAdmin');
const ctrl = require('../controllers/adminController');

// ALL admin routes use authAdmin middleware — student tokens are REJECTED here
router.use(authAdmin);

router.get('/dashboard', ctrl.getDashboard);

router.get('/phases', ctrl.getPhases);
router.patch('/phases/:id/open', ctrl.openPhase);
router.patch('/phases/:id/close', ctrl.closePhase);

router.get('/students', ctrl.getStudents);
router.post('/students/import', ctrl.importStudents);
router.get('/students/:id', ctrl.getStudent);
router.patch('/students/:id/penalty', ctrl.applyPenalty);
router.patch('/students/:id/reset-submission', ctrl.resetSubmission);

router.get('/areas', ctrl.getAreas);
router.get('/courses', ctrl.getCourses);
router.post('/courses', ctrl.createCourse);
router.patch('/courses/:id', ctrl.updateCourse);
router.delete('/courses/:id', ctrl.deleteCourse);
router.get('/courses/:id/demand', ctrl.getCourseDemand);

router.get('/hyperparameters', ctrl.getHyperparameters);
router.patch('/hyperparameters', ctrl.updateHyperparameters);

router.get('/responses/area-interest', ctrl.getAreaInterestResponses);
router.get('/responses/prebid', ctrl.getPrebidResponses);
router.get('/responses/final-bid', ctrl.getFinalBidResponses);

router.post('/allocate/preview', ctrl.previewAllocation);
router.post('/allocate/confirm', ctrl.confirmAllocation);
router.get('/allocations', ctrl.getAllocations);
router.get('/makeup-round', ctrl.getMakeupRound);
router.post('/allocations/publish', ctrl.publishResults);

router.get('/notifications', ctrl.getNotifications);
router.post('/notifications', ctrl.draftNotification);
// ONLY this route sends a notification — never automatic
router.post('/notifications/:id/send', ctrl.sendNotification);

router.get('/audit-log', ctrl.getAuditLog);
router.get('/export/:type', ctrl.exportData);

module.exports = router;
