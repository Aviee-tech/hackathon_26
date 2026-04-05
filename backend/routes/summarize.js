/**
 * Summarize Routes: /api/summarize
 * Handles text + PDF summarization
 */

const express = require('express');
const router  = express.Router();
const multer  = require('multer');
const path    = require('path');
const fs      = require('fs');
const pdf     = require('pdf-parse');
const { protect }          = require('../middleware/auth');
const { summarizeContent } = require('../utils/openai');

// ─── Multer config (PDF uploads) ──────────────────────────────────────────────
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

// ─── POST /api/summarize/text ──────────────────────────────────────────────────
router.post('/text', protect, async (req, res, next) => {
  try {
    const { content, topic } = req.body;

    if (!content && !topic) {
      return res.status(400).json({
        success: false,
        message: 'Please provide content text or a topic name.'
      });
    }

    const textToSummarize = content || `Explain the topic: ${topic}`;
    const topicName       = topic || 'General Topic';

    const summary = await summarizeContent(textToSummarize, topicName);

    res.json({ success: true, summary });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/summarize/pdf ───────────────────────────────────────────────────
router.post('/pdf', protect, upload.single('pdf'), async (req, res, next) => {
  let filePath = null;
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No PDF uploaded.' });
    }

    filePath = req.file.path;
    const topic = req.body.topic || req.file.originalname.replace('.pdf', '');

    // Extract text from PDF
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData    = await pdf(dataBuffer);
    const extracted  = pdfData.text;

    if (!extracted || extracted.trim().length < 50) {
      return res.status(422).json({
        success: false,
        message: 'Could not extract readable text from PDF. Try a text-based PDF.'
      });
    }

    const summary = await summarizeContent(extracted, topic);

    res.json({
      success: true,
      summary,
      pages: pdfData.numpages,
      wordCount: extracted.split(' ').length
    });
  } catch (err) {
    next(err);
  } finally {
    // Cleanup uploaded file
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

module.exports = router;
