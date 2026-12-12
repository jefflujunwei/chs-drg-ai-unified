import { Router } from 'express';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';
import { runDrgPregroup } from '../engines/drgPregroupEngine';

const router = Router();
router.use(requireAuth);

async function loadSessionDetail(sessionId: string) {
  const db = getDb();
  const session = await db.queryOne<any>('SELECT * FROM ai_pregroup_sessions WHERE session_id = ?', [sessionId]);
  if (!session) return null;

  const versions = await db.query<any>(
    'SELECT * FROM ai_pregroup_versions WHERE session_id = ? ORDER BY version_no DESC',
    [sessionId]
  );
  const caseRow = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [session.case_id]);

  return {
    sessionId: session.session_id,
    title: session.title,
    caseId: session.case_id,
    ruleSet: session.rule_set,
    icdVersion: session.icd_version,
    yearTag: session.year_tag,
    dictHash: session.dict_hash,
    currentVersion: Number(session.current_version),
    activeDrgCode: session.active_drg_code,
    activeDrgName: session.active_drg_name,
    activeWeight: Number(session.active_weight),
    messages: JSON.parse(session.messages_json || '[]'),
    updatedAt: session.updated_at,
    caseOptions: caseRow
      ? {
          diagnoses: JSON.parse(caseRow.diagnoses_json || '[]'),
          procedures: JSON.parse(caseRow.procedures_json || '[]'),
          patientNameMasked: caseRow.patient_name_masked,
          deptName: caseRow.dept_name,
          totalFee: Number(caseRow.total_fee),
          losDays: Number(caseRow.los_days),
        }
      : { diagnoses: [], procedures: [] },
    versions: versions.map((v) => ({
      versionNo: Number(v.version_no),
      changeNote: v.change_note,
      primaryDiagCode: v.primary_diag_code,
      primaryDiagName: v.primary_diag_name,
      primaryProcCode: v.primary_proc_code,
      primaryProcName: v.primary_proc_name,
      mdcCode: v.mdc_code,
      mdcName: v.mdc_name,
      adrgCode: v.adrg_code,
      adrgName: v.adrg_name,
      drgCode: v.drg_code,
      drgName: v.drg_name,
      groupStatus: v.group_status,
      weight: Number(v.weight),
      avgFee: Number(v.avg_fee),
      histCases: Number(v.hist_cases),
      avgLos: Number(v.avg_los),
      elapsedSec: Number(v.elapsed_sec),
      stageCount: Number(v.stage_count),
      trace: JSON.parse(v.trace_json || '[]'),
      alternatives: JSON.parse(v.alternatives_json || '[]'),
      createdAt: v.created_at,
    })),
  };
}

router.get('/contest/pregroup/sessions', async (_req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>(
      'SELECT session_id, title, case_id, current_version, active_drg_code, active_drg_name, active_weight, updated_at FROM ai_pregroup_sessions ORDER BY updated_at DESC'
    );
    res.json({ code: 200, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/pregroup/sessions/:sessionId', async (req, res, next) => {
  try {
    const detail = await loadSessionDetail(req.params.sessionId);
    if (!detail) {
      res.status(404).json({ code: 404, msg: '预分组会话不存在' });
      return;
    }
    res.json({ code: 200, data: detail });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/pregroup/sessions', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.body?.caseId || 'DZBL-7').toUpperCase();
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [caseId]);
    if (!c) {
      res.status(404).json({ code: 404, msg: `病例 ${caseId} 不存在` });
      return;
    }

    const pg = runDrgPregroup({
      caseId: c.case_id,
      primaryDiagCode: c.primary_diag_code,
      primaryDiagName: c.primary_diag_name,
      primaryProcCode: c.primary_proc_code,
      primaryProcName: c.primary_proc_name,
      diagnoses: JSON.parse(c.diagnoses_json || '[]'),
      procedures: JSON.parse(c.procedures_json || '[]'),
    });

    const sessionId = `PG-${caseId}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = nowStr();
    const messages = [{ role: 'assistant', content: `已载入 ${caseId}（${c.primary_diag_name}）结构化数据并按上海 2025 DRG 2.0 规则库完成预分组：**${pg.drgCode}（${pg.drgName}）**，权重 **${pg.weight}**。`, time: now }];

    await db.execute(
      `INSERT INTO ai_pregroup_sessions (session_id, title, case_id, rule_set, icd_version, year_tag, dict_hash, current_version, active_drg_code, active_drg_name, active_weight, messages_json, updated_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
      [sessionId, `${caseId} · ${c.primary_diag_name}`, caseId, pg.ruleSet, pg.icdVersion, pg.yearTag, pg.dictHash, pg.drgCode, pg.drgName, pg.weight, JSON.stringify(messages), now, now]
    );

    await db.execute(
      `INSERT INTO ai_pregroup_versions (id, session_id, version_no, change_note, primary_diag_code, primary_diag_name, primary_proc_code, primary_proc_name, mdc_code, mdc_name, adrg_code, adrg_name, drg_code, drg_name, group_status, weight, avg_fee, hist_cases, avg_los, elapsed_sec, stage_count, trace_json, alternatives_json, created_at)
       VALUES (?, ?, 1, '病例工作台结构化事实初始化', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`PGV_${uuid().slice(0, 8)}`, sessionId, pg.primaryDiagCode, pg.primaryDiagName, pg.primaryProcCode, pg.primaryProcName, pg.mdcCode, pg.mdcName, pg.adrgCode, pg.adrgName, pg.drgCode, pg.drgName, pg.groupStatus, pg.weight, pg.avgFee, pg.histCases, pg.avgLos, pg.elapsedSec, pg.stageCount, JSON.stringify(pg.trace), JSON.stringify(pg.alternatives), now]
    );

    res.json({ code: 200, data: await loadSessionDetail(sessionId) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/pregroup/sessions/:sessionId/regroup', async (req, res, next) => {
  try {
    const db = getDb();
    const { sessionId } = req.params;
    const session = await db.queryOne<any>('SELECT * FROM ai_pregroup_sessions WHERE session_id = ?', [sessionId]);
    if (!session) {
      res.status(404).json({ code: 404, msg: '会话不存在' });
      return;
    }

    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [session.case_id]);
    const diags: any[] = c ? JSON.parse(c.diagnoses_json || '[]') : [];
    const procs: any[] = c ? JSON.parse(c.procedures_json || '[]') : [];
    const nextDiagCode = String(req.body?.primaryDiagCode ?? c?.primary_diag_code ?? '');
    const nextProcCode = String(req.body?.primaryProcCode ?? '');
    const diagObj = diags.find((d) => d.code === nextDiagCode) || { code: nextDiagCode, name: nextDiagCode };
    const procObj = procs.find((p) => p.code === nextProcCode) || { code: nextProcCode, name: nextProcCode || '无主要手术' };
    const changeNote = String(req.body?.changeNote || `调整主项：主诊断 ${diagObj.code} / 主手术 ${procObj.code || '无'}`);

    const pg = runDrgPregroup({
      caseId: session.case_id,
      primaryDiagCode: diagObj.code,
      primaryDiagName: diagObj.name,
      primaryProcCode: procObj.code,
      primaryProcName: procObj.name,
      diagnoses: diags,
      procedures: procs,
    });

    const nextVer = Number(session.current_version || 1) + 1;
    const now = nowStr();
    const msgs = JSON.parse(session.messages_json || '[]');
    msgs.push({ role: 'user', content: changeNote, time: now });
    msgs.push({ role: 'assistant', content: `已生成版本 **V${nextVer}** 确定性预分组：**${pg.drgCode}（${pg.drgName}）**｜ 相对权重 **${pg.weight}** ｜ 标准均费 **¥${pg.avgFee.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}**。`, time: now });

    await db.execute(
      `INSERT INTO ai_pregroup_versions (id, session_id, version_no, change_note, primary_diag_code, primary_diag_name, primary_proc_code, primary_proc_name, mdc_code, mdc_name, adrg_code, adrg_name, drg_code, drg_name, group_status, weight, avg_fee, hist_cases, avg_los, elapsed_sec, stage_count, trace_json, alternatives_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [`PGV_${uuid().slice(0, 8)}`, sessionId, nextVer, changeNote, pg.primaryDiagCode, pg.primaryDiagName, pg.primaryProcCode, pg.primaryProcName, pg.mdcCode, pg.mdcName, pg.adrgCode, pg.adrgName, pg.drgCode, pg.drgName, pg.groupStatus, pg.weight, pg.avgFee, pg.histCases, pg.avgLos, pg.elapsedSec, pg.stageCount, JSON.stringify(pg.trace), JSON.stringify(pg.alternatives), now]
    );

    await db.execute(
      `UPDATE ai_pregroup_sessions SET current_version = ?, active_drg_code = ?, active_drg_name = ?, active_weight = ?, messages_json = ?, updated_at = ? WHERE session_id = ?`,
      [nextVer, pg.drgCode, pg.drgName, pg.weight, JSON.stringify(msgs), now, sessionId]
    );

    res.json({ code: 200, data: await loadSessionDetail(sessionId) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/pregroup/sessions/:sessionId/chat', async (req, res, next) => {
  try {
    const db = getDb();
    const { sessionId } = req.params;
    const text = String(req.body?.message || '').trim();
    const session = await db.queryOne<any>('SELECT * FROM ai_pregroup_sessions WHERE session_id = ?', [sessionId]);
    if (!session) {
      res.status(404).json({ code: 404, msg: '会话不存在' });
      return;
    }

    const now = nowStr();
    const msgs = JSON.parse(session.messages_json || '[]');
    msgs.push({ role: 'user', content: text, time: now });
    const answer = `当前版本 V${session.current_version} 确定性入组 **${session.active_drg_code}（${session.active_drg_name}）**，相对权重 **${session.active_weight}**。如需对比主诊断或主手术切换效果，请点击上方替代方案或在右侧「调整主项」重新推演。`;
    msgs.push({ role: 'assistant', content: answer, time: now });

    await db.execute('UPDATE ai_pregroup_sessions SET messages_json = ?, updated_at = ? WHERE session_id = ?', [JSON.stringify(msgs), now, sessionId]);
    res.json({ code: 200, data: await loadSessionDetail(sessionId) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/pregroup/quick', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.body?.caseId || 'DZBL-7').toUpperCase();
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [caseId]);
    if (!c) {
      res.status(404).json({ code: 404, msg: `病例 ${caseId} 不存在` });
      return;
    }
    const diags = JSON.parse(c.diagnoses_json || '[]');
    const procs = JSON.parse(c.procedures_json || '[]');
    const dCode = req.body?.primaryDiagCode ?? c.primary_diag_code;
    const pCode = req.body?.primaryProcCode !== undefined ? req.body.primaryProcCode : c.primary_proc_code;
    const dObj = diags.find((d: any) => d.code === dCode) || { code: dCode, name: c.primary_diag_name };
    const pObj = procs.find((p: any) => p.code === pCode) || { code: pCode, name: pCode || '无主要手术' };

    const result = runDrgPregroup({
      caseId: c.case_id,
      primaryDiagCode: dObj.code,
      primaryDiagName: dObj.name,
      primaryProcCode: pObj.code,
      primaryProcName: pObj.name,
      diagnoses: diags,
      procedures: procs,
    });
    res.json({ code: 200, data: { caseId: c.case_id, patientNameMasked: c.patient_name_masked, deptName: c.dept_name, totalFee: Number(c.total_fee), diagnoses: diags, procedures: procs, result } });
  } catch (err) {
    next(err);
  }
});

export default router;
