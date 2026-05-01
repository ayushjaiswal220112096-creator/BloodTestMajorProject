'use strict';
// backend/ocr/ocrExtract.js
// Pure JS OCR using tesseract.js + sharp, with regex-first extraction layer
// Also handles PDF text extraction via pdf-parse (for digital PDFs)

const Tesseract = require('tesseract.js');
const sharp     = require('sharp');
const path      = require('path');
const fs        = require('fs');
const zlib      = require('zlib');

const LANG_PATH = path.join(__dirname, '..');
const TDATA_SRC = path.join(LANG_PATH, 'eng.traineddata');
const TDATA_GZ  = path.join(LANG_PATH, 'eng.traineddata.gz');

async function ensureGzippedData() {
  if (fs.existsSync(TDATA_GZ)) return;
  if (!fs.existsSync(TDATA_SRC)) throw new Error(`eng.traineddata not found at ${TDATA_SRC}`);
  console.log('🗜️  Compressing eng.traineddata → eng.traineddata.gz …');
  await new Promise((resolve, reject) => {
    fs.createReadStream(TDATA_SRC).pipe(zlib.createGzip({ level: 1 }))
      .pipe(fs.createWriteStream(TDATA_GZ)).on('finish', resolve).on('error', reject);
  });
  console.log('✅  eng.traineddata.gz ready');
}

// ── Field registry ─────────────────────────────────────────────────────────────
const FIELDS = {
  Haemoglobin:    { aliases: ['haemoglobin','hemoglobin','hb','hgb','haemog'],                         min: 6,     max: 20,      unit: 'g/dL',         type: 'float' },
  PCV:            { aliases: ['pcv','packed cell volume','haematocrit','hematocrit','hct'],             min: 20,    max: 70,      unit: '%',            type: 'float' },
  RBC:            { aliases: ['rbc count','red blood cell count','rbc','red blood cells','erythrocyte'],min: 2.5,   max: 8.5,     unit: 'Million/cu.mm',type: 'float' },
  MCV:            { aliases: ['mcv','mean corpuscular volume','mean cell volume'],                      min: 50,    max: 150,     unit: 'fL',           type: 'float' },
  MCH:            { aliases: ['mch','mean corpuscular haemoglobin','mean cell haemoglobin'],            min: 15,    max: 40,      unit: 'pg',           type: 'float' },
  MCHC:           { aliases: ['mchc','mean corpuscular haemoglobin concentration'],                     min: 20,    max: 40,      unit: 'g/dL',         type: 'float' },
  RDW:            { aliases: ['rdw','rdw cv','rdw-cv','rdw sd','rdw-sd','r d w','r.d.w'],               min: 10,    max: 30,      unit: '%',            type: 'float' },
  TLC:            { aliases: ['total leucocyte count','total leukocyte count','tlc','wbc count','white blood cell count','wbc'], min: 1000, max: 30000, unit: 'cells/cu.mm', type: 'int' },
  Neutrophils:    { aliases: ['neutrophils','neutrophil','polymorphs','pmn','segs'],                    min: 1,     max: 95,      unit: '%',            type: 'float', pctOnly: true },
  Lymphocytes:    { aliases: ['lymphocytes','lymphocyte','lympho'],                                     min: 5,     max: 80,      unit: '%',            type: 'float', pctOnly: true },
  Eosinophils:    { aliases: ['eosinophils','eosinophil','eos'],                                        min: 0,     max: 30,      unit: '%',            type: 'float', pctOnly: true },
  Monocytes:      { aliases: ['monocytes','monocyte','mono'],                                           min: 0,     max: 25,      unit: '%',            type: 'float', pctOnly: true },
  Basophils:      { aliases: ['basophils','basophil','baso'],                                           min: 0,     max: 10,      unit: '%',            type: 'float', pctOnly: true },
  'Platelet Count':{ aliases: ['platelet count','platelets','plt','thrombocytes'],                      min: 20000, max: 2000000, unit: 'cells/cu.mm',  type: 'int'   },
};

// ── Regex patterns (primary extraction layer — faster & more reliable than pure NLP) ──
// Each entry: { name, regex[], unit, min, max, type, transform? }
const REGEX_PATTERNS = [
  {
    name: 'Haemoglobin', unit: 'g/dL', type: 'float', min: 6, max: 20,
    regex: [
      /(?:HAEMO?GLOBIN|HGB?)\s+(\d+\.?\d*)/i,
      /HB\s*[:\-]?\s*(\d+\.?\d*)/i,
    ],
  },
  {
    name: 'PCV', unit: '%', type: 'float', min: 20, max: 70,
    regex: [
      /\bPCV\b[^%\d]*(\d+\.?\d*)/i,
      /PACKED\s*CELL\s*VOLUME[^%\d]*(\d+\.?\d*)/i,
      /HAEMATOCRIT[^%\d]*(\d+\.?\d*)/i,
    ],
  },
  {
    name: 'RBC', unit: 'Million/cu.mm', type: 'float', min: 2.5, max: 8.5,
    regex: [
      /RBC\s*(?:COUNT)?[^%\d]*(\d+\.?\d*)/i,
      /RED\s*BLOOD\s*CELL[^%\d]*(\d+\.?\d*)/i,
    ],
  },
  {
    name: 'MCV', unit: 'fL', type: 'float', min: 50, max: 150,
    regex: [ /\bMCV\b[^%\d]*(\d+\.?\d*)/i ],
  },
  {
    name: 'MCH', unit: 'pg', type: 'float', min: 15, max: 40,
    regex: [ /\bMCH\b(?!C)[^%\d]*(\d+\.?\d*)/i ],
  },
  {
    name: 'MCHC', unit: 'g/dL', type: 'float', min: 20, max: 40,
    regex: [ /\bMCHC\b[^%\d]*(\d+\.?\d*)/i ],
  },
  {
    name: 'RDW', unit: '%', type: 'float', min: 10, max: 30,
    regex: [
      /R\.?D\.?W\s*(?:CV|SD)?\s*[:\-]?\s*(\d+\.?\d*)/i,
      /RED\s*CELL\s*DISTRIBUTION[^%\d]*(\d+\.?\d*)/i,
    ],
  },
  {
    name: 'TLC', unit: 'cells/cu.mm', type: 'int', min: 1000, max: 30000,
    transform: v => parseInt(String(v).replace(/,/g, ''), 10),
    regex: [
      /TOTAL\s+LEUCOCYTE\s+COUNT\b[^%\d]*([\d,]+)/i,
      /\bTLC\b[^%\d]*([\d,]+)/i,
      /TOTAL\s+WBC[^%\d]*([\d,]+)/i,
    ],
  },
  {
    name: 'Neutrophils', unit: '%', type: 'float', min: 1, max: 95, pctOnly: true,
    regex: [ /\bNEUTROPHILS?\b[^%\d]*(\d+\.?\d*)\s*%/i, /\bNEUTROPHILS?\b[^\n]*?(\d+\.?\d*)/i ],
  },
  {
    name: 'Lymphocytes', unit: '%', type: 'float', min: 5, max: 80, pctOnly: true,
    regex: [ /\bLYMPHOCYTES?\b[^%\d]*(\d+\.?\d*)\s*%/i, /\bLYMPHOCYTES?\b[^\n]*?(\d+\.?\d*)/i ],
  },
  {
    name: 'Eosinophils', unit: '%', type: 'float', min: 0, max: 30, pctOnly: true,
    regex: [ /\bEOSINOPHILS?\b[^%\d]*(\d+\.?\d*)\s*%/i, /\bEOSINOPHILS?\b[^\n]*?(\d+\.?\d*)/i ],
  },
  {
    name: 'Monocytes', unit: '%', type: 'float', min: 0, max: 25, pctOnly: true,
    regex: [ /\bMONOCYTES?\b[^%\d]*(\d+\.?\d*)\s*%/i, /\bMONOCYTES?\b[^\n]*?(\d+\.?\d*)/i ],
  },
  {
    name: 'Basophils', unit: '%', type: 'float', min: 0, max: 10, pctOnly: true,
    regex: [ /\bBASOPHILS?\b[^%\d]*(\d+\.?\d*)\s*%/i, /\bBASOPHILS?\b[^\n]*?(\d+\.?\d*)/i ],
  },
  {
    name: 'Platelet Count', unit: 'cells/cu.mm', type: 'int', min: 20000, max: 2000000,
    transform: v => parseInt(String(v).replace(/,/g, ''), 10),
    regex: [
      /PLATELET\s*COUNT\b[^%\d]*([\d,]+)/i,
      /\bPLT\b[^%\d]*([\d,]+)/i,
    ],
  },
];

// ── Regex-first extraction ─────────────────────────────────────────────────────
function extractWithRegex(text) {
  const results = {};

  for (const [name, def] of Object.entries(FIELDS)) {
    results[name] = { raw: '', value: '', normalized: null, unit: def.unit, fix_reason: 'not_detected', line: '' };
  }

  for (const pat of REGEX_PATTERNS) {
    if (results[pat.name]?.normalized !== null) continue; // already found

    for (const re of pat.regex) {
      const match = re.exec(text);
      if (!match) continue;

      let raw = match[1].replace(/,/g, '');
      let v   = parseFloat(raw);
      if (isNaN(v)) continue;

      // For pctOnly fields: skip if looks like absolute count (>200)
      if (pat.pctOnly && v > 100) continue;

      // Apply transform (e.g. remove commas from large numbers)
      if (pat.transform) v = pat.transform(match[1]);

      if (v >= pat.min && v <= pat.max) {
        const normalized = pat.type === 'int' ? Math.round(v) : parseFloat(v.toFixed(2));
        results[pat.name] = {
          raw:        String(match[1]),
          value:      String(match[1]),
          normalized,
          unit:       pat.unit,
          fix_reason: 'regex',
          line:       match[0],
        };
        break;
      }
    }
  }

  return results;
}

// ── Alias-based fallback extraction ───────────────────────────────────────────
function normText(str) {
  return str.toLowerCase().replace(/[^a-z0-9\s.\-\/]/g, ' ').replace(/\s+/g, ' ').trim();
}
function fixOcrChars(str) {
  return str.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/,/g, '.');
}
const NUM_RE = /[\<\>]?\s*(\d{1,7}(?:[.,]\d{1,4})?)\s*%?/g;
function extractNumbers(line) {
  const nums = []; let m; NUM_RE.lastIndex = 0;
  while ((m = NUM_RE.exec(line)) !== null) {
    const v = parseFloat(m[1].replace(',', '.'));
    if (!isNaN(v)) nums.push(v);
  }
  return nums;
}
function pickValueForField(field, nums) {
  const { min, max, type, pctOnly } = FIELDS[field];
  for (const v of nums) {
    if (pctOnly && v > 100) continue;
    if (v >= min && v <= max) return { value: type === 'int' ? Math.round(v) : parseFloat(v.toFixed(2)), fix: null };
  }
  for (const v of nums) {
    for (const div of [10, 100, 1000]) {
      const s = v / div;
      if ((!pctOnly || s <= 100) && s >= min && s <= max) return { value: type === 'int' ? Math.round(s) : parseFloat(s.toFixed(2)), fix: `÷${div}` };
    }
  }
  return null;
}
function parseFieldsFallback(rawText, existingResults) {
  const lines = rawText.split('\n').map(l => l.replace(/\r/, '').trim()).filter(Boolean);
  const results = { ...existingResults };

  for (const [fieldName, def] of Object.entries(FIELDS)) {
    if (results[fieldName]?.normalized !== null) continue; // already extracted by regex

    for (let i = 0; i < lines.length; i++) {
      const normLine = normText(lines[i]);
      let found = false;
      for (const alias of def.aliases) {
        if (!normLine.includes(normText(alias))) continue;
        for (let j = i; j < Math.min(i + 5, lines.length); j++) {
          const nums = extractNumbers(fixOcrChars(lines[j]));
          if (!nums.length) continue;
          const pick = pickValueForField(fieldName, nums);
          if (pick) {
            results[fieldName] = { raw: String(nums[0]), value: String(nums[0]), normalized: pick.value, unit: def.unit, fix_reason: pick.fix ?? 'alias_match', line: lines[j] };
            found = true; break;
          }
        }
        if (found) break;
      }
      if (found) break;
    }
  }
  return results;
}

// ── PDF text extraction ────────────────────────────────────────────────────────
async function extractTextFromPdf(buffer) {
  const pdfParse = require('pdf-parse');
  const data = await pdfParse(buffer);
  return data.text;
}

// ── Image preprocessing ────────────────────────────────────────────────────────
async function preprocessImage(inputBuffer) {
  const meta = await sharp(inputBuffer).metadata();
  const maxDim = Math.max(meta.width || 1000, meta.height || 1000);
  let pipeline = sharp(inputBuffer);
  if (maxDim < 2000) {
    const scale = Math.min(3.0, 2400 / maxDim);
    pipeline = pipeline.resize(Math.round((meta.width||1000)*scale), Math.round((meta.height||1000)*scale), { kernel: 'lanczos3' });
  } else if (maxDim > 4000) {
    pipeline = pipeline.resize(3000, 3000, { fit: 'inside' });
  }
  return pipeline.grayscale().normalize().sharpen({ sigma: 1.5, m1: 0.5, m2: 2.5 }).gamma(1.2).png({ quality: 100 }).toBuffer();
}

// ── OCR via Tesseract ─────────────────────────────────────────────────────────
async function runOcr(processedBuffer, psmValue) {
  await ensureGzippedData();
  const worker = await Tesseract.createWorker('eng', 1, { langPath: LANG_PATH, logger: () => {} });
  await worker.setParameters({
    tessedit_pageseg_mode:     String(psmValue),
    preserve_interword_spaces: '1',
    tessedit_char_blacklist:   '@#$^&*()_+={}[]|\\:;"\'<>?/~`',
  });
  const { data: { text } } = await worker.recognize(processedBuffer);
  await worker.terminate();
  return text;
}

// ── Main exports ──────────────────────────────────────────────────────────────
/**
 * Extract from an image buffer (jpeg/png/etc.)
 */
async function extractBloodReport(imageBuffer) {
  const processed = await preprocessImage(imageBuffer);
  let text = await runOcr(processed, 6);

  // Pass 1: regex-first on OCR text
  let parsed = extractWithRegex(text);
  let detected = Object.values(parsed).filter(v => v.normalized !== null).length;

  // Pass 2: alias-based fallback
  parsed = parseFieldsFallback(text, parsed);
  detected = Object.values(parsed).filter(v => v.normalized !== null).length;

  // Pass 3: retry with PSM 4 if we got fewer than 5 fields
  if (detected < 5) {
    const text2 = await runOcr(processed, 4);
    const r2 = parseFieldsFallback(text2, extractWithRegex(text2));
    const det2 = Object.values(r2).filter(v => v.normalized !== null).length;
    if (det2 > detected) { text = text2; parsed = r2; }
  }

  return { raw_text: text, parsed };
}

/**
 * Extract from a PDF buffer (digital PDF — no OCR needed, uses text layer)
 */
async function extractBloodReportFromPdf(pdfBuffer) {
  const text = await extractTextFromPdf(pdfBuffer);
  console.log(`📄 PDF text extracted — ${text.length} chars`);

  // PDF text is clean — regex pass is very reliable
  let parsed = extractWithRegex(text);
  // Alias fallback for any missed fields
  parsed = parseFieldsFallback(text, parsed);

  return { raw_text: text, parsed };
}

module.exports = { extractBloodReport, extractBloodReportFromPdf };
