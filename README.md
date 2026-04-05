# 🎓 AI Academic Companion

A full-stack AI-powered study assistant with quizzes, summaries, personalized revision plans, spaced repetition, voice notes, concept graphs, job analysis, and progress dashboards.

---

## 📁 Project Structure

```
ai-academic-companion/
├── ai-academic-companion.code-workspace   ← Open this in VS Code
├── api-tests.http                         ← REST Client API tests
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── backend/
    ├── server.js
    ├── package.json
    ├── .env                    ← Add your API keys here
    ├── models/
    │   ├── User.js
    │   └── Progress.js         (includes RevisionPlan)
    ├── routes/
    │   ├── auth.js
    │   ├── summarize.js
    │   ├── quiz.js
    │   ├── progress.js
    │   ├── planner.js
    │   ├── jobAnalysis.js
    │   ├── voiceNotes.js
    │   ├── conceptGraph.js
    │   └── spacedRepetition.js
    ├── middleware/
    │   └── auth.js
    └── utils/
        └── openai.js
```

---

## ⚡ Quick Setup

### Prerequisites
- Node.js 18+
- MongoDB (local or [MongoDB Atlas](https://www.mongodb.com/atlas))
- OpenAI API key ([platform.openai.com](https://platform.openai.com))

---

### Step 1 — Open in VS Code

```bash
# Open the workspace file
code ai-academic-companion.code-workspace
```

Or just open the folder:
```bash
code ai-academic-companion/
```

---

### Step 2 — Install Backend Dependencies

Open terminal in VS Code (`Ctrl+\``) and run:

```bash
cd backend
npm install
```

---

### Step 3 — Configure Environment Variables

Edit `backend/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/ai_academic_companion
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=7d
OPENAI_API_KEY=sk-your-openai-api-key-here
FRONTEND_URL=http://127.0.0.1:5500
```

**MongoDB Atlas (cloud) URI example:**
```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/ai_academic_companion
```

---

### Step 4 — Start the Backend

```bash
cd backend
npm run dev
```

You should see:
```
✅ MongoDB connected
🚀 Server running on http://localhost:5000
```

---

### Step 5 — Open the Frontend

**Option A — VS Code Live Server (recommended):**
1. Install the [Live Server extension](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer)
2. Right-click `frontend/index.html` → **Open with Live Server**
3. Opens at `http://127.0.0.1:5500`

**Option B — Direct file open:**
- Open `frontend/index.html` in your browser directly (some browsers block API calls)

**Option C — Simple HTTP server:**
```bash
cd frontend
npx serve .
# or
python -m http.server 5500
```

---

## 🔑 API Keys

| Key | Where to get |
|-----|-------------|
| `OPENAI_API_KEY` | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| `MONGODB_URI` | Local MongoDB or [MongoDB Atlas](https://www.mongodb.com/atlas) (free tier) |

---

## 🧩 Features

| Feature | Status | Route |
|---------|--------|-------|
| Auth (JWT signup/login) | ✅ | `/api/auth` |
| Text & PDF Summarization | ✅ | `/api/summarize` |
| Quiz Generator (MCQ, SA, Fill) | ✅ | `/api/quiz/generate` |
| Quiz Submission & Grading | ✅ | `/api/quiz/submit` |
| Weak Area Detection | ✅ | Auto-tracked on quiz submit |
| Revision Planner (AI) | ✅ | `/api/planner` |
| Progress Dashboard (Chart.js) | ✅ | `/api/progress` |
| Spaced Repetition (SM-2) | ✅ | `/api/spaced-rep` |
| Voice to Notes | ✅ | Web Speech API + `/api/voice-notes` |
| Job Seeker Mode | ✅ | `/api/job-analysis` |
| Peer Comparison (Percentile) | ✅ | Inside `/api/progress` |
| Concept Mind Map | ✅ | `/api/concept-graph` |

---

## 🧪 Testing APIs

Install the [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) VS Code extension, then open `api-tests.http`.

1. Click **Send Request** on the Login request
2. Copy the token from the response
3. Paste it in `@token = YOUR_JWT_TOKEN_HERE`
4. Test any route

---

## 🛠 Common Issues

**CORS error in browser:**
- Make sure `FRONTEND_URL` in `.env` matches your frontend URL exactly
- If using Live Server it's usually `http://127.0.0.1:5500`

**MongoDB connection failed:**
- Start local MongoDB: `mongod` or `brew services start mongodb-community`
- Or use a free MongoDB Atlas cluster

**OpenAI errors:**
- Check your API key is valid and has credits
- The app uses `gpt-3.5-turbo` by default to minimize costs

**Voice recognition not working:**
- Use Chrome or Edge (not Firefox/Safari for this feature)
- Allow microphone permissions when prompted

**PDF upload failing:**
- Ensure PDF contains selectable text (not scanned images)
- Max file size: 10MB

---

## 📦 Backend Dependencies

```json
express, mongoose, dotenv, jsonwebtoken, bcryptjs,
cors, multer, pdf-parse, openai, express-validator
```

---

## 🎨 Frontend Stack

- Pure HTML / CSS / Vanilla JS (no build step needed)
- Chart.js 4 (CDN)
- Web Speech API (built-in browser)
- Google Fonts: Syne + DM Sans

---

## 🔐 Security Notes for Production

- Change `JWT_SECRET` to a long random string
- Add rate limiting: `npm install express-rate-limit`
- Use HTTPS
- Set `NODE_ENV=production`
- Add input sanitization for user content
