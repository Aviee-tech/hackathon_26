/**
 * Profile Routes: /api/profile
 * Handles user profile updates (college, github, linkedin, portfolio, bio, avatar)
 */

const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const { protect } = require('../middleware/auth');

// ─── GET /api/profile ──────────────────────────────────────────────────────────
router.get('/', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).lean();
    res.json({ success: true, profile: user });
  } catch (err) { next(err); }
});

// ─── PATCH /api/profile ────────────────────────────────────────────────────────
router.patch('/', protect, async (req, res, next) => {
  try {
    const allowed = ['name', 'bio', 'collegeName', 'githubLink', 'linkedinLink', 'portfolioLink', 'avatarColor', 'role'];
    const updates = {};
    allowed.forEach(field => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.json({ success: true, user });
  } catch (err) { next(err); }
});

module.exports = router;
