/**
 * Concept Graph Routes: /api/concept-graph
 */

const express = require('express');
const router  = express.Router();
const { protect } = require('../middleware/auth');
const { generateConceptGraph } = require('../utils/openai');

// ─── POST /api/concept-graph ───────────────────────────────────────────────────
router.post('/', protect, async (req, res, next) => {
  try {
    const { topic } = req.body;

    if (!topic || topic.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a topic name.'
      });
    }

    const graph = await generateConceptGraph(topic);

    res.json({ success: true, graph });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
