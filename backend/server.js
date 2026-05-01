// backend/server.js
require('dotenv').config();

const express  = require('express');
const multer   = require('multer');
const cors     = require('cors');
const mongoose = require('mongoose');
const Groq     = require('groq-sdk');
const { extractBloodReport, extractBloodReportFromPdf } = require('./ocr/ocrExtract');
const { authMiddleware, JWT_SECRET } = require('./middleware/auth');
const Scan     = require('./models/Scan');

const app = express();
app.use(cors());
app.use(express.json({ limit: '20mb' }));

// ── MongoDB ────────────────────────────────────────────────────────────────────
const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/bloodreport';
console.log(`🔌 Attempting to connect to: ${uri.replace(/:([^:@]{3})[^:@]*@/, ':***@')}`); // log URI with hidden password
mongoose.connect(uri)
  .then(() => console.log('✅  MongoDB connected'))
  .catch(err => console.error('❌  MongoDB Connection Error:', err.message));

// ── Groq ───────────────────────────────────────────────────────────────────────
const groq       = new Groq({ apiKey: process.env.GROQ_API_KEY || '' });
const GROQ_MODEL = 'qwen/qwen3-32b';

// ── Multer — accepts both images and PDFs (up to 20 MB) ───────────────────────
const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = /^(image\/|application\/pdf)/.test(file.mimetype);
    cb(ok ? null : new Error('Only images and PDFs are allowed'), ok);
  },
});

// ── Routes ─────────────────────────────────────────────────────────────────────
app.use('/api/auth',      require('./routes/auth'));
app.use('/api/profile',   require('./routes/profile'));
app.use('/api/mlpredict', require('./routes/mlpredict'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', model: GROQ_MODEL }));

// ── Helper: get userId from Bearer token ──────────────────────────────────────
function getUserIdFromHeader(header) {
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const jwt = require('jsonwebtoken');
    return jwt.verify(header.split(' ')[1], JWT_SECRET).userId;
  } catch { return null; }
}

// POST /api/extract_universal  (image OR pdf)
app.post('/api/extract_universal', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const isPdf = req.file.mimetype === 'application/pdf' ||
                req.file.originalname.toLowerCase().endsWith('.pdf');

  try {
    console.log(`🔬 ${isPdf ? 'PDF' : 'OCR'} starting — ${req.file.originalname} (${(req.file.size/1024).toFixed(0)} KB)`);
    const t0 = Date.now();

    const { raw_text, parsed } = isPdf
      ? await extractBloodReportFromPdf(req.file.buffer)
      : await extractBloodReport(req.file.buffer);

    const det = Object.values(parsed).filter(v => v.normalized != null).length;
    console.log(`✅ ${isPdf ? 'PDF' : 'OCR'} done ${((Date.now()-t0)/1000).toFixed(1)}s — ${det}/14 fields`);

    // Save scan linked to user
    const userId = getUserIdFromHeader(req.headers.authorization);
    if (userId) {
      Scan.create({ userId, parsed })
        .then(() => console.log(`💾 Scan saved to MongoDB for user: ${userId}`))
        .catch(e => console.error('❌ Failed to save scan:', e.message));
    } else {
      console.log('ℹ️ Scan not saved (Guest user / No token)');
    }

    return res.json({ success: true, parsed, raw_text });
  } catch (err) {
    console.error('Extract error:', err);
    return res.status(500).json({ error: 'extract_failed', message: err.message });
  }
});

// POST /api/recommend  — enhanced with history + optional multi-disease
app.post('/api/recommend', async (req, res) => {
  const { bloodValues, diseases, disease } = req.body;  // accept both 'diseases' (array) and legacy 'disease' (string)
  if (!bloodValues)
    return res.status(400).json({ error: 'Missing bloodValues' });
  if (!process.env.GROQ_API_KEY || process.env.GROQ_API_KEY === 'your_groq_api_key_here')
    return res.status(503).json({ error: 'groq_key_missing', message: 'Add GROQ_API_KEY to .env' });

  // Normalise diseases: support array (new) or string (legacy)
  const diseaseList = Array.isArray(diseases) && diseases.length
    ? diseases
    : (disease && disease !== 'Select a condition…' ? [disease] : []);

  try {
    // ── Fetch user scan history ──────────────────────────────────────────────
    let historySection = '';
    const userId = getUserIdFromHeader(req.headers.authorization);
    if (userId) {
      const history = await Scan.find({ userId }).sort({ createdAt: -1 }).limit(6).lean();
      if (history.length > 1) {
        const rows = history.slice(1).map(s => {   // skip the very latest (current scan)
          const date = new Date(s.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'2-digit' });
          const hb   = s.parsed?.Haemoglobin?.normalized ?? '—';
          const tlc  = s.parsed?.TLC?.normalized ?? '—';
          const plt  = s.parsed?.['Platelet Count']?.normalized ?? '—';
          const rdw  = s.parsed?.RDW?.normalized ?? '—';
          return `  • ${date}: Hb=${hb} g/dL | TLC=${tlc} | Platelets=${plt} | RDW=${rdw}%`;
        }).join('\n');
        historySection = `\nBLOOD TEST HISTORY (previous ${history.length - 1} scans):\n${rows}\n`;
      }
    }

    // ── Format current values ────────────────────────────────────────────────
    const currentLines = Object.entries(bloodValues)
      .filter(([, d]) => d?.normalized != null)
      .map(([f, d]) => `  • ${f}: ${d.normalized} ${d.unit || ''}`.trim())
      .join('\n');
    const missingFields = Object.entries(bloodValues)
      .filter(([, d]) => d?.normalized == null)
      .map(([f]) => f).join(', ');

    // ── Disease context ──────────────────────────────────────────────────────
    const diseaseContext = diseaseList.length
      ? `\nPATIENT'S CONCERN(S): ${diseaseList.join(', ')}\n`
      : '\nNo specific disease selected — provide a general health analysis.\n';

    // ── Prompt ───────────────────────────────────────────────────────────────
    const prompt = `/no_think
You are a compassionate clinical health advisor. Analyse the patient's blood report and provide clear, structured health guidance.

CURRENT BLOOD TEST RESULTS:
${currentLines}
${missingFields ? `Not detected: ${missingFields}` : ''}
${historySection}${diseaseContext}
Please respond in EXACTLY this format (use the section headers as shown):

## 🩺 Current Health Overview
[2-3 plain-language sentences summarising the patient's current health status based on all blood values${diseaseList.length ? ` in context of ${diseaseList.join('/')}` : ''}. Mention any notable trends if history is available.]

## ⚠️ Key Findings
• [Each abnormal or noteworthy parameter — what the value is, whether it is high/low, and what it indicates clinically]
• [Continue for each relevant parameter]

## 💊 Medical Recommendations
• [Specific actionable medical advice]
• [Whether to consult a doctor, and how urgently]
• [Any follow-up tests that may be helpful]

## 🥗 Lifestyle & Diet Tips
• [Simple, practical dietary advice]
• [Exercise or rest recommendations]
• [Lifestyle habits to adopt or avoid]

Rules: Use simple language a non-medical person can understand. No jargon without explanation. No thinking text. Bullet points only inside each section. Keep each bullet concise (1-2 lines max).`;

    const completion = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.5,
      max_tokens: 1200,
    });

    const raw = completion.choices[0]?.message?.content || '';
    // Strip <think>...</think> and any leading whitespace
    const recommendation = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    // Update latest scan with disease + recommendation
    if (userId) {
      Scan.findOneAndUpdate(
        { userId },
        { disease: diseaseList.join(', ') || 'General', recommendation },
        { sort: { createdAt: -1 } }
      )
      .then(doc => {
        if (doc) console.log(`💾 Recommendation updated in MongoDB for user: ${userId}`);
        else console.warn(`⚠️ No scan found to update for user: ${userId}`);
      })
      .catch(e => console.error('❌ Failed to update recommendation:', e.message));
    }

    return res.json({ success: true, diseases: diseaseList, recommendation });
  } catch (err) {
    console.error('Groq error:', err);
    return res.status(500).json({ error: 'recommend_failed', message: err.message });
  }
});

// ── Start ──────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🩸  HemaScope Backend  →  http://localhost:${PORT}`);
  console.log(`    OCR  : tesseract.js + regex (image + PDF)`);
  console.log(`    Groq : ${GROQ_MODEL}\n`);
});
