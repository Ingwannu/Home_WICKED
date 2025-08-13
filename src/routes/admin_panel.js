import express from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, requireAdmin, (req, res) => {
  res.render('admin_panel', { user: req.user });
});

export default router;