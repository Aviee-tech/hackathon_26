/**
 * Voice Notes Routes: /api/voice-notes
 */

const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { summarizeVoiceNote } = require('../utils/openai');

// ─── POST /api/voice-notes/summarize ──────────────────────────────────────────
router.post('/summarize', protect, async (req, res, next) => {
  try {
    const { transcript } = req.body;

    if (!transcript || transcript.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a transcript of at least 10 characters.'
      });
    }

    const notes = await summarizeVoiceNote(transcript);

    res.json({ success: true, notes });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
