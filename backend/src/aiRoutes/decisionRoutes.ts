import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();
router.use(requireAuth);

router.get('/contest/decision/summary', async (_req, res, next) => {
  try {
    const db = getDb();
    const innovation = Number((await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_catalog_innovation_drugs'))?.cnt || 0);
    const consumable = Number((await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_catalog_consumables'))?.cnt || 0);
    const negotiated = Number((await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_catalog_negotiated_drugs'))?.cnt || 0);
    res.json({ code: 200, data: { innovation, consumable, negotiated } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/decision/innovation', async (req, res, next) => {
  try {
    const db = getDb();
    const { keyword = '', code = '', name = '', enterprise = '' } = req.query as Record<string, string>;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 15)));
    const where = ['1=1'];
    const params: any[] = [];
    if (keyword.trim()) {
      where.push('(drug_code LIKE ? OR generic_name LIKE ? OR manufacturer LIKE ? OR spec_pack LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (code.trim()) { where.push('drug_code LIKE ?'); params.push(`%${code}%`); }
    if (name.trim()) { where.push('generic_name LIKE ?'); params.push(`%${name}%`); }
    if (enterprise.trim()) { where.push('manufacturer LIKE ?'); params.push(`%${enterprise}%`); }
    const sqlWhere = where.join(' AND ');
    const total = Number((await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_catalog_innovation_drugs WHERE ${sqlWhere}`, params))?.cnt || 0);
    const list = await db.query<any>(`SELECT * FROM ai_catalog_innovation_drugs WHERE ${sqlWhere} ORDER BY seq_no ASC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json({ code: 200, data: { total, page, pageSize, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/decision/consumable', async (req, res, next) => {
  try {
    const db = getDb();
    const { keyword = '', code = '', name = '', enterprise = '' } = req.query as Record<string, string>;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 15)));
    const where = ['1=1'];
    const params: any[] = [];
    if (keyword.trim()) {
      where.push('(yb_code LIKE ? OR product_name LIKE ? OR approval_no LIKE ? OR enterprise_name LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (code.trim()) { where.push('yb_code LIKE ?'); params.push(`%${code}%`); }
    if (name.trim()) { where.push('product_name LIKE ?'); params.push(`%${name}%`); }
    if (enterprise.trim()) { where.push('enterprise_name LIKE ?'); params.push(`%${enterprise}%`); }
    const sqlWhere = where.join(' AND ');
    const total = Number((await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_catalog_consumables WHERE ${sqlWhere}`, params))?.cnt || 0);
    const list = await db.query<any>(`SELECT * FROM ai_catalog_consumables WHERE ${sqlWhere} ORDER BY seq_no ASC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json({ code: 200, data: { total, page, pageSize, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/decision/negotiated', async (req, res, next) => {
  try {
    const db = getDb();
    const { keyword = '', code = '', name = '', enterprise = '', status = '', catalogRaw = '' } = req.query as Record<string, string>;
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 15)));
    const where = ['1=1'];
    const params: any[] = [];
    if (keyword.trim()) {
      where.push('(unified_code LIKE ? OR generic_name LIKE ? OR mah_holder LIKE ? OR rule_basis LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (code.trim()) { where.push('unified_code LIKE ?'); params.push(`%${code}%`); }
    if (name.trim()) { where.push('generic_name LIKE ?'); params.push(`%${name}%`); }
    if (enterprise.trim()) { where.push('mah_holder LIKE ?'); params.push(`%${enterprise}%`); }
    if (status.trim()) { where.push('purchase_status = ?'); params.push(status.trim()); }
    if (catalogRaw.trim()) { where.push('catalog_raw LIKE ?'); params.push(`%${catalogRaw}%`); }
    const sqlWhere = where.join(' AND ');
    const total = Number((await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_catalog_negotiated_drugs WHERE ${sqlWhere}`, params))?.cnt || 0);
    const list = await db.query<any>(`SELECT * FROM ai_catalog_negotiated_drugs WHERE ${sqlWhere} ORDER BY id ASC LIMIT ? OFFSET ?`, [...params, pageSize, (page - 1) * pageSize]);
    res.json({ code: 200, data: { total, page, pageSize, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/images', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.query.caseId || '').trim().toUpperCase();
    const scope = String(req.query.scope || '').trim();
    const keyword = String(req.query.keyword || '').trim();
    const where = ['1=1'];
    const params: any[] = [];
    if (caseId) { where.push('case_id = ?'); params.push(caseId); }
    if (scope && scope !== 'ALL') { where.push('scope_type = ?'); params.push(scope); }
    if (keyword) {
      where.push('(body_part LIKE ? OR modality LIKE ? OR report_summary LIKE ? OR case_id LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    const exams = (await db.query<any>(`SELECT * FROM ai_imaging_exams WHERE ${where.join(' AND ')} ORDER BY exam_time DESC`, params)).map((e) => ({
      ...e,
      series: JSON.parse(e.series_json || '[]'),
    }));
    const logs = await db.query<any>(
      caseId
        ? 'SELECT * FROM ai_imaging_access_logs WHERE case_id = ? ORDER BY created_at DESC LIMIT 20'
        : 'SELECT * FROM ai_imaging_access_logs ORDER BY created_at DESC LIMIT 20',
      caseId ? [caseId] : []
    );
    res.json({ code: 200, data: { exams, logs } });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/images/access-log', async (req, res, next) => {
  try {
    const db = getDb();
    const { examId, caseId, action } = req.body || {};
    await db.execute(
      'INSERT INTO ai_imaging_access_logs (id, exam_id, case_id, operator, action, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [`IMGLOG_${uuid().slice(0, 8)}`, examId || '', caseId || 'DZBL-7', req.user?.username || 'aijg', action || '调阅影像对比', nowStr()]
    );
    const logs = await db.query<any>('SELECT * FROM ai_imaging_access_logs ORDER BY created_at DESC LIMIT 20');
    res.json({ code: 200, data: logs });
  } catch (err) {
    next(err);
  }
});

export default router;
