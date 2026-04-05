/**
 * Spaced Repetition Routes: /api/spaced-rep
 * Implements simplified SM-2 algorithm
 */

const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const { protect } = require('../middleware/auth');

/**
 * SM-2 Algorithm
 * quality: 0-5 (0=blackout, 3=correct with difficulty, 5=perfect)
 * Returns updated { easeFactor, interval, repetitions }
 */
function sm2Update(item, quality) {
  let { easeFactor, interval, repetitions } = item;

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0)      interval = 1;
    else if (repetitions === 1) interval = 6;
    else                        interval = Math.round(interval * easeFactor);

    repetitions += 1;
    easeFactor = Math.max(1.3,
      easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)
    );
  } else {
    // Incorrect: reset
    repetitions = 0;
    interval    = 1;
  }

  const nextReview = new Date();
  nextReview.setDate(nextReview.getDate() + interval);

  return { easeFactor, interval, repetitions, nextReview };
}

// ─── GET /api/spaced-rep/due ───────────────────────────────────────────────────
// Topics due for review today
router.get('/due', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const now  = new Date();

    const dueItems = user.spacedRepItems.filter(
      item => new Date(item.nextReview) <= now
    );

    res.json({ success: true, dueItems, total: dueItems.length });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/spaced-rep/review ───────────────────────────────────────────────
// Record a review result
router.post('/review', protect, async (req, res, next) => {
  try {
    const { topic, subject, quality } = req.body;
    // quality: 0-5

    if (quality === undefined || quality < 0 || quality > 5) {
      return res.status(400).json({
        success: false,
        message: 'Quality must be 0-5.'
      });
    }

    const user = await User.findById(req.user._id);
    const idx  = user.spacedRepItems.findIndex(
      i => i.topic === topic && i.subject === (subject || 'General')
    );

    let item;
    if (idx >= 0) {
      item = user.spacedRepItems[idx];
      const updated = sm2Update(item, quality);
      user.spacedRepItems[idx].easeFactor   = updated.easeFactor;
      user.spacedRepItems[idx].interval     = updated.interval;
      user.spacedRepItems[idx].repetitions  = updated.repetitions;
      user.spacedRepItems[idx].nextReview   = updated.nextReview;
      user.spacedRepItems[idx].lastReviewed = new Date();
    } else {
      // First time reviewing this topic
      const newItem = {
        topic,
        subject:      subject || 'General',
        easeFactor:   2.5,
        interval:     1,
        repetitions:  0,
        nextReview:   new Date(),
        lastReviewed: null
      };
      const updated = sm2Update(newItem, quality);
      user.spacedRepItems.push({ ...newItem, ...updated, lastReviewed: new Date() });
    }

    await user.save();

    const saved = user.spacedRepItems.find(
      i => i.topic === topic && i.subject === (subject || 'General')
    );

    res.json({ success: true, item: saved });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/spaced-rep/add ──────────────────────────────────────────────────
// Add a topic to spaced repetition schedule
router.post('/add', protect, async (req, res, next) => {
  try {
    const { topic, subject } = req.body;
    if (!topic) return res.status(400).json({ success: false, message: 'Topic required.' });

    const user = await User.findById(req.user._id);
    const exists = user.spacedRepItems.find(
      i => i.topic === topic && i.subject === (subject || 'General')
    );

    if (exists) {
      return res.json({ success: true, message: 'Already in schedule.', item: exists });
    }

    user.spacedRepItems.push({
      topic,
      subject: subject || 'General',
      nextReview: new Date()
    });
    await user.save();

    res.status(201).json({ success: true, message: 'Added to spaced repetition schedule.' });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/spaced-rep/all ───────────────────────────────────────────────────
router.get('/all', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ success: true, items: user.spacedRepItems });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
