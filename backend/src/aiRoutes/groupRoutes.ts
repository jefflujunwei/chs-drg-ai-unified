import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';

const router = Router();
router.use(requireAuth);

router.get('/dga/groups', async (req, res, next) => {
  try {
    const db = getDb();
    const keyword = String(req.query.keyword || '').trim();
    const status = String(req.query.status || '').trim();
    const where = ['1=1'];
    const params: any[] = [];
    if (keyword) {
      where.push('(group_code LIKE ? OR group_name LIKE ? OR adrg_code LIKE ? OR mdc_name LIKE ? OR description LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (status === '1' || status === '0') { where.push('status = ?'); params.push(Number(status)); }
    const rows = await db.query<any>(
      `SELECT g.*,
        (SELECT COUNT(*) FROM ai_adrg_codings c WHERE c.group_id = g.id) AS coding_count,
        (SELECT COUNT(*) FROM ai_adrg_rules r WHERE r.group_id = g.id) AS rule_count
       FROM ai_adrg_groups g WHERE ${where.join(' AND ')} ORDER BY g.sort_order ASC, g.id ASC`,
      params
    );
    res.json({ code: 200, data: rows });
  } catch (err) {
    next(err);
  }
});

router.post('/dga/groups', async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    if (!b.group_code || !b.group_name || !b.adrg_code) {
      res.status(400).json({ code: 400, msg: '病组编码、病组名称、ADRG编码为必填项' });
      return;
    }
    const id = `ADRG_${uuid().slice(0, 8).toUpperCase()}`;
    await db.execute(
      `INSERT INTO ai_adrg_groups (id, group_code, group_name, adrg_code, audit_profile, status, mdc_name, description, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, String(b.group_code).trim(), String(b.group_name).trim(), String(b.adrg_code).trim(), String(b.audit_profile || '通用骨架'), b.status === 0 || b.status === false ? 0 : 1, String(b.mdc_name || ''), String(b.description || ''), Number(b.sort_order || 10), nowStr()]
    );
    res.json({ code: 200, msg: '新增审核病组成功', data: { id } });
  } catch (err: any) {
    res.status(400).json({ code: 400, msg: `保存失败：${err?.message || '编码重复'}` });
  }
});

router.put('/dga/groups/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    await db.execute(
      `UPDATE ai_adrg_groups SET group_code = ?, group_name = ?, adrg_code = ?, audit_profile = ?, status = ?, mdc_name = ?, description = ?, sort_order = ?, updated_at = ? WHERE id = ?`,
      [String(b.group_code || '').trim(), String(b.group_name || '').trim(), String(b.adrg_code || '').trim(), String(b.audit_profile || '通用骨架'), b.status === 0 || b.status === false ? 0 : 1, String(b.mdc_name || ''), String(b.description || ''), Number(b.sort_order || 1), nowStr(), req.params.id]
    );
    res.json({ code: 200, msg: '审核病组已更新' });
  } catch (err) {
    next(err);
  }
});

router.delete('/dga/groups/:id', async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('DELETE FROM ai_adrg_codings WHERE group_id = ?', [req.params.id]);
    await db.execute('DELETE FROM ai_adrg_rules WHERE group_id = ?', [req.params.id]);
    await db.execute('DELETE FROM ai_adrg_groups WHERE id = ?', [req.params.id]);
    res.json({ code: 200, msg: '已删除审核病组' });
  } catch (err) {
    next(err);
  }
});

router.get('/dga/groups/:id/detail', async (req, res, next) => {
  try {
    const db = getDb();
    const group = await db.queryOne<any>('SELECT * FROM ai_adrg_groups WHERE id = ?', [req.params.id]);
    if (!group) { res.status(404).json({ code: 404, msg: '病组不存在' }); return; }
    const codings = await db.query<any>('SELECT * FROM ai_adrg_codings WHERE group_id = ? ORDER BY id ASC', [req.params.id]);
    const rules = await db.query<any>('SELECT * FROM ai_adrg_rules WHERE group_id = ? ORDER BY id ASC', [req.params.id]);
    res.json({ code: 200, data: { group, codings, rules } });
  } catch (err) {
    next(err);
  }
});

router.post('/dga/groups/:id/codings', async (req, res, next) => {
  try {
    const db = getDb();
    const { coding_type = '主诊断', code, name, is_required = 0, remark = '' } = req.body || {};
    if (!code || !name) { res.status(400).json({ code: 400, msg: '编码与名称不能为空' }); return; }
    await db.execute(
      'INSERT INTO ai_adrg_codings (id, group_id, coding_type, code, name, is_required, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [`COD_${uuid().slice(0, 8)}`, req.params.id, coding_type, String(code).trim(), String(name).trim(), is_required ? 1 : 0, String(remark)]
    );
    res.json({ code: 200, msg: '编码配置已添加' });
  } catch (err) {
    next(err);
  }
});

router.delete('/dga/codings/:codingId', async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('DELETE FROM ai_adrg_codings WHERE id = ?', [req.params.codingId]);
    res.json({ code: 200, msg: '编码配置已移除' });
  } catch (err) {
    next(err);
  }
});

router.post('/dga/groups/:id/rules', async (req, res, next) => {
  try {
    const db = getDb();
    const { rule_code, rule_name, track_type = '医保合规审核', severity = '中严重度', condition_desc = '', action_tip = '' } = req.body || {};
    if (!rule_name) { res.status(400).json({ code: 400, msg: '规则名称不能为空' }); return; }
    await db.execute(
      'INSERT INTO ai_adrg_rules (id, group_id, rule_code, rule_name, track_type, severity, condition_desc, action_tip, enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)',
      [`RUL_${uuid().slice(0, 8)}`, req.params.id, rule_code || `R-${Date.now().toString().slice(-4)}`, rule_name, track_type, severity, condition_desc, action_tip]
    );
    res.json({ code: 200, msg: '审核规则已添加' });
  } catch (err) {
    next(err);
  }
});

router.delete('/dga/rules/:ruleId', async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('DELETE FROM ai_adrg_rules WHERE id = ?', [req.params.ruleId]);
    res.json({ code: 200, msg: '审核规则已移除' });
  } catch (err) {
    next(err);
  }
});

export default router;
