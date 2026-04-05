/**
 * Planner Routes: /api/planner
 */

const express = require('express');
const router  = express.Router();
const { RevisionPlan } = require('../models/Progress');
const User    = require('../models/User');
const { protect } = require('../middleware/auth');
const { generateRevisionPlan } = require('../utils/openai');

// ─── POST /api/planner/generate ───────────────────────────────────────────────
router.post('/generate', protect, async (req, res, next) => {
  try {
    const { examName, examDate, subjects, dailyHours } = req.body;

    if (!examName || !examDate || !subjects?.length) {
      return res.status(400).json({
        success: false,
        message: 'examName, examDate, and subjects are required.'
      });
    }

    const user     = await User.findById(req.user._id).lean();
    const weakAreas = user.weakAreas.filter(w => w.accuracy < 60);

    const aiPlan = await generateRevisionPlan({
      examName,
      examDate,
      subjects,
      dailyHours: dailyHours || 2,
      weakAreas
    });

    // Deactivate previous plans
    await RevisionPlan.updateMany(
      { userId: req.user._id, isActive: true },
      { isActive: false }
    );

    // Build plan document
    const plan = await RevisionPlan.create({
      userId: req.user._id,
      examName,
      examDate,
      subjects,
      dailyHours: dailyHours || 2,
      plan: aiPlan.dailyPlan.map(day => ({
        date:  new Date(day.date),
        label: day.label,
        tasks: day.tasks.map(t => ({
          subject:   t.subject,
          topic:     t.topic,
          taskType:  t.taskType,
          duration:  t.duration,
          priority:  t.priority
        }))
      }))
    });

    res.status(201).json({
      success: true,
      plan,
      tips: aiPlan.tips || []
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/planner/today ────────────────────────────────────────────────────
router.get('/today', protect, async (req, res, next) => {
  try {
    const plan = await RevisionPlan.findOne({
      userId: req.user._id,
      isActive: true
    }).lean();

    if (!plan) {
      return res.json({ success: true, plan: null, todayTasks: [] });
    }

    const today     = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow  = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayPlan = plan.plan.find(d => {
      const d0 = new Date(d.date);
      return d0 >= today && d0 < tomorrow;
    });

    res.json({
      success:    true,
      plan: {
        _id:      plan._id,
        examName: plan.examName,
        examDate: plan.examDate
      },
      todayTasks: todayPlan?.tasks || []
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/planner/active ───────────────────────────────────────────────────
router.get('/active', protect, async (req, res, next) => {
  try {
    const plan = await RevisionPlan.findOne({ userId: req.user._id, isActive: true }).lean();
    res.json({ success: true, plan });
  } catch (err) {
    next(err);
  }
});

// ─── PATCH /api/planner/task/:planId/:taskId/complete ──────────────────────────
router.patch('/task/:planId/:taskId/complete', protect, async (req, res, next) => {
  try {
    const plan = await RevisionPlan.findOne({
      _id: req.params.planId,
      userId: req.user._id
    });
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found.' });

    let found = false;
    for (const day of plan.plan) {
      const task = day.tasks.id(req.params.taskId);
      if (task) {
        task.isCompleted = true;
        task.completedAt = new Date();
        found = true;
        break;
      }
    }

    if (!found) return res.status(404).json({ success: false, message: 'Task not found.' });

    await plan.save();
    res.json({ success: true, message: 'Task marked complete.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
