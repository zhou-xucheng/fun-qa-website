import { Router } from 'express';
import { getDB } from '../db.js';
const router = Router();

router.get('/', (req, res) => {
  const db = getDB();
  res.json({ success: true, data: db.getCategories() });
});

router.get('/:slug', (req, res) => {
  const db = getDB();
  const cat = db.getCategory(req.params.slug);
  if (!cat) return res.status(404).json({ success: false, message: '分类不存在' });
  res.json({ success: true, data: cat });
});

export default router;
