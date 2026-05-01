// mobile/config/mlModels.js
// ─── ML Model Feature Definitions ─────────────────────────────────────────────
// Feature ORDER in each array = exact order sent to the HuggingFace Gradio API
//
// source:
//   'profile:age'  → calculated from user's date of birth
//   'ocr:FieldKey' → from blood report OCR parsed data
//   'user'         → must be entered manually by user
// ──────────────────────────────────────────────────────────────────────────────

export const ML_MODELS = {

  // ── Heart Disease (13 features — Cleveland dataset order) ──────────────────
  heart: {
    id: 'heart', name: 'Heart Disease', icon: '❤️', color: '#EF5350',
    description: 'Predict cardiovascular disease risk using clinical parameters.',
    features: [
      { key: 'age',      label: 'Age',                          source: 'profile:age', type: 'number',  readOnly: true },
      { key: 'sex',      label: 'Sex',                          source: 'user',        type: 'select',  options: [{ label: 'Male', value: 1 }, { label: 'Female', value: 0 }] },
      { key: 'cp',       label: 'Chest Pain Type',              source: 'user',        type: 'select',  options: [{ label: 'Typical Angina', value: 0 }, { label: 'Atypical Angina', value: 1 }, { label: 'Non-Anginal Pain', value: 2 }, { label: 'Asymptomatic', value: 3 }] },
      { key: 'trestbps', label: 'Resting Blood Pressure (mmHg)',source: 'user',        type: 'number',  placeholder: 'e.g. 120' },
      { key: 'chol',     label: 'Serum Cholesterol (mg/dL)',    source: 'user',        type: 'number',  placeholder: 'e.g. 200' },
      { key: 'fbs',      label: 'Fasting Blood Sugar > 120 mg/dL', source: 'user',   type: 'select',  options: [{ label: 'Yes', value: 1 }, { label: 'No', value: 0 }] },
      { key: 'restecg',  label: 'Resting ECG Results',          source: 'user',        type: 'select',  options: [{ label: 'Normal', value: 0 }, { label: 'ST-T Abnormality', value: 1 }, { label: 'LV Hypertrophy', value: 2 }] },
      { key: 'thalach',  label: 'Maximum Heart Rate Achieved',  source: 'user',        type: 'number',  placeholder: 'e.g. 150' },
      { key: 'exang',    label: 'Exercise-Induced Angina',      source: 'user',        type: 'select',  options: [{ label: 'Yes', value: 1 }, { label: 'No', value: 0 }] },
      { key: 'oldpeak',  label: 'ST Depression (Oldpeak)',      source: 'user',        type: 'number',  placeholder: 'e.g. 1.0' },
      { key: 'slope',    label: 'Slope of ST Segment',          source: 'user',        type: 'select',  options: [{ label: 'Upsloping', value: 0 }, { label: 'Flat', value: 1 }, { label: 'Downsloping', value: 2 }] },
      { key: 'ca',       label: 'Major Vessels Coloured (0–3)', source: 'user',        type: 'select',  options: [{ label: '0', value: 0 }, { label: '1', value: 1 }, { label: '2', value: 2 }, { label: '3', value: 3 }] },
      { key: 'thal',     label: 'Thalassemia Type',             source: 'user',        type: 'select',  options: [{ label: 'Normal', value: 1 }, { label: 'Fixed Defect', value: 2 }, { label: 'Reversible Defect', value: 3 }] },
    ],
  },

  // ── Anemia (5 features — Gender + 4 CBC indices) ───────────────────────────
  anemia: {
    id: 'anemia', name: 'Anemia', icon: '🩸', color: '#42A5F5',
    description: 'Predict anemia risk directly from your CBC blood report values.',
    features: [
      { key: 'Gender',     label: 'Gender',           source: 'user',         type: 'select', options: [{ label: 'Male', value: 0 }, { label: 'Female', value: 1 }] },
      { key: 'Hemoglobin', label: 'Hemoglobin (g/dL)', source: 'ocr:Haemoglobin', type: 'number', placeholder: 'e.g. 14.5' },
      { key: 'MCH',        label: 'MCH (pg)',          source: 'ocr:MCH',      type: 'number', placeholder: 'e.g. 28' },
      { key: 'MCHC',       label: 'MCHC (g/dL)',       source: 'ocr:MCHC',    type: 'number', placeholder: 'e.g. 33' },
      { key: 'MCV',        label: 'MCV (fL)',           source: 'ocr:MCV',     type: 'number', placeholder: 'e.g. 85' },
    ],
  },

  // ── Diabetes (9 features — Metabolic panel, NOT Pima dataset) ──────────────
  // Model expects: Age, Gender, BMI, Chol, TG, HDL, LDL, Cr, BUN
  diabetes: {
    id: 'diabetes', name: 'Diabetes', icon: '🍬', color: '#FF8F00',
    description: 'Predict Type 2 diabetes risk using metabolic blood panel values.',
    features: [
      { key: 'Age',    label: 'Age',                      source: 'profile:age', type: 'number', readOnly: true },
      { key: 'Gender', label: 'Gender',                   source: 'user',        type: 'select', options: [{ label: 'Male', value: 1 }, { label: 'Female', value: 0 }] },
      { key: 'BMI',    label: 'BMI (kg/m²)',              source: 'user',        type: 'number', placeholder: 'e.g. 22.5' },
      { key: 'Chol',   label: 'Total Cholesterol (mg/dL)',source: 'user',        type: 'number', placeholder: 'e.g. 180' },
      { key: 'TG',     label: 'Triglycerides (mg/dL)',    source: 'user',        type: 'number', placeholder: 'e.g. 150' },
      { key: 'HDL',    label: 'HDL Cholesterol (mg/dL)',  source: 'user',        type: 'number', placeholder: 'e.g. 50' },
      { key: 'LDL',    label: 'LDL Cholesterol (mg/dL)',  source: 'user',        type: 'number', placeholder: 'e.g. 100' },
      { key: 'Cr',     label: 'Creatinine (mg/dL)',       source: 'user',        type: 'number', placeholder: 'e.g. 0.9' },
      { key: 'BUN',    label: 'Blood Urea Nitrogen (mg/dL)', source: 'user',     type: 'number', placeholder: 'e.g. 15' },
    ],
  },

};
