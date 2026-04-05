/**
 * Quiz Routes: /api/quiz
 */

const express  = require('express');
const router   = express.Router();
const Quiz     = require('../models/Quiz');
const User     = require('../models/User');
const { Progress } = require('../models/Progress');
const { protect }  = require('../middleware/auth');
const { generateQuiz } = require('../utils/openai');

// ─── POST /api/quiz/generate ───────────────────────────────────────────────────
router.post('/generate', protect, async (req, res, next) => {
  try {
    const {
      subject    = 'General',
      topic,
      content    = '',
      numQuestions = 10
    } = req.body;

    if (!topic) {
      return res.status(400).json({ success: false, message: 'Topic is required.' });
    }

    // Generate questions via AI
    const questions = await generateQuiz(content, topic, Math.min(numQuestions, 20));

    // Save quiz to DB
    const quiz = await Quiz.create({
      userId:         req.user._id,
      subject,
      topic,
      sourceText:     content.substring(0, 500),
      questions:      questions.map(q => ({
        type:          q.type,
        question:      q.question,
        options:       q.options || [],
        correctAnswer: q.correctAnswer,
        explanation:   q.explanation || ''
      })),
      totalQuestions: questions.length
    });

    res.status(201).json({
      success: true,
      quiz: {
        _id:            quiz._id,
        subject:        quiz.subject,
        topic:          quiz.topic,
        totalQuestions: quiz.totalQuestions,
        questions:      quiz.questions.map(q => ({
          _id:      q._id,
          type:     q.type,
          question: q.question,
          options:  q.options
          // correctAnswer intentionally omitted
        }))
      }
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/quiz/submit ─────────────────────────────────────────────────────
router.post('/submit', protect, async (req, res, next) => {
  try {
    const { quizId, answers, timeTaken } = req.body;
    // answers: [{ questionId: "...", answer: "..." }, ...]

    const quiz = await Quiz.findOne({ _id: quizId, userId: req.user._id });
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found.' });
    }
    if (quiz.isAttempted) {
      return res.status(409).json({ success: false, message: 'Quiz already submitted.' });
    }

    // Grade each answer
    let correct = 0;
    const answerMap = {};
    answers.forEach(a => { answerMap[a.questionId] = a.answer; });

    quiz.questions.forEach(q => {
      const userAns = answerMap[q._id.toString()] || '';
      q.userAnswer  = userAns;

      // For MCQ: exact match. For others: case-insensitive contains
      if (q.type === 'mcq') {
        q.isCorrect = userAns.toUpperCase().trim() === q.correctAnswer.toUpperCase().trim();
      } else {
        q.isCorrect = q.correctAnswer.toLowerCase().includes(userAns.toLowerCase()) ||
                      userAns.toLowerCase().includes(q.correctAnswer.toLowerCase().split(' ')[0]);
      }

      if (q.isCorrect) correct++;
    });

    const accuracy = Math.round((correct / quiz.totalQuestions) * 100);

    quiz.isAttempted = true;
    quiz.score       = correct;
    quiz.accuracy    = accuracy;
    quiz.timeTaken   = timeTaken || 0;
    quiz.attemptedAt = new Date();
    await quiz.save();

    // Update user weak areas
    const user = await User.findById(req.user._id);
    user.updateWeakArea(quiz.subject, quiz.topic, correct, quiz.totalQuestions);
    user.totalQuizzesTaken += 1;

    // Recalculate overall accuracy
    const allQuizzes = await Quiz.find({ userId: req.user._id, isAttempted: true });
    const avgAccuracy = allQuizzes.length > 0
      ? Math.round(allQuizzes.reduce((sum, q) => sum + (q.accuracy || 0), 0) / allQuizzes.length)
      : 0;
    user.overallAccuracy = avgAccuracy;
    await user.save();

    // Update subject progress
    await updateProgress(req.user._id, quiz.subject, quiz.topic, correct, quiz.totalQuestions, accuracy);

    res.json({
      success:  true,
      results: {
        quizId:   quiz._id,
        score:    correct,
        total:    quiz.totalQuestions,
        accuracy,
        timeTaken: quiz.timeTaken,
        questions: quiz.questions  // now includes userAnswer, isCorrect, correctAnswer, explanation
      }
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/quiz/history ─────────────────────────────────────────────────────
router.get('/history', protect, async (req, res, next) => {
  try {
    const { subject, limit = 20, page = 1 } = req.query;
    const filter = { userId: req.user._id, isAttempted: true };
    if (subject) filter.subject = subject;

    const quizzes = await Quiz.find(filter)
      .select('subject topic score accuracy totalQuestions timeTaken attemptedAt createdAt')
      .sort({ attemptedAt: -1 })
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit));

    const total = await Quiz.countDocuments(filter);

    res.json({ success: true, quizzes, total, page: parseInt(page) });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/quiz/:id ─────────────────────────────────────────────────────────
router.get('/:id', protect, async (req, res, next) => {
  try {
    const quiz = await Quiz.findOne({ _id: req.params.id, userId: req.user._id });
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found.' });
    }
    res.json({ success: true, quiz });
  } catch (err) {
    next(err);
  }
});

// ─── Helper: upsert progress record ───────────────────────────────────────────
async function updateProgress(userId, subject, topic, correct, total, accuracy) {
  try {
    let prog = await Progress.findOne({ userId, subject });
    if (!prog) {
      prog = new Progress({ userId, subject, totalAttempts: 0, totalCorrect: 0 });
    }

    prog.totalAttempts += total;
    prog.totalCorrect  += correct;
    prog.accuracy = Math.round((prog.totalCorrect / prog.totalAttempts) * 100);

    // Add to topics list
    if (!prog.topicsAttempted.includes(topic)) {
      prog.topicsAttempted.push(topic);
    }

    // Classify weak/strong
    if (accuracy < 60 && !prog.weakTopics.includes(topic)) {
      prog.weakTopics.push(topic);
      prog.strongTopics = prog.strongTopics.filter(t => t !== topic);
    } else if (accuracy >= 80 && !prog.strongTopics.includes(topic)) {
      prog.strongTopics.push(topic);
      prog.weakTopics = prog.weakTopics.filter(t => t !== topic);
    }

    // Daily stats
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dayIdx = prog.dailyStats.findIndex(
      d => new Date(d.date).toDateString() === today.toDateString()
    );
    if (dayIdx >= 0) {
      prog.dailyStats[dayIdx].quizzesTaken += 1;
      prog.dailyStats[dayIdx].correct      += correct;
      prog.dailyStats[dayIdx].total        += total;
      prog.dailyStats[dayIdx].accuracy = Math.round(
        (prog.dailyStats[dayIdx].correct / prog.dailyStats[dayIdx].total) * 100
      );
    } else {
      prog.dailyStats.push({ date: today, quizzesTaken: 1, correct, total, accuracy });
    }

    await prog.save();
  } catch (err) {
    console.error('Progress update error:', err);
  }
}

module.exports = router;
