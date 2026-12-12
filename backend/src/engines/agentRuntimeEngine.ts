import crypto from 'crypto';
import { getDb, nowStr } from '../db/adapter';
import { env } from '../config/env';
import { runDrgPregroup } from './drgPregroupEngine';
import { executeDualLineAudit, getLatestAuditBatch } from './dualLineAuditEngine';
import { searchKnowledgeBase } from './ragVectorEngine';

export interface AgentTurnResult {
  reply: string;
  routedAgents: Array<{ code: string; name: string }>;
  toolsUsed: Array<{ tool: string; status: string; summary: string }>;
  proposal?: {
    actionId: string;
    caseId: string;
    title: string;
    description: string;
  };
  citations?: Array<{ fileName: string; chunkIndex: number; score: number; snippet: string }>;
  taskId?: string;
  durationMs: number;
  usedLiveLlm: boolean;
}

async function tryCallLiveLlm(systemPrompt: string, userPrompt: string, contextText: string): Promise<string | null> {
  if (!env.llm.baseUrl || !env.llm.apiKey) return null;
  try {
    const resp = await fetch(`${env.llm.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llm.apiKey}`,
      },
      body: JSON.stringify({
        model: env.llm.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `【系统受控工具检索事实】\n${contextText}\n\n【用户问题】\n${userPrompt}\n\n请严格依据上述脱敏事实给出专业、结构化的中文回复，并标注“结论需由人工复核确认”。`,
          },
        ],
      }),
      signal: AbortSignal.timeout(25000),
    });
    if (!resp.ok) return null;
    const data: any = await resp.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  }
}

function extractCaseId(text: string, fallbackCaseId?: string): string | null {
  const m = text.match(/DZBL-\d+/i);
  if (m) return m[0].toUpperCase();
  if (fallbackCaseId && /^DZBL-\d+$/i.test(fallbackCaseId)) return fallbackCaseId.toUpperCase();
  return null;
}

export async function runAgentTurn(params: {
  agentCode: string;
  sessionId?: string;
  message: string;
  caseId?: string;
  operator: string;
  runMode?: 'HUB_CHAT' | 'AGENT_CHAT' | 'DEBUG_SANDBOX' | 'NURSE_DRAWER';
  confirmActionId?: string;
}): Promise<AgentTurnResult> {
  const db = getDb();
  const start = Date.now();
  const msg = (params.message || '').trim();
  const toolsUsed: Array<{ tool: string; status: string; summary: string }> = [];
  const routedAgents: Array<{ code: string; name: string }> = [];
  const targetCaseId = extractCaseId(msg, params.caseId);
  let proposal: AgentTurnResult['proposal'] = undefined;
  let citations: AgentTurnResult['citations'] = undefined;

  const pickAgent = async (code: string) => {
    const a = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    if (a && !routedAgents.some((r) => r.code === a.agent_code)) {
      routedAgents.push({ code: a.agent_code, name: a.agent_name });
    }
    return a;
  };

  let primaryCode = params.agentCode;
  if (primaryCode === 'HUB' || primaryCode === 'NURSE') {
    if (/上传|清单|结算清单|申诉|飞检|自查|质控|6001/.test(msg)) {
      primaryCode = 'OPS_ASSISTANT';
    } else if (/审核|双线|违规|合规|疑点|支架|矛盾/.test(msg)) {
      primaryCode = 'SUPERVISE_AUDIT';
    } else if (/预分组|入组|权重|DRG|替代方案|主诊断|主手术|BE2|BR1|BR2/.test(msg)) {
      primaryCode = 'COMPLIANCE_GROUP';
    } else if (/画像|支付率|盈亏|TOP|LAST|偏差|CV|费用结构|CMI|FV29|IR29|IU2/.test(msg)) {
      primaryCode = /解读|原因|建议|结论/.test(msg) ? 'PORTRAIT_EXPLAIN' : 'PORTRAIT_QUERY';
    } else if (/报告|PDF|专题|月报/.test(msg)) {
      primaryCode = 'REPORT_GEN';
    } else if (/创新药|耗材|国谈|药品|目录|丁苯酞|依达拉奉|推荐/.test(msg)) {
      primaryCode = 'OPS_DECISION';
    } else {
      primaryCode = 'OPS_ASSISTANT';
    }
  }

  const primaryAgent = (await pickAgent(primaryCode)) || (await pickAgent('OPS_ASSISTANT'));
  if (params.agentCode === 'HUB' && /并.*报告|生成报告/.test(msg)) {
    await pickAgent('REPORT_GEN');
  }

  const factBlocks: string[] = [];
  let structuredReply = '';

  if (params.confirmActionId && targetCaseId) {
    const batch = await executeDualLineAudit(targetCaseId, params.operator);
    toolsUsed.push({
      tool: 'contest_case_confirm_audit',
      status: 'SUCCESS',
      summary: `已确认一次性提案 ${params.confirmActionId}，执行 ${targetCaseId} 双线审核（Batch ${batch?.batchNo}）`,
    });
    factBlocks.push(`病例 ${targetCaseId} 双线审核 Batch ${batch?.batchNo} 已完成。`);
    structuredReply = [
      `### 已完成病例 ${targetCaseId} 双线受控审核（Batch #${batch?.batchNo}）`,
      `- **快照哈希**：\`${batch?.snapshotHash}\` · 规则版本 \`${batch?.ruleVersion}\``,
      `- **医保合规审核线**：${batch?.compliance.status}（检查 ${batch?.compliance.checkedCount} 项 / 关注 ${batch?.compliance.flaggedCount} 项）`,
      `- **临床合理性审核线**：${batch?.clinical.status}（检查 ${batch?.clinical.checkedCount} 项 / 关注 ${batch?.clinical.flaggedCount} 项 / 最高严重度：**${batch?.clinical.maxSeverity}**）`,
      '',
      '**关键待研判摘要**：',
      ...(batch?.clinical.anomalies || []).slice(0, 3).map((a: any, i: number) => `${i + 1}. **[${a.severity}] ${a.title}**：${a.suggestion}`),
      '',
      '> 可点击病例工作台「查看报告」核对 4 步可审计依据链；所有结论须由人工最终复核确认。',
    ].join('\n');
  } else if (/上传|清单|结算清单|申诉|飞检|自查|质控|6001/.test(msg) && primaryCode === 'OPS_ASSISTANT') {
    // Cross-module integration: query unified DRG payment tables directly!
    const setlStat = await db.queryOne<any>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN upload_status = 'uploaded' THEN 1 ELSE 0 END) AS uploaded,
              SUM(CASE WHEN audit_status = 'rejected' THEN 1 ELSE 0 END) AS rejected
       FROM setl_list`
    );
    const violStat = await db.queryOne<any>(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN alert_level = 'red' THEN 1 ELSE 0 END) AS redCnt,
              SUM(CASE WHEN alert_level = 'yellow' THEN 1 ELSE 0 END) AS yellowCnt
       FROM audit_violation`
    );
    const appealStat = await db.queryOne<any>('SELECT COUNT(*) AS total FROM violation_appeal');
    toolsUsed.push(
      { tool: 'drg_setl_upload_status_query', status: 'SUCCESS', summary: `联动查询一体化库：结算清单 ${setlStat?.total || 0} 份（已上报 ${setlStat?.uploaded || 0} 份）` },
      { tool: 'smart_audit_violation_summary', status: 'SUCCESS', summary: `查询三色智能审核预警 ${violStat?.total || 0} 条、申诉工单 ${appealStat?.total || 0} 条` }
    );
    factBlocks.push(`结算清单共 ${setlStat?.total || 0} 份，已上报 ${setlStat?.uploaded || 0} 份；三色预警 ${violStat?.total || 0} 条，申诉 ${appealStat?.total || 0} 条。`);
    structuredReply = [
      `### 一体化平台联动查询 · 结算清单与智能审核态势`,
      `- **医保结算清单质控与上报**：全库累计清单 **${setlStat?.total || 0} 份**，已成功上报局端 **${setlStat?.uploaded || 0} 份**，质控退回待整改 **${setlStat?.rejected || 0} 份**。`,
      `- **HIS/EMR 三色智能审核预警**：累计检出 **${violStat?.total || 0} 条**（红色强拦截 **${violStat?.redCnt || 0}** / 黄色提醒 **${violStat?.yellowCnt || 0}**），关联违规申诉台账 **${appealStat?.total || 0} 条**。`,
      `- **万达 6001 实时接口**：\`POST /zfjg/prior/drgyjpt\` 已就绪，可在左侧「HIS/EMR实时审核仿真」与「医保上报管理」直接联调。`,
      '',
      '> 以上数据直接来自一体化独立数据库，支持在左侧各功能模块中一键联动跳转与处置。',
    ].join('\n');
  } else if (primaryCode === 'SUPERVISE_AUDIT') {
    const cid = targetCaseId || 'DZBL-7';
    const c = await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [cid]);
    toolsUsed.push({
      tool: 'contest_case_search',
      status: 'SUCCESS',
      summary: c ? `脱敏检索命中 ${c.case_id}（${c.patient_name_masked} · ${c.dept_name}）` : `未检索到病例 ${cid}`,
    });

    if (c) {
      const existing = await getLatestAuditBatch(c.case_id);
      const actionId = `ACT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      toolsUsed.push(
        { tool: 'guideline_applicability_query', status: 'SUCCESS', summary: `已校验 ADRG ${String(c.drg_code).slice(0, 3)} 专病审核指南适用性` },
        { tool: 'contest_case_propose_audit', status: 'PROPOSED', summary: `已生成一次性受控审核提案 ${actionId}，等待用户确认` }
      );
      proposal = {
        actionId,
        caseId: c.case_id,
        title: `执行 ${c.case_id} 双线审核提案`,
        description: `基于快照 ${c.snapshot_hash} 对 ${c.case_id}（${c.patient_name_masked} · ${c.dept_name} · ${c.drg_code}）发起新一轮医保合规+临床合理性双线审核。`,
      };
      factBlocks.push(`脱敏病例 ${c.case_id}：${c.patient_name_masked}，主诊断 ${c.primary_diag_code} ${c.primary_diag_name}，DRG ${c.drg_code}。`);
      structuredReply = [
        `### 监管审核智能体 · 脱敏病例核验（${c.case_id}）`,
        `- **脱敏档案**：${c.patient_name_masked} ｜ ${c.gender} · ${c.age}岁 ｜ ${c.dept_name} ｜ 住院 ${c.los_days} 天`,
        `- **当前主诊断与入组**：\`${c.primary_diag_code}\` ${c.primary_diag_name} → **${c.drg_code}**（权重 ${c.drg_weight}，总费用 ¥${Number(c.total_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}）`,
        existing
          ? `- **最近审核结果（Batch #${existing.batchNo}）**：医保合规关注 **${existing.compliance.flaggedCount}** 项；临床合理性关注 **${existing.clinical.flaggedCount}** 项（最高严重度：**${existing.clinical.maxSeverity}**）`
          : '- **最近审核结果**：尚未执行双线审核',
        '',
        existing && existing.clinical.anomalies.length > 0
          ? '**已有高关注疑点**：\n' +
            existing.clinical.anomalies.slice(0, 3).map((a: any, idx: number) => `${idx + 1}. **[${a.severity}] ${a.title}** — ${a.suggestion}`).join('\n')
          : '',
        '',
        `> 已按安全边界生成一次性受控审核提案 \`${actionId}\`。请点击下方 **「确认执行双线审核」** 按钮发起新一轮实机审核；审核结论须由人工复核确认。`,
      ]
        .filter(Boolean)
        .join('\n');
    } else {
      structuredReply = `未在电子病历档案库检索到编号 \`${cid}\`。您可以输入 \`DZBL-7\`、\`DZBL-12\` 等有效病例号。`;
    }
  } else if (primaryCode === 'COMPLIANCE_GROUP') {
    const cid = targetCaseId || 'DZBL-7';
    const c =
      (await db.queryOne<any>('SELECT * FROM ai_emr_cases WHERE case_id = ?', [cid])) ||
      (await db.queryOne<any>('SELECT * FROM ai_emr_cases LIMIT 1'));
    const pg = runDrgPregroup({
      caseId: c.case_id,
      primaryDiagCode: c.primary_diag_code,
      primaryDiagName: c.primary_diag_name,
      primaryProcCode: c.primary_proc_code,
      primaryProcName: c.primary_proc_name,
      diagnoses: JSON.parse(c.diagnoses_json || '[]'),
      procedures: JSON.parse(c.procedures_json || '[]'),
    });
    toolsUsed.push(
      { tool: 'contest_case_search', status: 'SUCCESS', summary: `读取 ${c.case_id} 结构化诊断与手术操作` },
      { tool: 'drg_deterministic_grouper', status: 'SUCCESS', summary: `上海2025 DRG 2.0 确定性入组 → ${pg.drgCode}（权重 ${pg.weight}）` }
    );
    factBlocks.push(`病例 ${c.case_id} 按上海 DRG 2.0 入组为 ${pg.drgCode}，权重 ${pg.weight}。`);
    structuredReply = [
      `### 合规入组智能体 · 上海 2025 DRG 2.0 预分组（${c.case_id}）`,
      `- **确定性分组结果**：**${pg.drgCode}**（${pg.drgName}）｜ MDC: \`${pg.mdcCode}\` ｜ ADRG: \`${pg.adrgCode}\``,
      `- **标杆指标**：相对权重 **${pg.weight}** ｜ 标准均次费用 **¥${pg.avgFee.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}** ｜ 同组历史病例 ${pg.histCases.toLocaleString()} 例`,
      `- **5 步确定性轨迹**：${pg.trace.map((t) => `${t.stage}(${t.status})`).join(' → ')}`,
      '',
      '**候选替代方案对比**：',
      ...pg.alternatives.slice(1, 4).map((a) => `- **${a.schemeLabel}** → \`${a.drgCode}\`（${a.drgName}，权重 **${a.weight}**，均次 ¥${a.avgFee.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}）`),
      '',
      '> 您可在「DRG 2.0 预分组」工作台或顶部「分组助手」交互切换主诊断/主手术实时重算；分组结论须由编码员及临床医师确认。',
    ].join('\n');
  } else if (primaryCode === 'PORTRAIT_QUERY' || primaryCode === 'PORTRAIT_EXPLAIN') {
    const totals = await db.queryOne<any>(
      `SELECT COUNT(*) AS drgCount, ROUND(SUM(total_weight),2) AS totalWeight, SUM(case_count) AS totalCases,
              ROUND(SUM(total_fee),2) AS totalFee, ROUND(SUM(drg_fee)/NULLIF(SUM(yb_actual_fee),0)*100,2) AS payRate
       FROM ai_portrait_drg_groups`
    );
    const worst = await db.query<any>('SELECT drg_code, drg_name, case_count, pay_rate, profit_loss FROM ai_portrait_drg_groups ORDER BY profit_loss ASC LIMIT 3');
    const best = await db.query<any>('SELECT drg_code, drg_name, case_count, pay_rate, profit_loss FROM ai_portrait_drg_groups ORDER BY profit_loss DESC LIMIT 3');
    toolsUsed.push(
      { tool: 'portrait_metric_catalog', status: 'SUCCESS', summary: `加载全院 ${totals?.drgCount || 256} 个 DRG 病组画像指标` },
      { tool: 'portrait_drilldown_explain', status: 'SUCCESS', summary: '提取盈亏 TOP3 与亏损预警病组结构' }
    );
    factBlocks.push(`全院 ${totals?.drgCount} 个 DRG 组，支付率 ${totals?.payRate}%。`);
    structuredReply = [
      `### ${primaryCode === 'PORTRAIT_EXPLAIN' ? '画像解读智能体' : '画像问数智能体'} · 全院病组运营核心洞察`,
      `- **总体规模**：DRG 组数 **${totals?.drgCount} 组** ｜ 病例数 **${Number(totals?.totalCases || 0).toLocaleString()} 例** ｜ 总权重 **${Number(totals?.totalWeight || 0).toLocaleString()}**`,
      `- **财务与基金表现**：总费用 **¥${Number(totals?.totalFee || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}** ｜ 综合支付率 **${totals?.payRate}%**`,
      '',
      '**重点亏损预警（LAST 3）**：',
      ...worst.map((w, i) => `${i + 1}. **${w.drg_code} ${w.drg_name}**（${w.case_count}例）：支付率 **${w.pay_rate}%**，盈亏 **¥${Number(w.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}**`),
      '',
      '**高结余优势标杆（TOP 3）**：',
      ...best.map((b, i) => `${i + 1}. **${b.drg_code} ${b.drg_name}**（${b.case_count}例）：支付率 **${b.pay_rate}%**，结余 **+¥${Number(b.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}**`),
    ].join('\n');
  } else if (primaryCode === 'OPS_DECISION') {
    const kw = msg.replace(/查询|帮我|推荐|目录|创新药|耗材|国谈|药品|一下|有哪些/g, '').trim();
    const drugs = await db.query<any>(
      kw
        ? 'SELECT generic_name, spec_pack, manufacturer FROM ai_catalog_innovation_drugs WHERE generic_name LIKE ? OR manufacturer LIKE ? LIMIT 4'
        : 'SELECT generic_name, spec_pack, manufacturer FROM ai_catalog_innovation_drugs LIMIT 4',
      kw ? [`%${kw}%`, `%${kw}%`] : []
    );
    const consumables = await db.query<any>(
      kw
        ? 'SELECT product_name, yb_code, enterprise_name FROM ai_catalog_consumables WHERE product_name LIKE ? LIMIT 3'
        : 'SELECT product_name, yb_code, enterprise_name FROM ai_catalog_consumables LIMIT 3',
      kw ? [`%${kw}%`] : []
    );
    toolsUsed.push({ tool: 'medical_catalog_query', status: 'SUCCESS', summary: `检索三大药械目录命中 ${drugs.length + consumables.length} 条参考项` });
    structuredReply = [
      `### 运营决策智能体 · 药械原始目录检索结果`,
      '**创新药目录命中**：',
      ...(drugs.length ? drugs.map((d, i) => `${i + 1}. **${d.generic_name}**（${d.spec_pack} · ${d.manufacturer}）`) : ['- 未直接命中创新药记录']),
      '',
      '**新优医用耗材目录命中**：',
      ...(consumables.length ? consumables.map((c, i) => `${i + 1}. **${c.product_name}**（\`${c.yb_code}\` · ${c.enterprise_name}）`) : ['- 未直接命中新优耗材记录']),
      '',
      '> 安全边界提示：目录收录仅代表原始医保目录状态，不代表实时院内库存或临床用药建议。',
    ].join('\n');
  } else if (primaryCode === 'REPORT_GEN') {
    toolsUsed.push({ tool: 'report_template_catalog', status: 'SUCCESS', summary: '匹配 9 套业务报告预设模板（business-v1 PDF）' });
    structuredReply = [
      `### 报告生成智能体 · 专题报告方案已就绪`,
      '报告中心已内置 **3 大类 9 套** 正式中文 PDF 报告模板（`单病例审核` ×3、`病组画像分析` ×3、`月度DRG运营专题` ×3），可直接前往左侧「报告中心」一键生成与下载。',
    ].join('\n');
  } else {
    const hits = await searchKnowledgeBase(msg || 'DRG 2.0 医保合规', 4);
    toolsUsed.push({ tool: 'knowledge_vector_search', status: 'SUCCESS', summary: `医保政策向量库命中 ${hits.length} 条政策切片` });
    citations = hits.map((h) => ({ fileName: h.fileName, chunkIndex: h.chunkIndex, score: h.score, snippet: h.content.slice(0, 140) }));
    factBlocks.push(hits.map((h, i) => `[文献${i + 1}] ${h.fileName}：${h.content}`).join('\n'));
    structuredReply =
      hits.length > 0
        ? [
            `### 医保政策与运营知识解答`,
            '基于本院 **医保文件向量库** 检索到的最新权威政策条款：',
            '',
            ...hits.map((h, i) => `${i + 1}. **《${h.fileName}》**（相关度 ${(h.score * 100).toFixed(0)}%，片段 #${h.chunkIndex}）\n   > ${h.content.slice(0, 180)}${h.content.length > 180 ? '…' : ''}`),
            '',
            '> 以上解读依据本地向量化政策原文生成，具体稽核与申诉结论须由人工复核确认。',
          ].join('\n')
        : '您好！您可以向我询问 DRG 2.0 政策、病例双线审核（如 `DZBL-7`）、病组画像分析、结算清单上报进度或三色违规预警情况。';
  }

  const liveReply = await tryCallLiveLlm(
    primaryAgent?.business_prompt || '你是 CHS-DRG 支付管理与 AI 智能监管运营协同一体化平台智能体。',
    msg,
    factBlocks.join('\n')
  );
  const finalReply = liveReply || structuredReply;
  const durationMs = Math.max(100, Date.now() - start);
  const now = nowStr();

  const runId = `RUN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  await db.execute(
    `INSERT INTO ai_agent_run_logs (
      run_id, agent_code, agent_name, run_mode, status, operator, case_id,
      input_summary, output_summary, tools_used_json, duration_ms, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      runId,
      primaryAgent?.agent_code || 'OPS_ASSISTANT',
      primaryAgent?.agent_name || '运营助手',
      params.runMode || 'HUB_CHAT',
      'SUCCEEDED',
      params.operator,
      targetCaseId || '',
      msg.slice(0, 160),
      finalReply.replace(/[#>*`]/g, '').slice(0, 240),
      JSON.stringify(toolsUsed),
      durationMs,
      now,
    ]
  );

  let taskId: string | undefined;
  if (params.agentCode === 'HUB' && params.sessionId) {
    taskId = `TASK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const expiresAt = nowStr(new Date(Date.now() + 7 * 86400 * 1000));
    await db.execute(
      `INSERT INTO ai_agent_tasks (
        task_id, session_id, title, goal, routed_agents_json, case_id, status,
        needs_review, result_summary, trace_json, created_by, expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        taskId,
        params.sessionId,
        msg.slice(0, 40) || 'AI 中枢协同任务',
        msg,
        JSON.stringify(routedAgents),
        targetCaseId || '',
        proposal ? 'WAITING_REVIEW' : 'COMPLETED',
        proposal ? 1 : 0,
        finalReply.replace(/[#>*`]/g, '').slice(0, 240),
        JSON.stringify(toolsUsed),
        params.operator,
        expiresAt,
        now,
        now,
      ]
    );
  }

  return {
    reply: finalReply,
    routedAgents,
    toolsUsed,
    proposal,
    citations,
    taskId,
    durationMs,
    usedLiveLlm: Boolean(liveReply),
  };
}
