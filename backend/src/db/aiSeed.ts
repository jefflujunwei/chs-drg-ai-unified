import { v4 as uuid } from 'uuid';
import { DbAdapter, nowStr } from './adapter';
import { ensureAiSchema } from './aiSchema';
import {
  CONSUMABLE_BASE,
  CORE_DRG_DEFINITIONS,
  FEE14_NAMES,
  INNOVATION_DRUG_BASE,
  MDC_CATALOG,
  NEGOTIATED_DRUG_BASE,
  POLICY_DOCUMENTS_SEED,
} from './aiSeedData';
import { runDrgPregroup } from '../engines/drgPregroupEngine';
import { executeDualLineAudit } from '../engines/dualLineAuditEngine';
import { vectorizeDocument } from '../engines/ragVectorEngine';

export async function seedAiDatabase(db: DbAdapter, force = false): Promise<void> {
  await ensureAiSchema(db);
  const existing = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM ai_agents');
  if (!force && existing && Number(existing.cnt) > 0) {
    console.log('[AI Seed] AI tables already seeded, skipping.');
    return;
  }

  const now = '2026-09-06 16:40:00';

  await db.transaction(async () => {
    if (force) {
      const tables = [
        'ai_generated_reports', 'ai_kb_chunks', 'ai_kb_documents', 'ai_kb_milvus_config',
        'ai_adrg_rules', 'ai_adrg_codings', 'ai_adrg_groups', 'ai_agent_tasks',
        'ai_chat_messages', 'ai_chat_sessions', 'ai_agent_run_logs', 'ai_agents',
        'ai_imaging_access_logs', 'ai_imaging_exams', 'ai_catalog_negotiated_drugs',
        'ai_catalog_consumables', 'ai_catalog_innovation_drugs', 'ai_portrait_trends',
        'ai_portrait_drg_groups', 'ai_pregroup_versions', 'ai_pregroup_sessions',
        'ai_audit_batches', 'ai_emr_fee_items', 'ai_emr_cases',
      ];
      for (const t of tables) {
        await db.execute(`DELETE FROM ${t}`);
      }
    }

    // 1. Seed 8 Agents
    const defaultSafetyRules = `1. 病例检索仅返回脱敏候选列表（姓名脱敏、严禁回显原始住院号/身份证号/手机号）。
2. 单病例命中审核请求时，必须先生成一次性审核提案（actionId），等待用户在下一轮显式确认后再调用受控执行工具，严禁伪造或跳过 actionId。
3. 查询临床指南适用性时，返回 NOT_CONFIGURED 仅代表未配置专项规则，不等同于临床不适用。
4. 多病例命中时必须先澄清目标病例编号，再执行后续工具调用。
5. 输出须包含结构化风险等级、DRG 入组依据与事实条数，所有审核结论须由人工复核确认。`;

    const safetyBoundary = '只读访问，保留来源。目录收录不代表临床适用；审核、分组及业务结论必须由人确认。';

    const agents = [
      { code: 'SUPERVISE_AUDIT', name: '监管审核', domainId: 'SUPERVISION', domainName: 'DRG智能监管中心', desc: '医保合规与临床合理性双线审核', entryPath: '/contest/audit', runMode: 'CONTROLLED_RUN', enabled: 1, draftVer: 6, pubVer: 'v6 · 9a21f40e', caps: ['病历读取', '门诊背景', '规则执行', '指南检索', '证据定位'], tools: [{ code: 'contest_case_search', name: 'DZBL病例检索', version: 'v1', presetParams: '{"masked":true}' }, { code: 'contest_case_propose_audit', name: 'DZBL病例审核提案', version: 'v1', presetParams: '{"mode":"dual_line"}' }, { code: 'contest_case_confirm_audit', name: 'DZBL病例确认审核', version: 'v1', presetParams: '{"requireActionId":true}' }, { code: 'guideline_applicability_query', name: '指南适用性查询', version: 'v1', presetParams: '{"ruleVersion":"2026.09.01"}' }], angle: 0 },
      { code: 'COMPLIANCE_GROUP', name: '合规入组', domainId: 'SUPERVISION', domainName: 'DRG智能监管中心', desc: '预分组、候选解释与缺失信息提示', entryPath: '/contest/pre-grouping', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 4, pubVer: 'v4 · 7c18b31a', caps: ['病历读取', '语音结构化', 'DRG目录', '确定性分组'], tools: [{ code: 'contest_case_search', name: 'DZBL病例检索', version: 'v1', presetParams: '{"masked":true}' }, { code: 'drg_deterministic_grouper', name: '上海2025 DRG 2.0确定性分组', version: 'v2', presetParams: '{"region":"SH"}' }], angle: 45 },
      { code: 'PORTRAIT_QUERY', name: '画像问数', domainId: 'PORTRAIT', domainName: '多维风险画像引擎', desc: '将自然语言问题映射到批准指标', entryPath: '/contest/portrait', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 3, pubVer: 'v3 · 4d82e109', caps: ['指标目录', '受控查询', '下钻查询'], tools: [{ code: 'portrait_metric_catalog', name: '病组画像批准指标查询', version: 'v1', presetParams: '{}' }], angle: 90 },
      { code: 'PORTRAIT_EXPLAIN', name: '画像解读', domainId: 'PORTRAIT', domainName: '多维风险画像引擎', desc: '解释病组差异、趋势与验证路径', entryPath: '/contest/portrait', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 3, pubVer: 'v3 · 5e91c410', caps: ['画像快照', '同组参考', '病例下钻'], tools: [{ code: 'portrait_drilldown_explain', name: '14类费用偏离与同组解读', version: 'v1', presetParams: '{}' }], angle: 135 },
      { code: 'OPS_ASSISTANT', name: '运营助手', domainId: 'OPERATIONS', domainName: '运营协同赋能平台', desc: '知识问答、结算清单联动与跨模块任务入口', entryPath: '/vue3/ai-assistant', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 5, pubVer: 'v5 · 8b30a22f', caps: ['知识检索', '清单联动', '任务路由'], tools: [{ code: 'knowledge_vector_search', name: '医保文件向量库检索', version: 'v1', presetParams: '{"topK":5}' }, { code: 'drg_setl_upload_status_query', name: '结算清单与三色审核联动查询', version: 'v1', presetParams: '{}' }], angle: 180 },
      { code: 'OPS_EMR', name: '病历生成', domainId: 'OPERATIONS', domainName: '运营协同赋能平台', desc: '通过统一会话提供通用交互与文书结构化辅助', entryPath: '/contest/chat/OPS_EMR', runMode: 'READ_ONLY_RUN', enabled: 0, draftVer: 2, pubVer: 'v2 · 1f40d88b', caps: ['通用对话', '问题澄清', '病程摘要'], tools: [{ code: 'emr_structure_draft', name: '病历摘要草拟辅助', version: 'v1', presetParams: '{}' }], angle: 225 },
      { code: 'OPS_DECISION', name: '运营决策', domainId: 'OPERATIONS', domainName: '运营协同赋能平台', desc: '查询创新药、新优医用耗材与国谈目录', entryPath: '/contest/decision', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 4, pubVer: 'v4 · 2a61806b', caps: ['创新药目录', '新优医用耗材目录', '国谈药品目录'], tools: [{ code: 'medical_catalog_query', name: '三大医保药械原始目录检索', version: 'v1', presetParams: '{}' }], angle: 270 },
      { code: 'REPORT_GEN', name: '报告生成', domainId: 'OPERATIONS', domainName: '运营协同赋能平台', desc: '按角色组织固定模板与专题PDF报告文件', entryPath: '/contest/reports', runMode: 'READ_ONLY_RUN', enabled: 1, draftVer: 3, pubVer: 'v3 · 6a12e77c', caps: ['角色识别', '静态模板', 'PDF生成'], tools: [{ code: 'report_template_catalog', name: '业务报告预设模板检索', version: 'v1', presetParams: '{}' }], angle: 315 },
    ];

    for (const a of agents) {
      const prompt = `你是「${a.name}」智能体，归属 ${a.domainName}。职责：${a.desc}。\n请严格通过注册工具获取脱敏事实并输出结构化结论，注明“最终结论须由人工复核确认”。`;
      await db.execute(
        `INSERT INTO ai_agents (
          agent_code, agent_name, domain_id, domain_name, description, entry_path, run_mode,
          published, enabled, draft_version, published_version, model_label, capabilities_json,
          default_prompt, business_prompt, safety_rules, safety_boundary, tools_json,
          max_duration_sec, max_model_turns, max_tool_calls, orbit_angle, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 120, 8, 12, ?, ?)`,
        [
          a.code, a.name, a.domainId, a.domainName, a.desc, a.entryPath, a.runMode,
          a.enabled, a.draftVer, a.pubVer, '部署配置中的本地模型 · 原生工具调用',
          JSON.stringify(a.caps), prompt, prompt, defaultSafetyRules, safetyBoundary,
          JSON.stringify(a.tools), a.angle, now,
        ]
      );
    }

    // 2. Seed 5 Stroke ADRG Groups + Codings + Rules
    const adrgGroups = [
      {
        id: 'ADRG_BR1', code: 'BR1', name: 'BR1 脑卒中（ADRG）', adrg: 'BR1', mdc: 'MDCB 神经系统疾病及功能障碍',
        desc: '覆盖急性重症脑卒中（蛛网膜下腔出血 I60、脑出血 I61、伴严重并发症脑梗死），重点核查影像证据与抗栓/支架禁忌。', sort: 1,
        codings: [
          { type: '主诊断', code: 'I60.900', name: '蛛网膜下腔出血', req: 1, remark: '需急诊头颅CT证实' },
          { type: '主诊断', code: 'I61.900', name: '脑出血', req: 1, remark: '明确出血部位及出血量' },
        ],
        rules: [
          { code: 'BR1-R01', name: '急诊CT确诊时间窗核查', track: '临床合理性审核', sev: '高严重度', cond: '入院24h内须有头颅CT/MRI影像报告', tip: '补充头颅影像报告' },
          { code: 'BR1-R02', name: '出血性卒中禁用抗栓/支架核查', track: '临床合理性审核', sev: '高严重度', cond: '含I60/I61时核查支架与双抗时序矛盾', tip: '核对术前术后CT时间轴' },
          { code: 'BR1-R03', name: '重症MCC并发症支撑校验', track: '医保合规审核', sev: '中严重度', cond: 'MCC须有血气分析或呼吸支持记录', tip: '核对检验医嘱' },
        ],
      },
      {
        id: 'ADRG_BR2', code: 'BR2', name: 'BR2 脑卒中', adrg: 'BR2', mdc: 'MDCB 神经系统疾病及功能障碍',
        desc: '脑梗死相关 ADRG 组 AI 审核，覆盖主诊断、次诊断与手术操作。', sort: 2,
        codings: [
          { type: '主诊断', code: 'I63.502', name: '大脑动脉闭塞脑梗死', req: 1, remark: '核心缺血性卒中编码' },
          { type: '主诊断', code: 'I63.900', name: '脑梗死', req: 1, remark: '需核实责任血管' },
          { type: '主诊断', code: 'I63.300', name: '大脑动脉血栓形成引起的脑梗死', req: 0, remark: '需CTA/MRA佐证' },
          { type: '主诊断', code: 'I63.400', name: '大脑动脉栓塞引起的脑梗死', req: 0, remark: '常合并心房颤动' },
          { type: '次诊断', code: 'I10.x05', name: '高血压3级(很高危)', req: 0, remark: '血压监测与降压用药' },
          { type: '次诊断', code: 'E78.500', name: '高脂血症', req: 0, remark: '血脂检验与他汀处方' },
          { type: '次诊断', code: 'I67.200', name: '脑动脉粥样硬化', req: 0, remark: '动脉硬化影像佐证' },
          { type: '次诊断', code: 'J98.414', name: '肺部感染', req: 0, remark: '胸CT/炎症指标与抗感染' },
          { type: '次诊断', code: 'E11.900', name: '2型糖尿病', req: 0, remark: '血糖监测/降糖药物' },
          { type: '次诊断', code: 'I48.900', name: '心房颤动', req: 0, remark: '心电图证实及抗凝评估' },
          { type: '次诊断', code: 'G81.900', name: '偏瘫', req: 0, remark: '神经系统肌力查体' },
          { type: '次诊断', code: 'R47.001', name: '失语', req: 0, remark: '语言功能专科评估' },
          { type: '手术操作', code: '99.1000', name: '溶栓剂注射或输注', req: 0, remark: '4.5h内静脉溶栓' },
          { type: '手术操作', code: '88.4101', name: '脑动脉造影术', req: 0, remark: '区分造影与介入治疗' },
        ],
        rules: [
          { code: 'BR2-R01', name: '主诊断输入完整性校验', track: '医保合规审核', sev: '高严重度', cond: '结算清单主诊断须为I63系列且与出院一致', tip: '修正首页主诊断' },
          { code: 'BR2-R02', name: '依达拉奉右莰醇48h时间窗校验', track: '医保合规审核', sev: '中严重度', cond: '限急性缺血性卒中发病48h内启动', tip: '核实首剂用药时间' },
          { code: 'BR2-R03', name: '丁苯酞适应症与疗程合规性', track: '医保合规审核', sev: '中严重度', cond: '限急性缺血性脑卒中规范疗程', tip: '对照MRI-DWI梗死灶' },
          { code: 'BR2-R04', name: 'NIHSS评分与神经缺损一致性', track: '临床合理性审核', sev: '中严重度', cond: '入院及首次病程须含肌力及NIHSS评分', tip: '补齐神经专科查体' },
          { code: 'BR2-R05', name: '症状侧别与闭塞血管定位匹配', track: '临床合理性审核', sev: '中严重度', cond: '右侧偏瘫对应左侧大脑供血区闭塞', tip: '核对CTA与查体侧别' },
          { code: 'BR2-R06', name: '低风险轻症超长住院日预警', track: '医保合规审核', sev: '提示严重度', cond: '无严重并发症住院超过14天预警', tip: '评估转康复或随访' },
          { code: 'BR2-R07', name: 'MCC/CC排除表防高编校验', track: '医保合规审核', sev: '中严重度', cond: '陈旧腔梗/未特指脑血管病不计有效MCC', tip: '按DRG 2.0排除表复核' },
          { code: 'BR2-R08', name: '重复影像检查合理性校验', track: '临床合理性审核', sev: '提示严重度', cond: '72h内多次头颅CT须有病情变化依据', tip: '记录复查临床指征' },
          { code: 'BR2-R09', name: '出院二级预防规范性核查', track: '临床合理性审核', sev: '提示严重度', cond: '出院带药含抗血小板/他汀评估记录', tip: '完善出院小结说明' },
        ],
      },
      { id: 'ADRG_BM1', code: 'BM1', name: 'BM1 脑血管介入检查术', adrg: 'BM1', mdc: 'MDCB 神经系统疾病及功能障碍', desc: '单纯脑动脉造影(DSA)等诊断性介入操作组，防范高编为BE2。', sort: 3, codings: [], rules: [] },
      { id: 'ADRG_BE2', code: 'BE2', name: 'BE2 脑血管介入治疗（ADRG，外科手术组）', adrg: 'BE2', mdc: 'MDCB 神经系统疾病及功能障碍', desc: '颅内取栓、支架置入与动脉瘤栓塞外科手术组，重点核查支架耗材条码与串联病变诊断覆盖。', sort: 4, codings: [], rules: [] },
      { id: 'ADRG_BW2', code: 'BW2', name: '康复与后遗症组 (BW2 脑性麻痹 / XR1 康复)', adrg: 'BW2', mdc: 'MDCB / MDCZ', desc: '脑卒中恢复期神经功能康复与后遗症管理，防范分解住院。', sort: 5, codings: [], rules: [] },
    ];

    for (const g of adrgGroups) {
      await db.execute(
        `INSERT INTO ai_adrg_groups (id, group_code, group_name, adrg_code, audit_profile, status, mdc_name, description, sort_order, updated_at)
         VALUES (?, ?, ?, ?, '通用骨架', 1, ?, ?, ?, ?)`,
        [g.id, g.code, g.name, g.adrg, g.mdc, g.desc, g.sort, now]
      );
      for (let ci = 0; ci < g.codings.length; ci++) {
        const c = g.codings[ci];
        await db.execute(
          `INSERT INTO ai_adrg_codings (id, group_id, coding_type, code, name, is_required, remark) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [`${g.id}_C${ci + 1}`, g.id, c.type, c.code, c.name, c.req, c.remark]
        );
      }
      for (let ri = 0; ri < g.rules.length; ri++) {
        const r = g.rules[ri];
        await db.execute(
          `INSERT INTO ai_adrg_rules (id, group_id, rule_code, rule_name, track_type, severity, condition_desc, action_tip, enabled) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [`${g.id}_R${ri + 1}`, g.id, r.code, r.name, r.track, r.sev, r.cond, r.tip]
        );
      }
    }

    // 3. Seed 107 AI EMR Cases (anchored by DZBL-7 with 1,595 itemized fees)
    const hospital = '上海交通大学医学院附属新华医院';
    const dzbl7Diags = [
      { seq: 1, type: '主诊断', code: 'I63.502', name: '大脑动脉闭塞脑梗死', admitCond: '1-有', outcome: '好转' },
      { seq: 2, type: '其他诊断', code: 'I60.900', name: '蛛网膜下腔出血', admitCond: '4-无', outcome: '好转' },
      { seq: 3, type: '其他诊断', code: 'E78.500', name: '高脂血症', admitCond: '1-有', outcome: '好转' },
      { seq: 4, type: '其他诊断', code: 'I10.x05', name: '高血压3级(很高危)', admitCond: '1-有', outcome: '好转' },
      { seq: 5, type: '其他诊断', code: 'J98.414', name: '肺部感染', admitCond: '3-情况不明', outcome: '治愈' },
      { seq: 6, type: '其他诊断', code: 'I67.200', name: '脑动脉粥样硬化', admitCond: '1-有', outcome: '好转' },
      { seq: 7, type: '其他诊断', code: 'E87.600', name: '低钾血症', admitCond: '4-无', outcome: '治愈' },
      { seq: 8, type: '其他诊断', code: 'G81.900', name: '右侧偏瘫', admitCond: '1-有', outcome: '好转' },
      { seq: 9, type: '其他诊断', code: 'R47.001', name: '运动性失语', admitCond: '1-有', outcome: '好转' },
      { seq: 10, type: '其他诊断', code: 'I25.103', name: '冠状动脉粥样硬化性心脏病', admitCond: '1-有', outcome: '稳定' },
      { seq: 11, type: '其他诊断', code: 'K29.500', name: '慢性胃炎', admitCond: '1-有', outcome: '稳定' },
      { seq: 12, type: '其他诊断', code: 'N40.x00', name: '前列腺增生', admitCond: '1-有', outcome: '稳定' },
      { seq: 13, type: '其他诊断', code: 'E11.900', name: '2型糖尿病', admitCond: '1-有', outcome: '稳定' },
    ];
    const dzbl7Procs = [
      { seq: 1, type: '主手术', code: '39.7401', name: '经导管颅内血管血栓去除术', opDate: '2026-05-16 14:40', surgeon: '楼之茵', level: '四级手术', anesthesia: '全身麻醉' },
      { seq: 2, type: '其他手术', code: '00.6501', name: '经皮穿刺脑血管腔内支架置入术', opDate: '2026-05-16 15:15', surgeon: '楼之茵', level: '四级手术', anesthesia: '全身麻醉' },
      { seq: 3, type: '其他手术', code: '00.6201', name: '经皮颈动脉支架置入术', opDate: '2026-05-16 15:32', surgeon: '楼之茵', level: '四级手术', anesthesia: '全身麻醉' },
      { seq: 4, type: '其他手术', code: '00.4000', name: '单根血管操作', opDate: '2026-05-16 15:35', surgeon: '楼之茵', level: '操作', anesthesia: '全身麻醉' },
      { seq: 5, type: '其他手术', code: '88.4101', name: '脑动脉造影术', opDate: '2026-05-16 14:12', surgeon: '楼之茵', level: '三级手术', anesthesia: '局部麻醉' },
      { seq: 6, type: '其他手术', code: '88.4201', name: '主动脉弓造影术', opDate: '2026-05-16 14:05', surgeon: '楼之茵', level: '操作', anesthesia: '局部麻醉' },
      { seq: 7, type: '其他手术', code: '96.0400', name: '气管内插管术', opDate: '2026-05-16 14:25', surgeon: '麻醉科', level: '操作', anesthesia: '全身麻醉' },
      { seq: 8, type: '其他手术', code: '38.9301', name: '深静脉穿刺置管术', opDate: '2026-05-17 09:10', surgeon: '张明远', level: '操作', anesthesia: '局部麻醉' },
    ];
    const dzbl7FeeCats = [
      { category: '卫生材料费', amount: 93627.95, ratio: 58.98 },
      { category: '西药费', amount: 17323.66, ratio: 10.91 },
      { category: '治疗费', amount: 13842.0, ratio: 8.72 },
      { category: '检查费', amount: 9645.0, ratio: 6.08 },
      { category: '化验费', amount: 7428.5, ratio: 4.68 },
      { category: '手术费', amount: 6890.0, ratio: 4.34 },
      { category: '护理费', amount: 3684.0, ratio: 2.32 },
      { category: '床位费', amount: 2660.0, ratio: 1.68 },
      { category: '诊察费', amount: 1580.0, ratio: 1.0 },
      { category: '中成药费', amount: 1320.39, ratio: 0.83 },
      { category: '其他费', amount: 733.0, ratio: 0.46 },
    ];
    const dzbl7Progress = Array.from({ length: 28 }, (_, i) => {
      const dayOffset = Math.min(18, Math.floor((i * 19) / 28));
      const d = new Date(2026, 4, 16 + dayOffset);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const titles = ['首次病程记录', '急诊术前讨论', '神经介入手术记录', '术后即刻查房', '神经重症监护记录', '楼之茵主任查房', '术后24h头颅CT复查', '抗栓方案调整', '呼吸科会诊记录', '抗感染复评', '早期康复评估', '复查CTA评估', '阶段小结', '出院前评估'];
      return {
        seq: i + 1,
        time: `${dateStr} ${String(8 + (i % 10)).padStart(2, '0')}:15`,
        title: titles[i % titles.length],
        doctor: i % 3 === 0 ? '楼之茵' : '张明远',
        content: i === 2
          ? '全麻下行全脑DSA+经导管颅内血管血栓去除术+颈动脉支架(BG0525)及颅内支架(BG1528)置入术，术后mTICI 3级。'
          : '患者神志清，血压平稳，右侧肢体肌力持续恢复，继续丁苯酞、依达拉奉右莰醇神经保护及个体化二级预防。',
      };
    });
    const dzbl7Docs = {
      homePage: { title: '住院病案首页（已合规脱敏）', hospital, dept: '神经内科（2021）', inpNo: 'F0030562', summary: '主诊断：大脑动脉闭塞脑梗死（I63.502）；主手术：经导管颅内血管血栓去除术（39.7401）；住院19天；医嘱离院。' },
      admissionRecord: { title: '入院记录', time: '2026-05-16 13:45:00', doctor: '楼之茵', chiefComplaint: '突发右侧肢体活动障碍伴言语含糊3小时。', presentIllness: '急诊头颅CT排除脑出血，CTA提示左侧大脑中动脉M1段闭塞并左侧颈内动脉起始段重度狭窄，绿色通道收入院。', physicalExam: 'BP 168/94mmHg，运动性失语，右侧上肢肌力II级、下肢肌力II+级，NIHSS 14分。' },
      progressNotes: dzbl7Progress,
      dischargeRecord: { title: '出院记录', time: '2026-06-03 10:15:00', doctor: '楼之茵', course: '住院完成急诊机械取栓及双支架成形术，围术期精准控压、抗感染及早期神经康复后明显好转。', dischargeStatus: '言语明显改善，右侧肌力IV级，NIHSS降至4分。', dischargeAdvice: '阿司匹林+氯吡格雷规范双抗3个月，1个月后复查头颅CTA。' },
      counts: { homePage: 1, admission: 1, progress: 28, orders: 0, exams: 0, discharge: 1, attachments: 0 },
    };
    const dzbl7History = [
      { visitId: '33831648', visitTime: '2026-05-16 10:54:57', deptName: '急诊中心', medType: '急诊留观', doctor: '陈志强', primaryDiag: 'I63.502 大脑动脉闭塞脑梗死（拟诊）', totalFee: 3248.6, fundPay: 2598.88, cashPay: 649.72, diagnoses: [{ code: 'I63.502', name: '大脑动脉闭塞脑梗死' }, { code: 'I10.x05', name: '高血压3级' }], procedures: [{ code: '87.0301', name: '头颅CT+CTA血管成像' }], feeCategories: [{ category: '检查费', amount: 1680 }, { category: '化验费', amount: 785.6 }, { category: '西药费', amount: 468 }] },
      { visitId: '33831502', visitTime: '2026-05-16 09:40:12', deptName: '急诊抢救室', medType: '门急诊', doctor: '陈志强', primaryDiag: 'R29.8 突发偏瘫待查', totalFee: 892.4, fundPay: 713.92, cashPay: 178.48, diagnoses: [{ code: 'R29.800', name: '突发神经功能缺损待查' }], procedures: [{ code: '89.5200', name: '床旁心电监测' }], feeCategories: [{ category: '化验费', amount: 482.4 }, { category: '检查费', amount: 240 }] },
      { visitId: '33490122', visitTime: '2026-03-19 14:22:08', deptName: '神经内科门诊', medType: '普通门诊', doctor: '楼之茵', primaryDiag: 'I67.200 脑动脉粥样硬化', totalFee: 1126.5, fundPay: 901.2, cashPay: 225.3, diagnoses: [{ code: 'I67.200', name: '脑动脉粥样硬化' }], procedures: [{ code: '88.7101', name: '颈动脉彩超' }], feeCategories: [{ category: '西药费', amount: 646.5 }, { category: '检查费', amount: 320 }] },
    ];

    await db.execute(
      `INSERT INTO ai_emr_cases (
        case_id, patient_name_masked, patient_name_raw, gender, age, dept_code, dept_name,
        attending_doctor, hospital_name, med_type_code, med_type_name, ins_type,
        visit_biz_no, setl_no, inp_no, admit_time, discharge_time, los_days,
        primary_diag_code, primary_diag_name, primary_proc_code, primary_proc_name,
        total_fee, fund_pay, cash_pay, self_pay, drg_code, drg_name, drg_weight, drg_std_fee,
        audit_status, latest_batch_no, snapshot_hash, diagnoses_json, procedures_json,
        fee_categories_json, documents_json, history_visits_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'DZBL-7', '华**', '华**(脱敏)', '男', 76, '2021', '神经内科', '楼之茵', hospital, '21', '普通住院（21）',
        '参保类型 2（职工医保）', '1341176982', '1894623701', 'F0030562', '2026-05-16 13:29:59', '2026-06-03 10:15:00', 19,
        'I63.502', '大脑动脉闭塞脑梗死', '39.7401', '经导管颅内血管血栓去除术',
        158734.5, 128773.67, 18153.65, 11807.18, 'BE2_00.6', '神经介入治疗,血管操作', 3.91, 88009.96,
        'REPORT_READY', 21, 'a4e5c0bd8082', JSON.stringify(dzbl7Diags), JSON.stringify(dzbl7Procs),
        JSON.stringify(dzbl7FeeCats), JSON.stringify(dzbl7Docs), JSON.stringify(dzbl7History), '2026-06-03 18:00:00',
      ]
    );

    const feeTpls = [
      { name: '颅内血管支架', code: 'BG1528', ybName: '自膨式颅内药物洗脱支架系统', cat: '卫生材料费', ybCat: '乙类耗材', spec: '3.0mm*15mm', price: 28600, dept: '神经内科' },
      { name: '颈动脉支架系统-支架', code: 'BG0525', ybName: '颈动脉自膨式支架系统', cat: '卫生材料费', ybCat: '乙类耗材', spec: '7.0mm*40mm', price: 24800, dept: '神经内科' },
      { name: '颅内取栓支架装置', code: 'BG1509', ybName: '颅内血栓取出装置', cat: '卫生材料费', ybCat: '乙类耗材', spec: '4.0mm*20mm', price: 22400, dept: '神经内科' },
      { name: '远端通路抽吸导管', code: 'BG1421', ybName: '颅内支持抽吸导管', cat: '卫生材料费', ybCat: '乙类耗材', spec: '6F*115cm', price: 9850, dept: '神经内科' },
      { name: '丁苯酞氯化钠注射液', code: 'YP10234', ybName: '丁苯酞氯化钠注射液(国谈)', cat: '西药费', ybCat: '医保乙类', spec: '100ml:25mg/瓶', price: 118.5, dept: '神经内科' },
      { name: '依达拉奉右莰醇注射用浓溶液', code: 'YP10288', ybName: '依达拉奉右莰醇(国谈)', cat: '西药费', ybCat: '医保乙类', spec: '5ml:15mg/支', price: 68.2, dept: '神经内科' },
      { name: '头颅CT平扫+三维重建', code: 'JC310201', ybName: 'CT平扫', cat: '检查费', ybCat: '医保甲类', spec: '次', price: 360, dept: '放射科' },
      { name: '血气分析+电解质测定', code: 'HY250102', ybName: '动脉血气分析', cat: '化验费', ybCat: '医保甲类', spec: '项', price: 65, dept: '检验科' },
      { name: '神经重症监护费(NICU)', code: 'ZL120401', ybName: '重症监护费', cat: '治疗费', ybCat: '医保甲类', spec: '小时', price: 18, dept: '神经内科' },
      { name: '特级护理费', code: 'HL120501', ybName: '特级护理', cat: '护理费', ybCat: '医保甲类', spec: '日', price: 120, dept: '神经内科' },
    ];
    for (let seq = 1; seq <= 1595; seq++) {
      const tpl = seq <= 4 ? feeTpls[seq - 1] : feeTpls[4 + ((seq - 5) % (feeTpls.length - 4))];
      const dayOffset = Math.min(18, Math.floor(((seq - 1) * 19) / 1595));
      const d = new Date(2026, 4, 16 + dayOffset);
      const feeTime = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(8 + (seq % 12)).padStart(2, '0')}:10:00`;
      const qty = seq <= 4 ? 1 : (seq % 3) + 1;
      await db.execute(
        `INSERT INTO ai_emr_fee_items (id, case_id, seq_no, fee_time, item_name, item_code, yb_catalog_name, detail_category, yb_category, spec, qty, unit_price, amount, order_dept)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [`FEE_7_${seq}`, 'DZBL-7', seq, feeTime, tpl.name, tpl.code, tpl.ybName, tpl.cat, tpl.ybCat, tpl.spec, qty, tpl.price, Number((tpl.price * qty).toFixed(2)), tpl.dept]
      );
    }

    const templates = [
      { deptCode: '2021', dept: '神经内科', doc: '楼之茵', diagCode: 'I63.502', diagName: '大脑动脉闭塞脑梗死', procCode: '39.7401', procName: '经导管颅内血管血栓去除术', drg: 'BE2_00.6', drgName: '神经介入治疗,血管操作', weight: 3.91, stdFee: 88009.96, baseFee: 94200, los: 13 },
      { deptCode: '2021', dept: '神经内科', doc: '刘振国', diagCode: 'I63.900', diagName: '急性脑梗死', procCode: '99.1000', procName: '静脉溶栓治疗', drg: 'BR2_I67.2', drgName: '脑卒中,脑动脉粥样硬化', weight: 1.24, stdFee: 19850, baseFee: 18420, los: 9 },
      { deptCode: '2035', dept: '呼吸与危重症医学科', doc: '郭雪君', diagCode: 'J18.901', diagName: '重症社区获得性肺炎', procCode: '96.7100', procName: '无创正压机械通气', drg: 'ES21', drgName: '重症肺炎与呼吸衰竭,伴MCC', weight: 2.64, stdFee: 48600, baseFee: 53840, los: 15 },
      { deptCode: '2012', dept: '普外科', doc: '陈建国', diagCode: 'C18.900', diagName: '结肠恶性肿瘤', procCode: '45.7301', procName: '腹腔镜右半结肠癌根治术', drg: 'GB21', drgName: '结直肠恶性肿瘤根治术,伴MCC', weight: 3.18, stdFee: 61500, baseFee: 58920, los: 12 },
      { deptCode: '2026', dept: '心血管内科', doc: '李毅刚', diagCode: 'I21.401', diagName: '急性非ST段抬高型心肌梗死', procCode: '36.0701', procName: '经皮冠状动脉支架置入术', drg: 'FM19', drgName: '经皮冠状动脉支架置入术', weight: 2.45, stdFee: 41200, baseFee: 39600, los: 5 },
      { deptCode: '2041', dept: '骨科', doc: '陈晓东', diagCode: 'S72.000', diagName: '股骨颈骨折', procCode: '81.5100', procName: '全髋关节置换术', drg: 'IC25', drgName: '髋关节置换术,不伴严重并发症', weight: 2.86, stdFee: 52600, baseFee: 54900, los: 9 },
      { deptCode: '2052', dept: '眼科', doc: '赵培泉', diagCode: 'H25.900', diagName: '老年性白内障', procCode: '13.4100', procName: '白内障超声乳化+人工晶体植入', drg: 'CB19', drgName: '白内障超声乳化联合人工晶体植入', weight: 0.62, stdFee: 9600, baseFee: 8120, los: 2 },
    ];
    const surnames = ['张', '王', '李', '赵', '陈', '刘', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗', '陆', '沈'];

    for (let i = 1; i <= 107; i++) {
      if (i === 7) continue;
      const cid = `DZBL-${i}`;
      const t = i === 12 ? templates[2] : i === 18 ? templates[3] : templates[i % templates.length];
      const surname = surnames[i % surnames.length];
      const gender = i % 2 === 0 ? '女' : '男';
      const age = 42 + ((i * 7) % 44);
      const los = Math.max(2, t.los + ((i % 5) - 2));
      const totalFee = Number((t.baseFee * (0.86 + (i % 9) * 0.045)).toFixed(2));
      const fundPay = Number((totalFee * 0.81).toFixed(2));
      const cashPay = Number((totalFee * 0.12).toFixed(2));
      const selfPay = Number((totalFee - fundPay - cashPay).toFixed(2));
      const admit = `2026-0${5 + (i % 4)}-${String(1 + (i % 24)).padStart(2, '0')} 09:20:00`;
      const dis = `2026-0${5 + (i % 4)}-${String(Math.min(28, 1 + (i % 24) + los)).padStart(2, '0')} 10:30:00`;
      const diags = [
        { seq: 1, type: '主诊断', code: t.diagCode, name: t.diagName, admitCond: '1-有', outcome: '好转' },
        { seq: 2, type: '其他诊断', code: 'I10.x05', name: '高血压3级(很高危)', admitCond: '1-有', outcome: '稳定' },
        { seq: 3, type: '其他诊断', code: 'E78.500', name: '高脂血症', admitCond: '1-有', outcome: '稳定' },
      ];
      const procs = t.procCode ? [{ seq: 1, type: '主手术', code: t.procCode, name: t.procName, opDate: admit.slice(0, 16), surgeon: t.doc, level: '三级手术', anesthesia: '全身麻醉' }] : [];
      const feeCats = [
        { category: '卫生材料费', amount: Number((totalFee * 0.35).toFixed(2)), ratio: 35 },
        { category: '西药费', amount: Number((totalFee * 0.25).toFixed(2)), ratio: 25 },
        { category: '手术与治疗费', amount: Number((totalFee * 0.25).toFixed(2)), ratio: 25 },
        { category: '检查化验与床位', amount: Number((totalFee * 0.15).toFixed(2)), ratio: 15 },
      ];
      const docs = {
        homePage: { title: '住院病案首页（已合规脱敏）', summary: `主诊断：${t.diagName}（${t.diagCode}）；住院${los}天；总费用¥${totalFee.toFixed(2)}。` },
        admissionRecord: { title: '入院记录', time: admit, doctor: t.doc, chiefComplaint: `${t.diagName}相关临床症状入院`, presentIllness: `经专科门诊评估拟“${t.diagName}”收入${t.dept}。`, physicalExam: '生命体征平稳，专科查体符合主诊断表现。' },
        progressNotes: [{ seq: 1, time: admit.slice(0, 16), title: '首次病程记录', doctor: t.doc, content: `按 ${t.drg} 标准路径执行规范诊疗。` }],
        dischargeRecord: { title: '出院记录', time: dis, doctor: t.doc, course: '诊疗经过平稳，无严重并发症。', dischargeStatus: '好转出院。', dischargeAdvice: '2周后门诊随访。' },
        counts: { homePage: 1, admission: 1, progress: 1, orders: 0, exams: 0, discharge: 1, attachments: 0 },
      };

      await db.execute(
        `INSERT INTO ai_emr_cases (
          case_id, patient_name_masked, patient_name_raw, gender, age, dept_code, dept_name,
          attending_doctor, hospital_name, med_type_code, med_type_name, ins_type,
          visit_biz_no, setl_no, inp_no, admit_time, discharge_time, los_days,
          primary_diag_code, primary_diag_name, primary_proc_code, primary_proc_name,
          total_fee, fund_pay, cash_pay, self_pay, drg_code, drg_name, drg_weight, drg_std_fee,
          audit_status, latest_batch_no, snapshot_hash, diagnoses_json, procedures_json,
          fee_categories_json, documents_json, history_visits_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cid, `${surname}**`, `${surname}**(脱敏)`, gender, age, t.deptCode, t.dept, t.doc, hospital,
          t.drg === 'CB19' ? '2101' : '21', t.drg === 'CB19' ? '日间手术（2101）' : '普通住院（21）', '参保类型 2（职工医保）',
          `${1341176900 + i}`, `${1894623600 + i}`, `F00${30500 + i}`, admit, dis, los,
          t.diagCode, t.diagName, t.procCode, t.procName, totalFee, fundPay, cashPay, selfPay,
          t.drg, t.drgName, t.weight, t.stdFee, i <= 18 ? 'REPORT_READY' : 'PENDING', i <= 18 ? 1 : 0,
          `b${String(i).padStart(3, '0')}e9f41c88`, JSON.stringify(diags), JSON.stringify(procs),
          JSON.stringify(feeCats), JSON.stringify(docs), '[]', dis,
        ]
      );

      await db.execute(
        `INSERT INTO ai_emr_fee_items (id, case_id, seq_no, fee_time, item_name, item_code, yb_catalog_name, detail_category, yb_category, spec, qty, unit_price, amount, order_dept)
         VALUES (?, ?, 1, ?, ?, 'ZL001', ?, '手术与治疗费', '医保甲/乙类', '套', 1, ?, ?, ?)`,
        [`FEE_${i}_1`, cid, admit, t.procName || '专科综合诊疗', t.procName || '专科综合诊疗', totalFee, totalFee, t.dept]
      );
    }

    // 4. Seed 256 Portrait DRG Groups & 8 Monthly Trends
    const depts = ['神经内科', '普外科', '心血管内科', '骨科', '呼吸与危重症医学科', '眼科', '肝胆外科', '内分泌科'];
    const mkFee14 = (avgFee: number, refFee: number, seed: number) => {
      const weights = [0.04, 0.02, 0.11, 0.09, 0.12, 0.14, 0.04, 0.24, 0.14, 0.005, 0.025, 0.01, 0.005, 0.015];
      return FEE14_NAMES.map((name, idx) => {
        const actual = Number((avgFee * weights[idx] * (0.85 + (((seed * 13 + idx * 7) % 35) / 100))).toFixed(2));
        const ref = Number((refFee * weights[idx]).toFixed(2));
        return { category: name, actualAvg: actual, annualRef: ref, deviationPct: ref > 0 ? Number((((actual - ref) / ref) * 100).toFixed(2)) : 0, coverage: '100%' };
      });
    };
    const mkDepts = (cases: number, avgFee: number, payRate: number, seed: number) => {
      const c1 = Math.max(1, Math.round(cases * 0.65));
      const c2 = Math.max(0, cases - c1);
      return [c1, c2].filter((c) => c > 0).map((c, idx) => {
        const tf = Number((c * avgFee).toFixed(2));
        const yb = Number((tf * 0.76).toFixed(2));
        const df = Number((yb * (payRate / 100)).toFixed(2));
        return { dept: depts[(seed + idx * 3) % depts.length], cases: c, totalFee: tf, drgFee: df, ybActual: yb, payRate: Number(((df / (yb || 1)) * 100).toFixed(2)), profitLoss: Number((df - yb).toFixed(2)) };
      });
    };
    const mkScatter = (los: number, fee: number, seed: number) =>
      Array.from({ length: 16 }, (_, i) => ({
        caseNo: `DZBL-${1 + ((seed + i * 7) % 107)}`,
        los: Math.max(1, Number((los * (0.5 + (((seed + i * 19) % 100) / 100))).toFixed(1))),
        fee: Math.max(1200, Number((fee * (0.55 + (((seed * 3 + i * 23) % 100) / 100))).toFixed(0))),
      }));

    for (let idx = 0; idx < CORE_DRG_DEFINITIONS.length; idx++) {
      const d = CORE_DRG_DEFINITIONS[idx];
      const avgFee = d.code === 'IR29' ? 16210 : Number((d.stdFee * (100 / Math.max(55, d.payRate)) * 1.15).toFixed(2));
      const totalFee = Number((d.cases * avgFee).toFixed(2));
      const ybActual = d.code === 'IR29' ? 729965.02 : Number((totalFee * 0.76).toFixed(2));
      const drgFee = d.code === 'IR29' ? 414036.16 : Number((ybActual * (d.payRate / 100)).toFixed(2));
      await db.execute(
        `INSERT INTO ai_portrait_drg_groups (
          drg_code, drg_name, adrg_code, adrg_name, mdc_code, mdc_name, group_type, ins_types,
          case_count, weight, total_weight, avg_los, total_fee, drg_fee, yb_actual_fee,
          pay_rate, profit_loss, cmi, avg_fee, annual_ref_fee, fee_ratio, fee_cv,
          is_focus, is_high_cv, dept_breakdown_json, fee14_json, scatter_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '2,1,6,7', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          d.code, d.name, d.adrg, d.adrgName, d.mdc, d.mdcName, d.type, d.cases, d.weight, Number((d.weight * d.cases).toFixed(2)),
          d.los, totalFee, drgFee, ybActual, d.payRate, Number((drgFee - ybActual).toFixed(2)), d.cmi, avgFee, d.refFee,
          Number((avgFee / d.refFee).toFixed(2)), d.highCv ? Number((0.82 + (idx % 4) * 0.07).toFixed(2)) : 0.34,
          d.focus, d.highCv, JSON.stringify(mkDepts(d.cases, avgFee, d.payRate, idx + 1)),
          JSON.stringify(mkFee14(avgFee, d.refFee, idx + 1)), JSON.stringify(mkScatter(d.los, avgFee, idx + 1)),
        ]
      );
    }

    const usedAdrgs = new Set(CORE_DRG_DEFINITIONS.map((d) => d.adrg));
    const extraAdrgs: Array<{ adrg: string; mdc: string; mdcName: string; name: string }> = [];
    const subLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y'];
    for (let i = 0; i < 113; i++) {
      const m = MDC_CATALOG[i % MDC_CATALOG.length];
      let adrg = `${m[0].slice(3)}${subLetters[Math.floor(i / 6) % subLetters.length]}${(i % 9) + 1}`;
      if (usedAdrgs.has(adrg)) adrg = `${m[0].slice(3)}Z${i % 9}`;
      usedAdrgs.add(adrg);
      extraAdrgs.push({ adrg, mdc: m[0], mdcName: m[1], name: `${m[1].slice(0, 6)}核心组${(i % 9) + 1}` });
    }
    const gTypes = ['内科组', '内科组', '外科组', '操作组'];
    const sfx = ['1', '3', '5', '9'];
    const sfxNames = ['伴严重并发症或合并症', '伴一般并发症或合并症', '不伴并发症或合并症', '未区分'];
    for (let j = 0; j < 236; j++) {
      const a = extraAdrgs[j % extraAdrgs.length];
      const si = Math.floor(j / extraAdrgs.length) % 4;
      const code = `${a.adrg}${sfx[si]}${j >= extraAdrgs.length * 2 ? `_${j % 9}` : ''}`;
      const cases = 2 + (j % 11);
      const weight = Number((0.45 + ((j * 17) % 160) / 100).toFixed(2));
      const avgFee = Number((3800 + ((j * 733) % 14500)).toFixed(2));
      const refFee = Number((avgFee * (0.93 + (j % 6) * 0.03)).toFixed(2));
      const payRate = Number((90 + ((j * 29) % 205)).toFixed(2));
      const totalFee = Number((cases * avgFee).toFixed(2));
      const ybActual = Number((totalFee * 0.74).toFixed(2));
      const drgFee = Number((ybActual * (payRate / 100)).toFixed(2));
      const avgLos = Number((3.4 + (j % 10) * 0.8).toFixed(1));
      await db.execute(
        `INSERT INTO ai_portrait_drg_groups (
          drg_code, drg_name, adrg_code, adrg_name, mdc_code, mdc_name, group_type, ins_types,
          case_count, weight, total_weight, avg_los, total_fee, drg_fee, yb_actual_fee,
          pay_rate, profit_loss, cmi, avg_fee, annual_ref_fee, fee_ratio, fee_cv,
          is_focus, is_high_cv, dept_breakdown_json, fee14_json, scatter_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, '2,1,6,7', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?)`,
        [
          code, `${a.name},${sfxNames[si]}`, a.adrg, a.name, a.mdc, a.mdcName, gTypes[j % 4],
          cases, weight, Number((weight * cases).toFixed(2)), avgLos, totalFee, drgFee, ybActual,
          payRate, Number((drgFee - ybActual).toFixed(2)), weight, avgFee, refFee,
          Number((avgFee / refFee).toFixed(2)), Number((0.28 + (j % 8) * 0.05).toFixed(2)),
          JSON.stringify(mkDepts(cases, avgFee, payRate, j + 25)),
          JSON.stringify(mkFee14(avgFee, refFee, j + 25)),
          JSON.stringify(mkScatter(avgLos, avgFee, j + 25)),
        ]
      );
    }

    const trends = [
      { id: 'TR1', p: '2026-01', pr: 196.4, pl: 2145000, c: 512, tf: 3180000 },
      { id: 'TR2', p: '2026-02', pr: 201.8, pl: 2290000, c: 486, tf: 2990000 },
      { id: 'TR3', p: '2026-03', pr: 208.2, pl: 2680000, c: 578, tf: 3560000 },
      { id: 'TR4', p: '2026-04', pr: 211.5, pl: 2810000, c: 594, tf: 3640000 },
      { id: 'TR5', p: '2026-05', pr: 215.9, pl: 3120000, c: 618, tf: 3790000 },
      { id: 'TR6', p: '2026-06', pr: 219.4, pl: 3340000, c: 632, tf: 3910000 },
      { id: 'TR7', p: '2026-07', pr: 222.1, pl: 3510000, c: 641, tf: 3980000 },
      { id: 'TR8', p: '2026-08', pr: 226.8, pl: 3190000, c: 540, tf: 3184495.59 },
    ];
    for (const t of trends) {
      await db.execute(
        'INSERT INTO ai_portrait_trends (id, period_label, ins_type, pay_rate, profit_loss, case_count, total_fee) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [t.id, t.p, 'ALL', t.pr, t.pl, t.c, t.tf]
      );
    }

    // 5. Seed Decision Catalogs (745 Innovation + 677 Consumables + 761 Negotiated)
    for (let i = 1; i <= 745; i++) {
      const b = INNOVATION_DRUG_BASE[(i - 1) % INNOVATION_DRUG_BASE.length];
      const batch = Math.floor((i - 1) / INNOVATION_DRUG_BASE.length);
      const code = batch === 0 ? b.code : `X869${String(1000000 + i).slice(1)}`;
      const name = batch === 0 ? b.name : `${b.name}（批${batch}）`;
      await db.execute(
        `INSERT INTO ai_catalog_innovation_drugs (id, seq_no, drug_code, generic_name, spec_pack, pack_unit, manufacturer, effective_date, expire_date, icd_prefix)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [`INNOV_${i}`, i, code, name, b.spec, b.unit, b.mfr, b.eff, b.exp, b.icd]
      );
    }
    for (let i = 1; i <= 677; i++) {
      const b = CONSUMABLE_BASE[(i - 1) % CONSUMABLE_BASE.length];
      const batch = Math.floor((i - 1) / CONSUMABLE_BASE.length);
      const code = batch === 0 ? b.code : `${b.code.slice(0, 14)}${String(100000 + i).slice(0, 6)}`;
      const name = batch === 0 ? b.name : `${b.name}（规格-${batch}）`;
      await db.execute(
        `INSERT INTO ai_catalog_consumables (id, seq_no, yb_code, product_name, approval_no, enterprise_name, icd_prefix)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [`CONS_${i}`, i, code, name, b.approval, b.ent, b.icd]
      );
    }
    const pStatuses = ['挂网正常采购', '挂网正常采购', '双通道供应', '集采接续中选', '临采备案'];
    for (let i = 1; i <= 761; i++) {
      const b = NEGOTIATED_DRUG_BASE[(i - 1) % NEGOTIATED_DRUG_BASE.length];
      const batch = Math.floor((i - 1) / NEGOTIATED_DRUG_BASE.length);
      const code = batch === 0 ? b.code : `XP01A${String(10000000 + i).slice(1)}`;
      const name = batch === 0 ? b.name : `${b.name}（规格${batch}）`;
      await db.execute(
        `INSERT INTO ai_catalog_negotiated_drugs (id, unified_code, generic_name, spec_pack, pack_unit, mah_holder, rule_basis, purchase_status, catalog_raw, icd_prefix)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [`NEG_${i}`, code, name, b.spec, b.unit, b.holder, b.rule, batch === 0 ? b.status : pStatuses[i % 5], b.raw, b.icd]
      );
    }

    // 6. Seed Cloud Imaging Exams (6 studies)
    const exams = [
      { id: 'IMG-DZBL7-01', caseId: 'DZBL-7', p: '华**', time: '2026-05-17 15:20:00', mod: 'CT', part: '头颅平扫（术后24h复查）', scope: '当前资料', sum: '左侧大脑中动脉支架显影清晰，左额顶叶脑沟少许高密度影。', find: '左侧基底节区斑片状低密度灶；左侧大脑中动脉M1段支架致密影；左额顶叶局部脑沟见少量条线状高密度影。', imp: '1. 左侧大脑中动脉支架置入术后改变；2. 左额顶叶局部脑沟高密度影（局限性蛛网膜下腔出血或造影剂残留）。', item: '多层螺旋头颅CT平扫+三维重建', rpt: 'RIS-20260517-88412', series: ['轴位 · 常规层厚 (5.0mm)', '轴位 · 薄层重建 (1.0mm)'], v: 1 },
      { id: 'IMG-DZBL7-02', caseId: 'DZBL-7', p: '华**', time: '2026-05-16 11:18:00', mod: 'CTA', part: '头颈部血管CTA成像（术前急诊）', scope: '历史资料', sum: '左侧大脑中动脉M1段截断闭塞，左侧颈内动脉起始段重度狭窄85%。', find: '左侧颈内动脉起始段混合斑块重度狭窄；左侧大脑中动脉M1段近端充盈缺损。', imp: '左侧大脑中动脉M1段急性闭塞伴颈内动脉重度狭窄（串联病变）。', item: '头颈联合CT血管成像(CTA)', rpt: 'RIS-20260516-88103', series: ['轴位 · CTA动脉期', 'MIP · 颅内血管重建'], v: 2 },
      { id: 'IMG-DZBL7-03', caseId: 'DZBL-7', p: '华**', time: '2026-05-16 10:58:00', mod: 'CT', part: '急诊头颅CT平扫（基线）', scope: '历史资料', sum: '急诊排除颅内出血，ASPECTS 评分 8 分。', find: '脑实质未见明确高密度出血灶，左侧岛叶灰白质分界略模糊。', imp: '急诊排除急性颅内出血，建议急诊CTA。', item: '急诊头颅CT平扫', rpt: 'RIS-20260516-88095', series: ['轴位 · 常规层厚 (5.0mm)'], v: 3 },
      { id: 'IMG-DZBL7-04', caseId: 'DZBL-7', p: '华**', time: '2026-05-24 09:45:00', mod: 'CT', part: '胸部CT平扫（肺部感染评估）', scope: '历史资料', sum: '双肺下叶背段见斑片状渗出及坠积性改变。', find: '双肺下叶后基底段斑片状磨玻璃影及实变条索。', imp: '双肺下叶感染性病变（坠积性/误吸性肺炎）。', item: '胸部高分辨CT平扫', rpt: 'RIS-20260524-90211', series: ['轴位 · 肺窗', '轴位 · 纵隔窗'], v: 4 },
      { id: 'IMG-DZBL7-05', caseId: 'DZBL-7', p: '华**', time: '2026-03-19 15:05:00', mod: 'MRI', part: '头颅MRI+MRA（门诊历史）', scope: '历史资料', sum: '双侧额顶叶陈旧腔隙灶，脑白质 Fazekas 2 级。', find: 'T2/FLAIR双侧半卵圆中心多发点状高信号，DWI阴性。', imp: '脑白质退行性变及脑动脉粥样硬化性狭窄。', item: '头颅3.0T MRI+MRA', rpt: 'RIS-20260319-54108', series: ['轴位 · DWI', '轴位 · T2-FLAIR'], v: 5 },
      { id: 'IMG-DZBL12-01', caseId: 'DZBL-12', p: '郭**', time: '2026-06-11 10:15:00', mod: 'CT', part: '胸部高分辨CT（重症肺炎）', scope: '当前资料', sum: '双肺多发大片实变及磨玻璃渗出，以右下肺为著。', find: '右下肺叶受累>50%，内见支气管充气征及少量胸腔积液。', imp: '双肺重症社区获得性肺炎影像表现。', item: '胸部HRCT平扫', rpt: 'RIS-20260611-94312', series: ['轴位 · 肺窗', '轴位 · 软组织窗'], v: 4 },
    ];
    for (const e of exams) {
      await db.execute(
        `INSERT INTO ai_imaging_exams (exam_id, case_id, patient_masked, exam_time, modality, body_part, scope_type, report_summary, findings, impression, exam_item, report_no, series_json, seed_variant)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [e.id, e.caseId, e.p, e.time, e.mod, e.part, e.scope, e.sum, e.find, e.imp, e.item, e.rpt, JSON.stringify(e.series), e.v]
      );
    }
    await db.execute(
      'INSERT INTO ai_imaging_access_logs (id, exam_id, case_id, operator, action, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['IMGLOG_1', 'IMG-DZBL7-01', 'DZBL-7', 'aijg', '调阅术后24h头颅CT并与急诊基线对比', '2026-09-06 17:12:40']
    );

    // 7. Seed Milvus Config & 14 Policy Documents
    await db.execute(
      `INSERT INTO ai_kb_milvus_config (id, host, port, collection_name, status, collection_exists, last_message, updated_at)
       VALUES (1, '10.1.93.225', 19530, 'vector_store_1024', '连接成功', 1, 'Milvus连接成功（已启用独立库向量切片双活检索引擎）', ?)`,
      [now]
    );
    const docIds: string[] = [];
    for (let i = 0; i < POLICY_DOCUMENTS_SEED.length; i++) {
      const doc = POLICY_DOCUMENTS_SEED[i];
      const docId = `KBDOC_${String(i + 1).padStart(2, '0')}`;
      docIds.push(docId);
      const upDate = `2026-08-${String(10 + i).padStart(2, '0')} 10:${String(15 + i * 2).padStart(2, '0')}:00`;
      await db.execute(
        `INSERT INTO ai_kb_documents (id, file_name, file_type, file_size, vector_status, vector_count, vectorized_at, uploaded_at, tags, description, raw_content)
         VALUES (?, ?, ?, ?, '待向量化', 0, '', ?, ?, ?, ?)`,
        [docId, doc.file_name, doc.file_type, doc.file_size, upDate, doc.tags, doc.description, doc.content]
      );
    }

    // 8. Seed Initial Hub Sessions, Run Logs & Tasks
    const hubSessions = [
      { id: 'HUB-d37bcc', code: 'COMPLIANCE_GROUP', name: '合规入组', hash: 'd37bcc', title: 'DZBL-7 合规入组与替代主手术核验', date: '2026-10-12 15:20:00' },
      { id: 'HUB-12896a', code: 'REPORT_GEN', name: '报告生成', hash: '12896a', title: '生成急性缺血性卒中单病例审核PDF', date: '2026-10-11 11:05:00' },
      { id: 'HUB-50e20e', code: 'OPS_DECISION', name: '运营决策', hash: '50e20e', title: '查询脑梗死创新药与颅内支架耗材目录', date: '2026-10-10 16:40:00' },
      { id: 'HUB-6cee77', code: 'PORTRAIT_QUERY', name: '画像问数', hash: '6cee77', title: '分析全院支付率与亏损TOP病组', date: '2026-10-09 09:30:00' },
      { id: 'HUB-425a63', code: 'HUB', name: 'AI 中枢', hash: '425a63', title: '协同审核 DZBL-7 并联动查询结算清单状态', date: '2026-10-08 14:15:00' },
    ];
    for (const s of hubSessions) {
      await db.execute(
        `INSERT INTO ai_chat_sessions (session_id, channel, agent_code, agent_name, title, short_hash, turn_count, created_by, updated_at, created_at)
         VALUES (?, 'HUB', ?, ?, ?, ?, 1, 'aijg', ?, ?)`,
        [s.id, s.code, s.name, s.title, s.hash, s.date, s.date]
      );
      await db.execute(
        `INSERT INTO ai_chat_messages (id, session_id, seq_no, role, content, agent_code, agent_name, meta_json, created_at)
         VALUES (?, ?, 1, 'user', ?, ?, ?, '{}', ?)`,
        [`MSG_${uuid().slice(0, 8)}`, s.id, s.title, s.code, s.name, s.date]
      );
      await db.execute(
        `INSERT INTO ai_chat_messages (id, session_id, seq_no, role, content, agent_code, agent_name, meta_json, created_at)
         VALUES (?, ?, 2, 'assistant', ?, ?, ?, '{}', ?)`,
        [`MSG_${uuid().slice(0, 8)}`, s.id, `已完成「${s.title}」的受控检索与分析，可继续追问或跳转业务工作台核查明细。`, s.code, s.name, s.date]
      );
    }

    const initLogs = [
      { id: 'RUN-9001A', code: 'SUPERVISE_AUDIT', name: '监管审核', mode: 'CONTROLLED_RUN', cid: 'DZBL-7', inp: '执行 DZBL-7 双线审核', out: 'Batch 21 完成：医保合规关注3项，临床合理性疑点5项', ms: 1240, ts: '2026-09-06 17:16:12' },
      { id: 'RUN-9002B', code: 'COMPLIANCE_GROUP', name: '合规入组', mode: 'READ_ONLY_RUN', cid: 'DZBL-7', inp: '上海2025 DRG 2.0 确定性预分组', out: '入组 BE2_00.6（权重3.91），推演5套替代方案', ms: 420, ts: '2026-12-02 10:46:12' },
      { id: 'RUN-9003C', code: 'OPS_DECISION', name: '运营决策', mode: 'READ_ONLY_RUN', cid: 'DZBL-7', inp: '匹配 I63.502 创新药/国谈药/新优耗材', out: '命中4项诊断用药参考与5项神经介入耗材参考', ms: 315, ts: '2026-09-06 17:18:05' },
      { id: 'RUN-9004D', code: 'PORTRAIT_EXPLAIN', name: '画像解读', mode: 'READ_ONLY_RUN', cid: '', inp: '解读全院256病组支付率与亏损异常', out: '综合支付率217.05%，重点预警 IR29 股骨骨折', ms: 580, ts: '2026-09-05 14:22:30' },
      { id: 'RUN-9005E', code: 'OPS_ASSISTANT', name: '运营助手', mode: 'READ_ONLY_RUN', cid: '', inp: '联动查询结算清单上传状态与三色违规预警', out: '已同步查询一体化 MySQL 库清单上传与申诉台账', ms: 265, ts: '2026-09-04 11:08:19' },
    ];
    for (const l of initLogs) {
      await db.execute(
        `INSERT INTO ai_agent_run_logs (run_id, agent_code, agent_name, run_mode, status, operator, case_id, input_summary, output_summary, tools_used_json, duration_ms, created_at)
         VALUES (?, ?, ?, ?, 'SUCCEEDED', 'aijg', ?, ?, ?, '[]', ?, ?)`,
        [l.id, l.code, l.name, l.mode, l.cid, l.inp, l.out, l.ms, l.ts]
      );
    }

    await db.execute(
      `INSERT INTO ai_agent_tasks (task_id, session_id, title, goal, routed_agents_json, case_id, status, needs_review, result_summary, trace_json, created_by, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'WAITING_REVIEW', 1, ?, ?, 'aijg', '2027-01-12 18:00:00', '2026-12-08 14:15:00', '2026-12-08 14:15:12')`,
      [
        'TASK-A91F2C', 'HUB-425a63', '协同审核 DZBL-7 并核查支架合理性',
        '审核 DZBL-7 病历，核查蛛网膜下腔出血与支架置入矛盾并给出证据链',
        JSON.stringify([{ code: 'SUPERVISE_AUDIT', name: '监管审核' }, { code: 'COMPLIANCE_GROUP', name: '合规入组' }]),
        'DZBL-7', '已完成 Batch 21 双线审核：医保合规待研判3项、临床疑点5项（最高严重度：高），待医师复核。',
        JSON.stringify([{ tool: 'contest_case_search', status: 'SUCCESS', summary: '脱敏命中 DZBL-7' }]),
      ]
    );

    // 9. Vectorize all 14 policy documents & seed initial audits + pregroup sessions
    for (const docId of docIds) {
      await vectorizeDocument(docId);
    }

    await executeDualLineAudit('DZBL-7', 'aijg');
    await executeDualLineAudit('DZBL-12', 'aijg');
    await executeDualLineAudit('DZBL-18', 'aijg');

    const pgCaseIds = ['DZBL-7', 'DZBL-12', 'DZBL-18', 'DZBL-3', 'DZBL-9'];
    for (let idx = 0; idx < pgCaseIds.length; idx++) {
      const cid = pgCaseIds[idx];
      const row = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [cid]);
      if (!row) continue;
      const pg = runDrgPregroup({
        caseId: cid,
        primaryDiagCode: row.primary_diag_code,
        primaryDiagName: row.primary_diag_name,
        primaryProcCode: row.primary_proc_code,
        primaryProcName: row.primary_proc_name,
        diagnoses: JSON.parse(row.diagnoses_json || '[]'),
        procedures: JSON.parse(row.procedures_json || '[]'),
      });
      const sid = cid === 'DZBL-7' ? 'PG-DZBL7-MAIN' : `PG-${cid}-01`;
      const ts = cid === 'DZBL-7' ? '2026-12-02 10:46:12' : `2026-11-${String(28 - idx * 3).padStart(2, '0')} 14:20:00`;
      await db.execute(
        `INSERT INTO ai_pregroup_sessions (session_id, title, case_id, rule_set, icd_version, year_tag, dict_hash, current_version, active_drg_code, active_drg_name, active_weight, messages_json, updated_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`,
        [
          sid, `${cid} · ${row.primary_diag_name}`, cid, pg.ruleSet, pg.icdVersion, pg.yearTag, pg.dictHash,
          pg.drgCode, pg.drgName, pg.weight,
          JSON.stringify([{ role: 'assistant', content: `已完成 ${cid} 上海 2025 DRG 2.0 确定性预分组：**${pg.drgCode}（${pg.drgName}）**，权重 **${pg.weight}**。`, time: ts }]),
          ts, ts,
        ]
      );
      await db.execute(
        `INSERT INTO ai_pregroup_versions (id, session_id, version_no, change_note, primary_diag_code, primary_diag_name, primary_proc_code, primary_proc_name, mdc_code, mdc_name, adrg_code, adrg_name, drg_code, drg_name, group_status, weight, avg_fee, hist_cases, avg_los, elapsed_sec, stage_count, trace_json, alternatives_json, created_at)
         VALUES (?, ?, 1, '病例工作台结构化事实初始化', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          `PGV_${sid}_1`, sid, pg.primaryDiagCode, pg.primaryDiagName, pg.primaryProcCode, pg.primaryProcName,
          pg.mdcCode, pg.mdcName, pg.adrgCode, pg.adrgName, pg.drgCode, pg.drgName, pg.groupStatus,
          pg.weight, pg.avgFee, pg.histCases, pg.avgLos, cid === 'DZBL-7' ? 12.3 : 0.45, 13,
          JSON.stringify(pg.trace), JSON.stringify(pg.alternatives), ts,
        ]
      );
    }
  });

  console.log(`[AI Seed] Unified AI modules seeded cleanly (${nowStr()}).`);
}
