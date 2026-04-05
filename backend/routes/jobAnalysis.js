/**
 * Job Analysis Routes: /api/job-analysis
 */

const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { analyzeJobDescription } = require('../utils/openai');

// ─── POST /api/job-analysis ────────────────────────────────────────────────────
router.post('/', protect, async (req, res, next) => {
  try {
    const { jobDescription, currentSkills } = req.body;

    if (!jobDescription || jobDescription.trim().length < 50) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a job description (at least 50 characters).'
      });
    }

    const analysis = await analyzeJobDescription(jobDescription, currentSkills || '');

    res.json({ success: true, analysis });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
