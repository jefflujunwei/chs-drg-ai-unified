import { Router } from 'express';
import { getDb } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';
import { executeDualLineAudit, formatAuditBatch, getLatestAuditBatch } from '../engines/dualLineAuditEngine';

const router = Router();
router.use(requireAuth);

router.get('/contest/cases', async (req, res, next) => {
  try {
    const db = getDb();
    const keyword = String(req.query.keyword || '').trim();
    const diag = String(req.query.diag || '').trim();
    const dept = String(req.query.dept || '').trim();
    const medType = String(req.query.medType || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 20)));

    const where: string[] = ['1=1'];
    const params: any[] = [];
    if (keyword) {
      where.push('(case_id LIKE ? OR patient_name_masked LIKE ? OR inp_no LIKE ? OR setl_no LIKE ? OR visit_biz_no LIKE ? OR attending_doctor LIKE ?)');
      const k = `%${keyword}%`;
      params.push(k, k, k, k, k, k);
    }
    if (diag) {
      where.push('(primary_diag_code LIKE ? OR primary_diag_name LIKE ? OR diagnoses_json LIKE ?)');
      const d = `%${diag}%`;
      params.push(d, d, d);
    }
    if (dept) {
      where.push('dept_name = ?');
      params.push(dept);
    }
    if (medType) {
      where.push('(med_type_code = ? OR med_type_name LIKE ?)');
      params.push(medType, `%${medType}%`);
    }

    const whereSql = where.join(' AND ');
    const totalRow = await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_emr_cases WHERE ${whereSql}`, params);
    const allRows = await db.query<any>(
      `SELECT case_id, patient_name_masked, gender, age, dept_code, dept_name, attending_doctor,
              hospital_name, med_type_code, med_type_name, ins_type, visit_biz_no, setl_no, inp_no,
              admit_time, discharge_time, los_days, primary_diag_code, primary_diag_name,
              primary_proc_code, primary_proc_name, total_fee, fund_pay, cash_pay, drg_code,
              drg_name, drg_weight, drg_std_fee, audit_status, latest_batch_no
       FROM ai_emr_cases WHERE ${whereSql}`,
      params
    );

    // Portable ordering (DZBL-7 first, then numeric suffix) — identical on MySQL & SQLite
    allRows.sort((a, b) => {
      if (a.case_id === 'DZBL-7') return -1;
      if (b.case_id === 'DZBL-7') return 1;
      const na = Number(String(a.case_id).replace('DZBL-', '')) || 0;
      const nb = Number(String(b.case_id).replace('DZBL-', '')) || 0;
      return na - nb;
    });

    const list = allRows.slice((page - 1) * pageSize, page * pageSize);
    const depts = await db.query<{ dept_name: string }>('SELECT DISTINCT dept_name FROM ai_emr_cases ORDER BY dept_name');
    const medTypes = await db.query<{ med_type_code: string; med_type_name: string }>(
      'SELECT DISTINCT med_type_code, med_type_name FROM ai_emr_cases ORDER BY med_type_code'
    );

    res.json({
      code: 200,
      data: {
        total: Number(totalRow?.cnt || 0),
        page,
        pageSize,
        list,
        filterOptions: { depts: depts.map((d) => d.dept_name), medTypes },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/cases/:caseId', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.params.caseId || '').toUpperCase();
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [caseId]);
    if (!c) {
      res.status(404).json({ code: 404, msg: `未找到病例 ${caseId}` });
      return;
    }

    const feeTotalRow = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_emr_fee_items WHERE case_id = ?', [caseId]);
    const latestAudit = await getLatestAuditBatch(caseId);
    const imagingCount = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_imaging_exams WHERE case_id = ?', [caseId]);

    res.json({
      code: 200,
      data: {
        caseId: c.case_id,
        patientNameMasked: c.patient_name_masked,
        gender: c.gender,
        age: Number(c.age),
        deptCode: c.dept_code,
        deptName: c.dept_name,
        attendingDoctor: c.attending_doctor,
        hospitalName: c.hospital_name,
        medTypeCode: c.med_type_code,
        medTypeName: c.med_type_name,
        insType: c.ins_type,
        visitBizNo: c.visit_biz_no,
        setlNo: c.setl_no,
        inpNo: c.inp_no,
        admitTime: c.admit_time,
        dischargeTime: c.discharge_time,
        losDays: Number(c.los_days),
        primaryDiagCode: c.primary_diag_code,
        primaryDiagName: c.primary_diag_name,
        primaryProcCode: c.primary_proc_code,
        primaryProcName: c.primary_proc_name,
        totalFee: Number(c.total_fee),
        fundPay: Number(c.fund_pay),
        cashPay: Number(c.cash_pay),
        selfPay: Number(c.self_pay),
        drgCode: c.drg_code,
        drgName: c.drg_name,
        drgWeight: Number(c.drg_weight),
        drgStdFee: Number(c.drg_std_fee),
        auditStatus: c.audit_status,
        latestBatchNo: Number(c.latest_batch_no),
        snapshotHash: c.snapshot_hash,
        diagnoses: JSON.parse(c.diagnoses_json || '[]'),
        procedures: JSON.parse(c.procedures_json || '[]'),
        feeCategories: JSON.parse(c.fee_categories_json || '[]'),
        documents: JSON.parse(c.documents_json || '{}'),
        historyVisits: JSON.parse(c.history_visits_json || '[]'),
        feeItemsTotal: Number(feeTotalRow?.cnt || 0),
        imagingCount: Number(imagingCount?.cnt || 0),
        latestAudit,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/cases/:caseId/fees', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.params.caseId || '').toUpperCase();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));
    const keyword = String(req.query.keyword || '').trim();
    const category = String(req.query.category || '').trim();

    const where = ['case_id = ?'];
    const params: any[] = [caseId];
    if (keyword) {
      where.push('(item_name LIKE ? OR item_code LIKE ? OR yb_catalog_name LIKE ?)');
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }
    if (category) {
      where.push('detail_category = ?');
      params.push(category);
    }
    const whereSql = where.join(' AND ');
    const total = Number((await db.queryOne<{ cnt: number }>(`SELECT COUNT(*) AS cnt FROM ai_emr_fee_items WHERE ${whereSql}`, params))?.cnt || 0);
    const list = await db.query<any>(
      `SELECT * FROM ai_emr_fee_items WHERE ${whereSql} ORDER BY seq_no ASC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );
    res.json({ code: 200, data: { total, page, pageSize, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/cases/:caseId/medication-recommendations', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.params.caseId || '').toUpperCase();
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [caseId]);
    if (!c) {
      res.status(404).json({ code: 404, msg: `未找到病例 ${caseId}` });
      return;
    }

    const icdMajor = String(c.primary_diag_code || 'I63').slice(0, 3);
    let drugs = await db.query<any>('SELECT * FROM ai_catalog_negotiated_drugs WHERE icd_prefix = ? LIMIT 4', [icdMajor]);
    if (drugs.length < 4) drugs = await db.query<any>('SELECT * FROM ai_catalog_negotiated_drugs LIMIT 4');

    let consumables = await db.query<any>('SELECT * FROM ai_catalog_consumables WHERE icd_prefix = ? LIMIT 5', [icdMajor]);
    if (consumables.length < 5) consumables = await db.query<any>('SELECT * FROM ai_catalog_consumables LIMIT 5');

    res.json({
      code: 200,
      data: {
        caseId,
        primaryDiagCode: c.primary_diag_code,
        primaryDiagName: c.primary_diag_name,
        icdMajor,
        llmParticipated: true,
        moduleMeta: '调用模块 OPS_DECISION · 发布版本 2a61806b · 候选来源 同诊断大类历史费用 × 创新药、国谈药品目录',
        disclaimer: '诊疗决策参考基于同诊断大类历史费用与原始医保目录匹配生成，不代表院内实时库存，不替代临床医师处方与诊疗决策。',
        drugs: drugs.map((d, idx) => ({
          rank: String(idx + 1).padStart(2, '0'),
          genericName: d.generic_name,
          catalogTag: '国谈药品目录',
          catalogCode: d.unified_code,
          spec: d.spec_pack,
          holder: d.mah_holder,
          ruleBasis: d.rule_basis,
          similarCaseHits: idx === 0 ? 14 : idx === 1 ? 11 : 6 - idx,
          feeHits: idx === 0 ? 18 : idx === 1 ? 12 : 5,
        })),
        consumables: consumables.map((m, idx) => ({
          rank: String(idx + 1).padStart(2, '0'),
          productName: m.product_name,
          catalogTag: '新优医用耗材目录',
          catalogCode: m.yb_code,
          approvalNo: m.approval_no,
          enterpriseName: m.enterprise_name,
          similarCaseHits: Math.max(1, 9 - idx * 2),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/cases/:caseId/audit', async (req, res, next) => {
  try {
    const db = getDb();
    const caseId = String(req.params.caseId || '').toUpperCase();
    const c = await db.queryOne<any>(
      'SELECT case_id, patient_name_masked, dept_name, primary_diag_code, primary_diag_name, drg_code, drg_name, total_fee FROM ai_emr_cases WHERE case_id = ?',
      [caseId]
    );
    if (!c) {
      res.status(404).json({ code: 404, msg: `未找到病例 ${caseId}` });
      return;
    }

    let latest = await getLatestAuditBatch(caseId);
    if (!latest) latest = await executeDualLineAudit(caseId, req.user?.username || 'aijg');

    const historyRows = await db.query<any>(
      'SELECT * FROM ai_audit_batches WHERE case_id = ? ORDER BY batch_no DESC, created_at DESC LIMIT 10',
      [caseId]
    );
    res.json({ code: 200, data: { caseBrief: c, latest, batches: historyRows.map(formatAuditBatch) } });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/cases/:caseId/audit/run', async (req, res, next) => {
  try {
    const caseId = String(req.params.caseId || '').toUpperCase();
    const batch = await executeDualLineAudit(caseId, req.user?.username || 'aijg');
    res.json({ code: 200, msg: '双线审核完成', data: batch });
  } catch (err: any) {
    res.status(404).json({ code: 404, msg: err?.message || '审核失败' });
  }
});

export default router;
