import { Router } from 'express';
import fs from 'fs';
import crypto from 'crypto';
import { getDb, nowStr } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';
import { REPORT_PRESETS } from '../db/aiSeedData';
import { generateReportPdfFile, ReportPdfPayload } from '../engines/pdfReportEngine';
import { getLatestAuditBatch } from '../engines/dualLineAuditEngine';

const router = Router();
router.use(requireAuth);

router.get('/contest/reports/presets', async (_req, res, next) => {
  try {
    const db = getDb();
    const history = await db.query<any>('SELECT * FROM ai_generated_reports ORDER BY created_at DESC LIMIT 30');
    res.json({ code: 200, data: { presets: REPORT_PRESETS, history } });
  } catch (err) {
    next(err);
  }
});

async function buildPresetContent(preset: (typeof REPORT_PRESETS)[number], reportId: string, operator: string, now: string): Promise<ReportPdfPayload> {
  const db = getDb();
  if (preset.category === '单病例审核') {
    const cid = preset.caseId || 'DZBL-7';
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [cid]);
    const audit = await getLatestAuditBatch(cid);
    return {
      reportId, category: preset.category, title: preset.title, subtitle: preset.subtitle,
      targetRole: preset.targetRole, versionTag: preset.version, generatedBy: operator, generatedAt: now,
      kpis: [
        { label: '病例编号 / 科室', value: `${cid} · ${c?.dept_name || '神经内科'}` },
        { label: '确定性 DRG 入组', value: `${c?.drg_code || 'BE2_00.6'} (权重 ${c?.drg_weight || 3.91})` },
        { label: '住院总费用', value: `¥${Number(c?.total_fee || 158734.5).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}` },
        { label: '双线待研判项', value: `合规 ${audit?.compliance.flaggedCount ?? 3} / 临床 ${audit?.clinical.flaggedCount ?? 5}` },
      ],
      sections: [
        { heading: '一、患者脱敏就诊与分组概况', paragraphs: [`患者 ${c?.patient_name_masked || '华**'}（${c?.gender || '男'}，${c?.age || 76}岁），住院 ${c?.los_days || 19} 天；主诊断：${c?.primary_diag_code || 'I63.502'} ${c?.primary_diag_name || '大脑动脉闭塞脑梗死'}；确定性入组 ${c?.drg_code || 'BE2_00.6'}。`] },
        { heading: '二、医保合规审核线核查结论', paragraphs: [`快照哈希：${audit?.snapshotHash || 'a4e5c0bd8082'} · 规则版本 ${audit?.ruleVersion || '2026.09.01'}。`], bullets: (audit?.compliance.rules || []).map((r: any) => `[${r.status}] ${r.title}：${r.summary}`) },
        { heading: '三、临床合理性审核线与模型辅助疑点', paragraphs: [`临床合理性审核最高严重度：${audit?.clinical.maxSeverity || '高'}。`], bullets: (audit?.clinical.anomalies || []).map((a: any) => `[${a.severity}] ${a.title}：${a.suggestion}`) },
        { heading: '四、4步可审计依据链', paragraphs: ['全链路留痕并已与一体化 MySQL 结算质控库联动。'], bullets: (audit?.evidenceChain || []).map((s: any) => `步骤 ${s.step} · ${s.title}：${s.detail}`) },
      ],
    };
  }

  const worst = await db.query<any>('SELECT drg_code, drg_name, case_count, pay_rate, profit_loss FROM ai_portrait_drg_groups ORDER BY profit_loss ASC LIMIT 5');
  const best = await db.query<any>('SELECT drg_code, drg_name, case_count, pay_rate, profit_loss FROM ai_portrait_drg_groups ORDER BY profit_loss DESC LIMIT 5');
  return {
    reportId, category: preset.category, title: preset.title, subtitle: preset.subtitle,
    targetRole: preset.targetRole, versionTag: preset.version, generatedBy: operator, generatedAt: now,
    kpis: [
      { label: '覆盖病组', value: '256 DRG / 22 MDC' },
      { label: '累计病例数', value: '4,601 例' },
      { label: '总权重', value: '3,276.34' },
      { label: '综合支付率', value: '217.05%' },
    ],
    sections: [
      { heading: '一、总体 DRG 支付与运营态势', paragraphs: ['依托 CHS-DRG 支付管理与 AI 智能监管协同一体化独立数据库，全院 256 个 DRG 病组运行平稳，综合支付率 217.05%。'] },
      { heading: '二、重点亏损预警病组（LAST 5）', paragraphs: ['需重点核查高值耗材、住院日及编码漏报情况：'], bullets: worst.map((w) => `${w.drg_code} ${w.drg_name}（${w.case_count}例）：支付率 ${w.pay_rate}%，盈亏 ¥${Number(w.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`) },
      { heading: '三、高结余优势标杆病组（TOP 5）', paragraphs: ['优势学科与规范临床路径标杆：'], bullets: best.map((b) => `${b.drg_code} ${b.drg_name}（${b.case_count}例）：支付率 ${b.pay_rate}%，结余 +¥${Number(b.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`) },
    ],
  };
}

router.post('/contest/reports', async (req, res, next) => {
  try {
    const db = getDb();
    const presetKey = String(req.body?.presetKey || 'case_stroke');
    const preset = REPORT_PRESETS.find((p) => p.key === presetKey) || REPORT_PRESETS[0];
    const reportId = `RPT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = nowStr();
    const operator = req.user?.realName || req.user?.username || 'AI监管';

    const payload = await buildPresetContent(preset, reportId, operator, now);
    const { fileName, filePath } = await generateReportPdfFile(payload);

    await db.execute(
      `INSERT INTO ai_generated_reports (report_id, preset_key, category, title, target_role, version_tag, case_id, file_name, file_path, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'READY', ?, ?)`,
      [reportId, preset.key, preset.category, preset.title, preset.targetRole, preset.version, preset.caseId || '', fileName, filePath, req.user?.username || 'aijg', now]
    );

    res.json({
      code: 200,
      msg: '报告已生成',
      data: {
        reportId, presetKey: preset.key, title: preset.title, category: preset.category,
        targetRole: preset.targetRole, versionTag: preset.version, fileName, createdAt: now,
        previewPayload: payload, downloadUrl: `/prod-api/contest/reports/${reportId}/download`,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/reports/:reportId/download', async (req, res, next) => {
  try {
    const db = getDb();
    const row = await db.queryOne<any>('SELECT * FROM ai_generated_reports WHERE report_id = ?', [req.params.reportId]);
    if (!row || !fs.existsSync(row.file_path)) { res.status(404).json({ code: 404, msg: '报告文件不存在' }); return; }
    const inline = req.query.inline === '1';
    const encodedName = encodeURIComponent(`${row.title.replace(/[｜|/:*?"<>\\]/g, '_')}.pdf`);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${row.file_name}"; filename*=UTF-8''${encodedName}`);
    fs.createReadStream(row.file_path).pipe(res);
  } catch (err) {
    next(err);
  }
});

export default router;
