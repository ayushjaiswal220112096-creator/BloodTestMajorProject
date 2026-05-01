// backend/routes/mlpredict.js
const express = require('express');
const router  = express.Router();
const { Client } = require('@gradio/client');

// Cache the client instance
let gradioClient = null;

async function getGradioClient() {
  if (gradioClient) return gradioClient;
  
  const spaceUrl = process.env.HF_SPACE_URL || 'https://anshulnarang23-disease-predictor.hf.space';
  const token = process.env.HF_TOKEN && process.env.HF_TOKEN !== 'your_hf_token_here' 
    ? process.env.HF_TOKEN 
    : undefined;

  console.log(`📡 Connecting to HuggingFace Space: ${spaceUrl}`);
  gradioClient = await Client.connect(spaceUrl, { hf_token: token });
  return gradioClient;
}

// POST /api/mlpredict
// Body: { disease: 'heart'|'anemia'|'diabetes', features: [...] }
router.post('/', async (req, res) => {
  const { disease, features } = req.body;
  if (!disease || !features) return res.status(400).json({ error: 'Missing disease or features' });

  try {
    const client = await getGradioClient();
    
    // Map disease to endpoint name
    const endpointMap = {
      heart:    '/predict_heart',
      anemia:   '/predict_anemia',
      diabetes: '/predict_diabetes'
    };

    const apiName = endpointMap[disease];
    if (!apiName) {
      return res.status(400).json({ error: 'invalid_disease', message: `No ML model for '${disease}'` });
    }

    console.log(`🧬 ML predict [${disease}] using endpoint ${apiName}`);
    console.log(`   Inputs: [${features.join(', ')}]`);

    // Call the Gradio space
    // features is an array, we spread it into the arguments if needed, 
    // but usually gradio/client's predict accepts the data array as a single argument or individual args.
    // Based on recent Gradio JS client, it's: client.predict(api_name, [data])
    const result = await client.predict(apiName, features);
    
    console.log(`   Raw Result:`, JSON.stringify(result.data));

    // Result is usually in result.data which is an array
    let rawPrediction = result.data[0];

    // Normalise result (0 or 1)
    let prediction;
    if (typeof rawPrediction === 'number') {
      prediction = rawPrediction >= 0.5 ? 1 : 0;
    } else if (typeof rawPrediction === 'string') {
      const lower = rawPrediction.toLowerCase();
      // Handle strings like "1", "High Risk", "Positive", "LABEL_1"
      prediction = (lower === '1' || lower.includes('risk') || lower.includes('positive') || lower.includes('1')) ? 1 : 0;
    } else if (typeof rawPrediction === 'boolean') {
      prediction = rawPrediction ? 1 : 0;
    } else {
      prediction = 0;
    }

    return res.json({ success: true, prediction });
  } catch (err) {
    console.error('ML predict error:', err);
    // If the connection failed, reset the client so it tries again next time
    if (err.message.includes('connect') || err.message.includes('fetch')) {
      gradioClient = null;
    }
    return res.status(500).json({ error: 'ml_failed', message: err.message });
  }
});

module.exports = router;
