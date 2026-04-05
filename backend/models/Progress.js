/**
 * Progress Model
 * Tracks per-subject performance over time
 */

const mongoose = require('mongoose');

const dailyStatSchema = new mongoose.Schema({
  date:      { type: Date,   required: true },
  quizzesTaken: { type: Number, default: 0 },
  correct:   { type: Number, default: 0 },
  total:     { type: Number, default: 0 },
  accuracy:  { type: Number, default: 0 }
}, { _id: false });

const progressSchema = new mongoose.Schema({
  userId:  {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  subject:      { type: String, required: true },
  totalAttempts: { type: Number, default: 0 },
  totalCorrect:  { type: Number, default: 0 },
  accuracy:      { type: Number, default: 0 },   // running average %
  dailyStats:    [dailyStatSchema],
  topicsAttempted: [{ type: String }],
  weakTopics:    [{ type: String }],              // topics < 60%
  strongTopics:  [{ type: String }]               // topics >= 80%
}, {
  timestamps: true
});

progressSchema.index({ userId: 1, subject: 1 }, { unique: true });

// ─── Revision Plan Model ───────────────────────────────────────────────────────

const taskSchema = new mongoose.Schema({
  subject:     { type: String, required: true },
  topic:       { type: String, required: true },
  taskType:    {
    type: String,
    enum: ['review', 'practice', 'quiz', 'read'],
    default: 'review'
  },
  duration:    { type: Number, default: 30 },   // minutes
  priority:    {
    type: String,
    enum: ['high', 'medium', 'low'],
    default: 'medium'
  },
  isCompleted: { type: Boolean, default: false },
  completedAt: { type: Date,   default: null }
}, { _id: true });

const dayPlanSchema = new mongoose.Schema({
  date:  { type: Date,   required: true },
  label: { type: String, default: '' },  // e.g. "Day 1 - Monday"
  tasks: [taskSchema]
}, { _id: false });

const revisionPlanSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  examName:  { type: String, required: true },
  examDate:  { type: Date,   required: true },
  subjects:  [{ type: String }],
  dailyHours: { type: Number, default: 2 },
  plan:       [dayPlanSchema],
  isActive:   { type: Boolean, default: true },
  generatedBy: { type: String, default: 'ai' }
}, {
  timestamps: true
});

revisionPlanSchema.index({ userId: 1, isActive: 1 });

const Progress     = mongoose.model('Progress',     progressSchema);
const RevisionPlan = mongoose.model('RevisionPlan', revisionPlanSchema);

module.exports = { Progress, RevisionPlan };
