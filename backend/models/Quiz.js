/**
 * Quiz Model
 * Stores generated quizzes and attempt history
 */

const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['mcq', 'short_answer', 'fill_blank'],
    required: true
  },
  question:      { type: String, required: true },
  options:       [String],          // MCQ options (A, B, C, D)
  correctAnswer: { type: String, required: true },
  explanation:   { type: String, default: '' },
  userAnswer:    { type: String, default: null },  // filled after attempt
  isCorrect:     { type: Boolean, default: null }
}, { _id: true });

const quizSchema = new mongoose.Schema({
  userId:  {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject:       { type: String, required: true },
  topic:         { type: String, required: true },
  sourceText:    { type: String, default: '' },  // original content used
  questions:     [questionSchema],
  totalQuestions: { type: Number, default: 0 },

  // Attempt tracking
  isAttempted:   { type: Boolean, default: false },
  score:         { type: Number, default: null },   // raw score
  accuracy:      { type: Number, default: null },   // percentage
  timeTaken:     { type: Number, default: null },   // seconds
  attemptedAt:   { type: Date,   default: null }
}, {
  timestamps: true
});

// Index for fast user + topic queries
quizSchema.index({ userId: 1, topic: 1 });
quizSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Quiz', quizSchema);
