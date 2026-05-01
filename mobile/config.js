// ─── CONFIGURATION ───────────────────────────────────────────────────────────
const IS_PROD = false; // Set to true when you deploy to Render

const LOCAL_IP    = '192.168.1.16';
const PROD_URL    = 'https://your-hemascope-backend.onrender.com'; // Replace after Step 2 of guide

const BACKEND_URL = IS_PROD ? PROD_URL : `http://${LOCAL_IP}:5000`;

export const API_BASE = `${BACKEND_URL}/api`;
// ─────────────────────────────────────────────────────────────────────────────
