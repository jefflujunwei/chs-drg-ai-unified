import { Router } from 'express';
import crypto from 'crypto';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../db/adapter';
import { requireAuth } from '../middleware/authMiddleware';
import { runAgentTurn } from '../engines/agentRuntimeEngine';

const router = Router();
router.use(requireAuth);

function formatAgent(a: any) {
  return {
    agentCode: a.agent_code,
    agentName: a.agent_name,
    domainId: a.domain_id,
    domainName: a.domain_name,
    description: a.description,
    entryPath: a.entry_path,
    runMode: a.run_mode,
    published: Boolean(Number(a.published)),
    enabled: Boolean(Number(a.enabled)),
    draftVersion: Number(a.draft_version),
    publishedVersion: a.published_version,
    modelLabel: a.model_label,
    capabilities: JSON.parse(a.capabilities_json || '[]'),
    defaultPrompt: a.default_prompt,
    businessPrompt: a.business_prompt,
    safetyRules: a.safety_rules,
    safetyBoundary: a.safety_boundary,
    tools: JSON.parse(a.tools_json || '[]'),
    maxDurationSec: Number(a.max_duration_sec),
    maxModelTurns: Number(a.max_model_turns),
    maxToolCalls: Number(a.max_tool_calls),
    orbitAngle: Number(a.orbit_angle),
    updatedAt: a.updated_at,
  };
}

const listAgentsHandler = async (req: any, res: any, next: any) => {
  try {
    const db = getDb();
    const keyword = String(req.query.keyword || '').trim();
    const status = String(req.query.status || 'ALL').trim();
    const rows = await db.query<any>('SELECT * FROM ai_agents ORDER BY orbit_angle ASC');
    let list = rows.map(formatAgent);
    if (keyword) {
      const k = keyword.toLowerCase();
      list = list.filter(
        (a) =>
          a.agentName.toLowerCase().includes(k) ||
          a.agentCode.toLowerCase().includes(k) ||
          a.description.toLowerCase().includes(k) ||
          a.domainName.toLowerCase().includes(k)
      );
    }
    if (status === 'PUBLISHED') list = list.filter((a) => a.published);
    if (status === 'UNPUBLISHED') list = list.filter((a) => !a.published);
    res.json({
      code: 200,
      data: {
        total: rows.length,
        publishedCount: rows.filter((r) => Number(r.published)).length,
        unpublishedCount: rows.filter((r) => !Number(r.published)).length,
        list,
      },
    });
  } catch (err) {
    next(err);
  }
};

router.get('/contest/agents', listAgentsHandler);
router.get('/ai/agent-platform/agents', listAgentsHandler);

router.get('/contest/agents/run-logs', async (req, res, next) => {
  try {
    const db = getDb();
    const { agentCode = '', runMode = '', status = '', startDate = '', endDate = '' } = req.query as Record<string, string>;
    const where = ['1=1'];
    const params: any[] = [];
    if (agentCode.trim()) { where.push('agent_code = ?'); params.push(agentCode.trim()); }
    if (runMode.trim()) { where.push('run_mode = ?'); params.push(runMode.trim()); }
    if (status.trim()) { where.push('status = ?'); params.push(status.trim()); }
    if (startDate.trim()) { where.push('created_at >= ?'); params.push(`${startDate} 00:00:00`); }
    if (endDate.trim()) { where.push('created_at <= ?'); params.push(`${endDate} 23:59:59`); }

    const rows = await db.query<any>(
      `SELECT * FROM ai_agent_run_logs WHERE ${where.join(' AND ')} ORDER BY created_at DESC LIMIT 100`,
      params
    );
    res.json({
      code: 200,
      data: rows.map((r) => ({
        runId: r.run_id,
        agentCode: r.agent_code,
        agentName: r.agent_name,
        runMode: r.run_mode,
        status: r.status,
        operator: r.operator,
        caseId: r.case_id,
        inputSummary: r.input_summary,
        outputSummary: r.output_summary,
        toolsUsed: JSON.parse(r.tools_used_json || '[]'),
        durationMs: Number(r.duration_ms),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/agents/:agentCode', async (req, res, next) => {
  try {
    const db = getDb();
    const row = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [req.params.agentCode]);
    if (!row) { res.status(404).json({ code: 404, msg: '智能体不存在' }); return; }
    res.json({ code: 200, data: formatAgent(row) });
  } catch (err) {
    next(err);
  }
});

router.put('/contest/agents/:agentCode/draft', async (req, res, next) => {
  try {
    const db = getDb();
    const code = req.params.agentCode;
    const row = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    if (!row) { res.status(404).json({ code: 404, msg: '智能体不存在' }); return; }
    const b = req.body || {};
    const nextVer = Number(row.draft_version || 1) + 1;
    await db.execute(
      `UPDATE ai_agents SET agent_name = ?, description = ?, business_prompt = ?, tools_json = ?,
       max_duration_sec = ?, max_model_turns = ?, max_tool_calls = ?, draft_version = ?, updated_at = ? WHERE agent_code = ?`,
      [
        String(b.agentName || row.agent_name).slice(0, 40),
        String(b.description || row.description).slice(0, 1000),
        String(b.businessPrompt ?? row.business_prompt).slice(0, 16000),
        JSON.stringify(Array.isArray(b.tools) ? b.tools : JSON.parse(row.tools_json || '[]')),
        Number(b.maxDurationSec || row.max_duration_sec),
        Number(b.maxModelTurns || row.max_model_turns),
        Number(b.maxToolCalls || row.max_tool_calls),
        nextVer,
        nowStr(),
        code,
      ]
    );
    const updated = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    res.json({ code: 200, msg: `草稿 v${nextVer} 已保存`, data: formatAgent(updated) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/agents/:agentCode/validate', (req, res) => {
  const b = req.body || {};
  const issues: string[] = [];
  if (!b.agentName || String(b.agentName).trim().length < 2) issues.push('Agent 名称长度至少 2 个字符');
  if (!b.businessPrompt || String(b.businessPrompt).trim().length < 20) issues.push('业务提示词内容过短');
  if (Number(b.maxDurationSec) < 10 || Number(b.maxDurationSec) > 600) issues.push('最长运行时间须在 10-600 秒之间');
  res.json({ code: 200, data: { valid: issues.length === 0, issues, checkedAt: nowStr() } });
});

router.post('/contest/agents/:agentCode/publish', async (req, res, next) => {
  try {
    const db = getDb();
    const code = req.params.agentCode;
    const row = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    if (!row) { res.status(404).json({ code: 404, msg: '智能体不存在' }); return; }
    const pubVer = `v${row.draft_version} · ${crypto.randomBytes(4).toString('hex')}`;
    await db.execute('UPDATE ai_agents SET published = 1, enabled = 1, published_version = ?, updated_at = ? WHERE agent_code = ?', [pubVer, nowStr(), code]);
    const updated = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    res.json({ code: 200, msg: `已发布版本 ${pubVer}`, data: formatAgent(updated) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/agents/:agentCode/toggle', async (req, res, next) => {
  try {
    const db = getDb();
    const code = req.params.agentCode;
    const row = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    if (!row) { res.status(404).json({ code: 404, msg: '智能体不存在' }); return; }
    const nextEnabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : Number(row.enabled) ? 0 : 1;
    await db.execute('UPDATE ai_agents SET enabled = ?, updated_at = ? WHERE agent_code = ?', [nextEnabled, nowStr(), code]);
    const updated = await db.queryOne<any>('SELECT * FROM ai_agents WHERE agent_code = ?', [code]);
    res.json({ code: 200, msg: nextEnabled ? '智能体已启用' : '智能体已停用', data: formatAgent(updated) });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/agents/:agentCode/debug', async (req, res, next) => {
  try {
    const result = await runAgentTurn({
      agentCode: req.params.agentCode,
      message: String(req.body?.message || '请介绍你的职责并执行一次测试查询'),
      caseId: req.body?.caseId ? String(req.body.caseId) : undefined,
      operator: req.user?.username || 'aijg',
      runMode: 'DEBUG_SANDBOX',
    });
    res.json({ code: 200, data: result });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/chat/sessions', async (req, res, next) => {
  try {
    const db = getDb();
    const channel = String(req.query.channel || 'HUB');
    const rows = await db.query<any>('SELECT * FROM ai_chat_sessions WHERE channel = ? ORDER BY updated_at DESC LIMIT 50', [channel]);
    res.json({ code: 200, data: rows });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/chat/sessions/:sessionId/messages', async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>('SELECT * FROM ai_chat_messages WHERE session_id = ? ORDER BY seq_no ASC', [req.params.sessionId]);
    res.json({
      code: 200,
      data: rows.map((r) => ({
        id: r.id,
        role: r.role,
        content: r.content,
        agentCode: r.agent_code,
        agentName: r.agent_name,
        meta: JSON.parse(r.meta_json || '{}'),
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/chat/sessions', async (req, res, next) => {
  try {
    const db = getDb();
    const channel = String(req.body?.channel || 'HUB');
    const agentCode = String(req.body?.agentCode || 'HUB');
    const agentRow = agentCode !== 'HUB' ? await db.queryOne<any>('SELECT agent_name FROM ai_agents WHERE agent_code = ?', [agentCode]) : null;
    const agentName = agentRow?.agent_name || (channel === 'POLICY' ? '医保政策AI助手' : 'AI 中枢');
    const hash = crypto.randomBytes(3).toString('hex');
    const sessionId = `${channel}-${hash}`;
    const now = nowStr();
    await db.execute(
      `INSERT INTO ai_chat_sessions (session_id, channel, agent_code, agent_name, title, short_hash, turn_count, created_by, updated_at, created_at)
       VALUES (?, ?, ?, ?, '新对话', ?, 0, ?, ?, ?)`,
      [sessionId, channel, agentCode, agentName, hash, req.user?.username || 'aijg', now, now]
    );
    const row = await db.queryOne<any>('SELECT * FROM ai_chat_sessions WHERE session_id = ?', [sessionId]);
    res.json({ code: 200, data: row });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/chat/send', async (req, res, next) => {
  try {
    const db = getDb();
    const { sessionId, agentCode = 'HUB', channel = 'HUB', message, caseId, confirmActionId } = req.body || {};
    const msgText = String(message || '').trim();
    if (!msgText && !confirmActionId) { res.status(400).json({ code: 400, msg: '请输入消息内容' }); return; }

    const now = nowStr();
    let sid = sessionId;
    if (!sid) {
      const hash = crypto.randomBytes(3).toString('hex');
      sid = `${channel}-${hash}`;
      const aRow = agentCode !== 'HUB' ? await db.queryOne<any>('SELECT agent_name FROM ai_agents WHERE agent_code = ?', [agentCode]) : null;
      await db.execute(
        `INSERT INTO ai_chat_sessions (session_id, channel, agent_code, agent_name, title, short_hash, turn_count, created_by, updated_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
        [sid, channel, agentCode, aRow?.agent_name || (channel === 'POLICY' ? '医保政策AI助手' : 'AI 中枢'), msgText.slice(0, 26) || '新对话', hash, req.user?.username || 'aijg', now, now]
      );
    }

    const seqRow = await db.queryOne<{ maxSeq: number }>('SELECT COALESCE(MAX(seq_no), 0) AS maxSeq FROM ai_chat_messages WHERE session_id = ?', [sid]);
    const nextSeq = Number(seqRow?.maxSeq || 0) + 1;

    const displayUserMsg = confirmActionId ? `确认执行受控提案 ${confirmActionId}（${caseId || 'DZBL-7'}）` : msgText;
    await db.execute(
      'INSERT INTO ai_chat_messages (id, session_id, seq_no, role, content, agent_code, agent_name, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [`MSG_${uuid().slice(0, 10)}`, sid, nextSeq, 'user', displayUserMsg, agentCode, '', '{}', now]
    );

    const effectiveAgentCode = channel === 'POLICY' ? 'OPS_ASSISTANT' : agentCode;
    const result = await runAgentTurn({
      agentCode: effectiveAgentCode,
      sessionId: sid,
      message: displayUserMsg,
      caseId,
      confirmActionId,
      operator: req.user?.username || 'aijg',
      runMode: agentCode === 'HUB' ? 'HUB_CHAT' : 'AGENT_CHAT',
    });

    const routedName = result.routedAgents[0]?.name || 'AI 中枢';
    const routedCode = result.routedAgents[0]?.code || effectiveAgentCode;
    const replyNow = nowStr();
    const metaObj = {
      routedAgents: result.routedAgents,
      toolsUsed: result.toolsUsed,
      proposal: result.proposal,
      citations: result.citations,
      taskId: result.taskId,
      durationMs: result.durationMs,
    };

    await db.execute(
      'INSERT INTO ai_chat_messages (id, session_id, seq_no, role, content, agent_code, agent_name, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [`MSG_${uuid().slice(0, 10)}`, sid, nextSeq + 1, 'assistant', result.reply, routedCode, routedName, JSON.stringify(metaObj), replyNow]
    );

    const sess = await db.queryOne<any>('SELECT * FROM ai_chat_sessions WHERE session_id = ?', [sid]);
    const nextTitle = sess?.title === '新对话' ? displayUserMsg.slice(0, 28) : sess?.title;
    await db.execute('UPDATE ai_chat_sessions SET title = ?, turn_count = turn_count + 1, updated_at = ? WHERE session_id = ?', [nextTitle || '协同对话', replyNow, sid]);

    res.json({ code: 200, data: { sessionId: sid, reply: result.reply, agentCode: routedCode, agentName: routedName, meta: metaObj, createdAt: replyNow } });
  } catch (err) {
    next(err);
  }
});

router.get('/contest/tasks', async (req, res, next) => {
  try {
    const db = getDb();
    const status = String(req.query.status || '').trim();
    const where = ['1=1'];
    const params: any[] = [];
    if (status && status !== 'ALL') { where.push('status = ?'); params.push(status); }
    const rows = await db.query<any>(`SELECT * FROM ai_agent_tasks WHERE ${where.join(' AND ')} ORDER BY updated_at DESC LIMIT 50`, params);
    const list = rows.map((r) => ({
      taskId: r.task_id,
      sessionId: r.session_id,
      title: r.title,
      goal: r.goal,
      routedAgents: JSON.parse(r.routed_agents_json || '[]'),
      caseId: r.case_id,
      status: r.status,
      needsReview: Boolean(Number(r.needs_review)),
      resultSummary: r.result_summary,
      trace: JSON.parse(r.trace_json || '[]'),
      createdBy: r.created_by,
      expiresAt: r.expires_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
    res.json({
      code: 200,
      data: {
        kpis: {
          activeTotal: list.length,
          runningCount: list.filter((t) => t.status === 'RUNNING').length,
          pendingReviewCount: list.filter((t) => t.needsReview || t.status === 'WAITING_REVIEW').length,
        },
        list,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/contest/tasks/:taskId/review', async (req, res, next) => {
  try {
    const db = getDb();
    await db.execute('UPDATE ai_agent_tasks SET status = ?, needs_review = 0, updated_at = ? WHERE task_id = ?', ['COMPLETED', nowStr(), req.params.taskId]);
    res.json({ code: 200, msg: '任务已复核确认' });
  } catch (err) {
    next(err);
  }
});

export default router;
