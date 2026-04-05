/**
 * User Model — Extended with Profile + Friends
 */

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const spacedRepItemSchema = new mongoose.Schema({
  topic:        { type: String, required: true },
  subject:      { type: String, default: 'General' },
  easeFactor:   { type: Number, default: 2.5 },
  interval:     { type: Number, default: 1 },
  repetitions:  { type: Number, default: 0 },
  nextReview:   { type: Date,   default: Date.now },
  lastReviewed: { type: Date,   default: null }
}, { _id: false });

const weakAreaSchema = new mongoose.Schema({
  subject:     { type: String, required: true },
  topic:       { type: String, required: true },
  accuracy:    { type: Number, default: 0 },
  attempts:    { type: Number, default: 0 },
  lastAttempt: { type: Date,   default: Date.now }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name:     { type: String, required: true, trim: true, maxlength: 100 },
  email:    { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6, select: false },
  role:     { type: String, enum: ['student', 'job_seeker'], default: 'student' },

  // Profile
  bio:           { type: String, default: '', maxlength: 300 },
  collegeName:   { type: String, default: '' },
  githubLink:    { type: String, default: '' },
  linkedinLink:  { type: String, default: '' },
  portfolioLink: { type: String, default: '' },
  avatarColor:   { type: String, default: '#f0b429' },

  // Friends
  friends:                [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  friendRequestsSent:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  friendRequestsReceived: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  // Academic
  weakAreas:         [weakAreaSchema],
  spacedRepItems:    [spacedRepItemSchema],
  totalQuizzesTaken: { type: Number, default: 0 },
  overallAccuracy:   { type: Number, default: 0 },
  streak:            { type: Number, default: 0 },
  lastActiveDate:    { type: Date, default: null }
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (pw) {
  return bcrypt.compare(pw, this.password);
};

userSchema.methods.updateWeakArea = function (subject, topic, correct, total) {
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;
  const idx = this.weakAreas.findIndex(w => w.subject === subject && w.topic === topic);
  if (idx >= 0) {
    const prev = this.weakAreas[idx];
    const t = prev.attempts + total;
    this.weakAreas[idx].accuracy = Math.round((prev.accuracy * prev.attempts + accuracy * total) / t);
    this.weakAreas[idx].attempts = t;
    this.weakAreas[idx].lastAttempt = new Date();
  } else {
    this.weakAreas.push({ subject, topic, accuracy, attempts: total, lastAttempt: new Date() });
  }
};

module.exports = mongoose.model('User', userSchema);
