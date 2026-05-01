function parseLabValues(text) {
  const lines = text.split('\n').map(l=>l.trim()).filter(Boolean);
  const results = {};

  const tests = [
    'hemoglobin','hba1c','wbc','rbc','platelet','platelets','hematocrit',
    'mcv','mch','mchc','glucose','cholesterol','hdl','ldl','triglycerides',
    'urea','creatinine','sgpt','sgot','alt','ast','rbs'
  ];
  const testRegex = new RegExp(`(${tests.join('|')})`, 'i');

  const valueRegex = /([<>]?\s?\d{1,3}(?:[,\d]*)(?:\.\d+)?(?:\s*[a-zA-Z%\/µμ\u00B5]*)?)/;

  for (const line of lines) {
    let parts = line.split(/[:\-]{1,2}/);
    if (parts.length === 1) parts = line.split(/\s{2,}/);
    const left = parts[0].trim();
    const right = (parts[1] || parts.slice(1).join(' ')).trim();

    const rightMatch = right.match(valueRegex);
    if (rightMatch && left.length > 0 && left.length < 40) {
      results[toTitleCase(left)] = rightMatch[1].trim();
      continue;
    }

    const tn = line.match(testRegex);
    if (tn) {
      const val = line.replace(tn[0], '').trim();
      const m = val.match(valueRegex);
      if (m) results[toTitleCase(tn[0])] = m[1].trim();
    }
  }

  return results;
}

function toTitleCase(s) {
  return s.replace(/\w\S*/g, t => t.charAt(0).toUpperCase() + t.substr(1).toLowerCase());
}

module.exports = { parseLabValues };
