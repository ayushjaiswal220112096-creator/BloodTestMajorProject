// backend/routes/auth.js
const express   = require('express');
const bcrypt    = require('bcryptjs');
const jwt       = require('jsonwebtoken');
const User      = require('../models/User');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/check-username
router.post('/check-username', async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ error: 'Username required' });
  const exists = await User.findOne({ username: username.toLowerCase().trim() });
  return res.json({ available: !exists });
});

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const { fullName, dateOfBirth, city, username, password } = req.body;
    if (!fullName || !dateOfBirth || !city || !username || !password)
      return res.status(400).json({ error: 'All fields are required' });

    const uname = username.toLowerCase().trim();
    if (await User.findOne({ username: uname }))
      return res.status(409).json({ error: 'Username already taken' });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ fullName, dateOfBirth, city, username: uname, passwordHash });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
    return res.json({
      success: true, token,
      user: { id: user._id, fullName: user.fullName, username: user.username, city: user.city, dateOfBirth: user.dateOfBirth },
    });
  } catch (err) { return res.status(500).json({ error: err.message }); }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ username: username?.toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      return res.status(401).json({ error: 'Invalid username or password' });

    const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
    return res.json({
      success: true, token,
      user: { id: user._id, fullName: user.fullName, username: user.username, city: user.city, dateOfBirth: user.dateOfBirth },
    });
  } catch (err) { return res.status(500).json({ error: err.message }); }
});

// POST /api/auth/verify-identity  (forgot-password step 1)
router.post('/verify-identity', async (req, res) => {
  try {
    const { username, dateOfBirth, city } = req.body;
    const user = await User.findOne({ username: username?.toLowerCase().trim() });
    if (!user) return res.status(404).json({ error: 'Username not found' });
    if (user.dateOfBirth !== dateOfBirth || user.city.toLowerCase() !== city?.toLowerCase().trim())
      return res.status(401).json({ error: 'Details do not match our records' });

    const resetToken = jwt.sign({ userId: user._id, purpose: 'reset' }, JWT_SECRET, { expiresIn: '15m' });
    return res.json({ success: true, resetToken });
  } catch (err) { return res.status(500).json({ error: err.message }); }
});

// POST /api/auth/reset-password  (forgot-password step 2)
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6)
      return res.status(400).json({ error: 'Password must be at least 6 characters' });

    const decoded = jwt.verify(resetToken, JWT_SECRET);
    if (decoded.purpose !== 'reset') return res.status(401).json({ error: 'Invalid reset token' });

    await User.findByIdAndUpdate(decoded.userId, { passwordHash: await bcrypt.hash(newPassword, 10) });
    return res.json({ success: true, message: 'Password reset successfully' });
  } catch { return res.status(401).json({ error: 'Reset link expired. Please try again.' }); }
});

module.exports = router;
