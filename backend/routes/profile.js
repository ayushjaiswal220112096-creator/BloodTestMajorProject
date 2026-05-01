// backend/routes/profile.js
const express  = require('express');
const bcrypt   = require('bcryptjs');
const User     = require('../models/User');
const Scan     = require('../models/Scan');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// GET /api/profile
router.get('/', authMiddleware, async (req, res) => {
  const user = await User.findById(req.userId).select('-passwordHash');
  if (!user) return res.status(404).json({ error: 'User not found' });
  const dob = new Date(user.dateOfBirth);
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return res.json({ success: true, user: { ...user.toObject(), age } });
});

// PUT /api/profile  (city only)
router.put('/', authMiddleware, async (req, res) => {
  const { city } = req.body;
  if (!city?.trim()) return res.status(400).json({ error: 'City required' });
  const user = await User.findByIdAndUpdate(req.userId, { city: city.trim() }, { new: true }).select('-passwordHash');
  return res.json({ success: true, user });
});

// PUT /api/profile/password  (from profile screen — needs current password)
router.put('/password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6)
    return res.status(400).json({ error: 'New password must be at least 6 characters' });

  const user = await User.findById(req.userId);
  if (!(await bcrypt.compare(currentPassword, user.passwordHash)))
    return res.status(401).json({ error: 'Current password is incorrect' });

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();
  return res.json({ success: true });
});

// GET /api/profile/history
router.get('/history', authMiddleware, async (req, res) => {
  const scans = await Scan.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(20);
  return res.json({ success: true, scans });
});

// DELETE /api/profile/history
router.delete('/history', authMiddleware, async (req, res) => {
  const { deletedCount } = await Scan.deleteMany({ userId: req.userId });
  return res.json({ success: true, deletedCount });
});

module.exports = router;
