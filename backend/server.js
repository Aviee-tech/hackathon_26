/**
 * AI Academic Companion - Main Server v2
 * Hardcoded env vars — no dotenv needed
 */
require("dotenv").config();
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');
const app      = express();

app.use(cors({ origin: process.env.FRONTEND_URL || '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth',          require('./routes/auth'));
app.use('/api/summarize',     require('./routes/summarize'));
app.use('/api/quiz',          require('./routes/quiz'));
app.use('/api/progress',      require('./routes/progress'));
app.use('/api/planner',       require('./routes/planner'));
app.use('/api/job-analysis',  require('./routes/jobAnalysis'));
app.use('/api/voice-notes',   require('./routes/voiceNotes'));
app.use('/api/concept-graph', require('./routes/conceptGraph'));
app.use('/api/spaced-rep',    require('./routes/spacedRepetition'));
app.use('/api/profile',       require('./routes/profile'));
app.use('/api/friends',       require('./routes/friends'));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.statusCode || 500).json({ success: false, message: err.message || 'Internal Server Error' });
});

app.use((req, res) => res.status(404).json({ success: false, message: 'Route not found' }));

console.log('Connecting to MongoDB...');
mongoose.connect(process.env.MONGODB_URI)
  .then(() => { console.log('✅ MongoDB connected'); app.listen(process.env.PORT, () => console.log(`🚀 Server on http://localhost:${process.env.PORT}`)); })
  .catch(err => { console.error('❌', err.message); process.exit(1); });

module.exports = app;
