/**
 * Progress Routes: /api/progress
 */

const express = require('express');
const router  = express.Router();
const { Progress } = require('../models/Progress');
const User    = require('../models/User');
const Quiz    = require('../models/Quiz');
const { protect } = require('../middleware/auth');

// ─── GET /api/progress ─────────────────────────────────────────────────────────
// Full dashboard data
router.get('/', protect, async (req, res, next) => {
  try {
    const userId = req.user._id;

    // All subject progress records
    const subjectProgress = await Progress.find({ userId }).lean();

    // User-level data
    const user = await User.findById(userId).lean();

    // Recent quizzes (last 30)
    const recentQuizzes = await Quiz.find({ userId, isAttempted: true })
      .select('subject topic accuracy score totalQuestions attemptedAt')
      .sort({ attemptedAt: -1 })
      .limit(30)
      .lean();

    // Peer comparison: global average accuracy
    const globalStats = await Quiz.aggregate([
      { $match: { isAttempted: true } },
      { $group: { _id: null, avgAccuracy: { $avg: '$accuracy' }, count: { $sum: 1 } } }
    ]);
    const globalAvg = globalStats[0]?.avgAccuracy || 0;

    // User percentile: users with lower accuracy than this user
    const userAccuracy = user.overallAccuracy || 0;
    const betterUsers  = await User.countDocuments({
      overallAccuracy: { $lte: userAccuracy }
    });
    const totalUsers   = await User.countDocuments({ totalQuizzesTaken: { $gt: 0 } });
    const percentile   = totalUsers > 0 ? Math.round((betterUsers / totalUsers) * 100) : 50;

    // Chart data: accuracy per subject
    const subjectChartData = subjectProgress.map(p => ({
      subject:  p.subject,
      accuracy: p.accuracy,
      attempts: p.totalAttempts,
      weak:     p.weakTopics,
      strong:   p.strongTopics
    }));

    // Activity heatmap: last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const activityData  = await Quiz.aggregate([
      { $match: { userId, isAttempted: true, attemptedAt: { $gte: thirtyDaysAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$attemptedAt' } },
          count: { $sum: 1 },
          avgAccuracy: { $avg: '$accuracy' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      overview: {
        totalQuizzes:    user.totalQuizzesTaken,
        overallAccuracy: user.overallAccuracy,
        streak:          user.streak,
        weakAreas:       user.weakAreas.filter(w => w.accuracy < 60)
      },
      subjectProgress: subjectChartData,
      recentQuizzes,
      peerComparison: {
        userAccuracy,
        globalAverage: Math.round(globalAvg),
        percentile,
        totalPeers: totalUsers
      },
      activityData
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/progress/weak-areas ─────────────────────────────────────────────
router.get('/weak-areas', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).lean();
    const weakAreas = user.weakAreas
      .filter(w => w.accuracy < 60)
      .sort((a, b) => a.accuracy - b.accuracy);

    res.json({ success: true, weakAreas });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
