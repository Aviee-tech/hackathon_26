/**
 * OpenAI Utility
 * Central wrapper for all AI API calls
 */

const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Generic chat completion
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @param {object} options
 * @returns {Promise<string>}
 */
const chat = async (systemPrompt, userPrompt, options = {}) => {
  const response = await openai.chat.completions.create({
    model:       options.model       || 'gpt-3.5-turbo',
    temperature: options.temperature || 0.7,
    max_tokens:  options.max_tokens  || 2000,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt   }
    ]
  });
  return response.choices[0].message.content.trim();
};

/**
 * Parse JSON from AI response safely
 * Strips markdown code fences if present
 */
const parseJSON = (text) => {
  const cleaned = text
    .replace(/```json\n?/g, '')
    .replace(/```\n?/g, '')
    .trim();
  return JSON.parse(cleaned);
};

// ─── Summarize Content ─────────────────────────────────────────────────────────
const summarizeContent = async (content, topic) => {
  const system = `You are an expert academic tutor. Summarize content clearly and structured.
Always respond with valid JSON only, no markdown.`;

  const prompt = `Summarize the following content about "${topic}".
Return JSON with this exact structure:
{
  "title": "topic title",
  "overview": "2-3 sentence overview",
  "keyPoints": ["point 1", "point 2", ...],
  "definitions": [{"term": "...", "definition": "..."}],
  "examples": ["example 1", "example 2"],
  "formulas": ["formula 1 with explanation"],
  "difficulty": "beginner|intermediate|advanced",
  "estimatedReadTime": "X minutes"
}

Content:
${content.substring(0, 4000)}`;

  const result = await chat(system, prompt, { temperature: 0.5 });
  return parseJSON(result);
};

// ─── Generate Quiz ─────────────────────────────────────────────────────────────
const generateQuiz = async (content, topic, numQuestions = 10) => {
  const system = `You are an expert quiz generator for academic topics.
Always respond with valid JSON only, no markdown fences.`;

  const mcqCount    = Math.ceil(numQuestions * 0.5);
  const saCount     = Math.ceil(numQuestions * 0.3);
  const fillCount   = numQuestions - mcqCount - saCount;

  const prompt = `Generate a quiz about "${topic}" with:
- ${mcqCount} MCQ questions (4 options each, label options A/B/C/D)
- ${saCount} short answer questions
- ${fillCount} fill-in-the-blank questions

Return JSON array:
[
  {
    "type": "mcq",
    "question": "...",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "correctAnswer": "A",
    "explanation": "brief explanation"
  },
  {
    "type": "short_answer",
    "question": "...",
    "correctAnswer": "model answer",
    "explanation": "..."
  },
  {
    "type": "fill_blank",
    "question": "The ___ is responsible for ...",
    "correctAnswer": "word/phrase",
    "explanation": "..."
  }
]

Base questions on this content (or generate from topic if content is empty):
${content.substring(0, 3000)}`;

  const result = await chat(system, prompt, { temperature: 0.8 });
  return parseJSON(result);
};

// ─── Generate Revision Plan ────────────────────────────────────────────────────
const generateRevisionPlan = async ({ examName, examDate, subjects, dailyHours, weakAreas }) => {
  const daysUntilExam = Math.max(
    1,
    Math.ceil((new Date(examDate) - new Date()) / (1000 * 60 * 60 * 24))
  );

  const system = `You are an expert academic planner. Create efficient, personalized study plans.
Always respond with valid JSON only.`;

  const prompt = `Create a ${daysUntilExam}-day revision plan for "${examName}" exam.

Details:
- Exam date: ${examDate}
- Subjects: ${subjects.join(', ')}
- Daily study hours: ${dailyHours}
- Weak areas (prioritize these): ${JSON.stringify(weakAreas)}

Return JSON:
{
  "totalDays": ${daysUntilExam},
  "dailyPlan": [
    {
      "day": 1,
      "date": "YYYY-MM-DD",
      "label": "Day 1 - Focus Area",
      "tasks": [
        {
          "subject": "...",
          "topic": "...",
          "taskType": "review|practice|quiz|read",
          "duration": 30,
          "priority": "high|medium|low"
        }
      ]
    }
  ],
  "tips": ["tip 1", "tip 2"]
}

Keep each day's total tasks within ${dailyHours * 60} minutes total.
Prioritize weak areas in the first half of the plan.`;

  const result = await chat(system, prompt, { temperature: 0.6, max_tokens: 3000 });
  return parseJSON(result);
};

// ─── Job Analysis ──────────────────────────────────────────────────────────────
const analyzeJobDescription = async (jobDescription, userSkills) => {
  const system = `You are a career coach and technical mentor. Analyze job descriptions and create learning roadmaps.
Always respond with valid JSON only.`;

  const prompt = `Analyze this job description and compare with candidate's skills.

Job Description:
${jobDescription.substring(0, 2000)}

Candidate's current skills: ${userSkills || 'Not specified'}

Return JSON:
{
  "jobTitle": "extracted job title",
  "requiredSkills": ["skill1", "skill2"],
  "missingSkills": ["missing skill 1", "missing skill 2"],
  "matchScore": 75,
  "roadmap": {
    "totalDays": 14,
    "weeklyPlan": [
      {
        "week": 1,
        "focus": "Core Skills",
        "topics": [
          {
            "topic": "...",
            "resources": ["resource 1"],
            "estimatedHours": 5,
            "priority": "high"
          }
        ]
      }
    ]
  },
  "recommendations": ["recommendation 1", "recommendation 2"]
}`;

  const result = await chat(system, prompt, { temperature: 0.6 });
  return parseJSON(result);
};

// ─── Concept Graph ─────────────────────────────────────────────────────────────
const generateConceptGraph = async (topic) => {
  const system = `You are a knowledge graph expert. Map concept relationships clearly.
Always respond with valid JSON only.`;

  const prompt = `Generate a concept relationship graph for the topic: "${topic}"

Return JSON:
{
  "nodes": [
    {"id": "1", "label": "Main Topic", "type": "root", "description": "..."},
    {"id": "2", "label": "Subtopic 1", "type": "concept", "description": "..."},
    {"id": "3", "label": "Concept A",  "type": "detail",  "description": "..."}
  ],
  "edges": [
    {"source": "1", "target": "2", "label": "contains"},
    {"source": "2", "target": "3", "label": "includes"}
  ]
}

Generate 8-15 nodes and relevant edges. Types: root, concept, detail, example, formula`;

  const result = await chat(system, prompt, { temperature: 0.7 });
  return parseJSON(result);
};

// ─── Voice Notes Summarization ────────────────────────────────────────────────
const summarizeVoiceNote = async (transcript) => {
  const system = `You are a note-taking assistant. Convert spoken transcripts into clean, structured notes.
Always respond with valid JSON only.`;

  const prompt = `Convert this spoken transcript into structured notes:

"${transcript}"

Return JSON:
{
  "title": "auto-generated title",
  "summary": "brief 2-sentence summary",
  "bulletPoints": ["point 1", "point 2"],
  "actionItems": ["action 1"],
  "keywords": ["keyword1", "keyword2"],
  "cleanedTranscript": "cleaned version of transcript"
}`;

  const result = await chat(system, prompt, { temperature: 0.5 });
  return parseJSON(result);
};

module.exports = {
  chat,
  parseJSON,
  summarizeContent,
  generateQuiz,
  generateRevisionPlan,
  analyzeJobDescription,
  generateConceptGraph,
  summarizeVoiceNote
};
