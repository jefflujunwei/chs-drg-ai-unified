<template>
  <div class="hub-chat-shell">
    <!-- Left Dark Session Sidebar -->
    <aside class="hub-sidebar">
      <div class="hs-top">
        <div class="hs-title">{{ currentTitle }}</div>
        <el-button type="primary" size="small" style="width: 100%" @click="createNewSession">
          <el-icon style="margin-right: 4px"><Plus /></el-icon> 新建对话
        </el-button>
      </div>

      <div class="hs-sec-label">会话记录（{{ sessions.length }}）</div>
      <el-scrollbar class="hs-list">
        <div
          v-for="s in sessions"
          :key="s.session_id"
          class="hs-item"
          :class="{ active: activeSessionId === s.session_id }"
          @click="selectSession(s.session_id)"
        >
          <div class="hs-item-top">
            <span class="hs-agent-tag">{{ s.agent_name }} · {{ s.short_hash }}</span>
            <span class="hs-turns">{{ s.turn_count }}轮</span>
          </div>
          <div class="hs-item-title">{{ s.title }}</div>
          <div class="hs-item-time">{{ String(s.updated_at || '').slice(5, 16) }}</div>
        </div>
      </el-scrollbar>

      <div class="hs-bottom">
        <el-button text size="small" style="color: #93c5fd" @click="router.push('/contest/home')">
          ← 返回智能体全景
        </el-button>
        <el-button text size="small" style="color: #93c5fd" @click="router.push('/contest/tasks')">
          任务台账
        </el-button>
      </div>
    </aside>

    <!-- Right Workspace -->
    <section class="hub-workspace">
      <div class="hw-header">
        <div>
          <span class="hw-eyebrow">YOUR AI WORKSPACE</span>
          <h2>{{ currentAgentCode === 'HUB' ? 'AI 中枢 · 一个目标，多种专业能力' : `${currentTitle} · 专业智能体协同` }}</h2>
        </div>
        <div class="hw-controls">
          <el-select v-model="selectedCaseId" size="small" placeholder="关联病例（可选）" clearable style="width: 165px">
            <el-option label="DZBL-7（神经内科·脑梗死）" value="DZBL-7" />
            <el-option label="DZBL-12（呼吸科·重症肺炎）" value="DZBL-12" />
            <el-option label="DZBL-18（普外科·结肠肿瘤）" value="DZBL-18" />
          </el-select>
          <el-button size="small" plain @click="router.push('/contest/tasks')">查看协同任务</el-button>
        </div>
      </div>

      <!-- Messages or Welcome Starters -->
      <div class="hw-messages" ref="msgScrollRef">
        <div v-if="messages.length === 0" class="hw-welcome">
          <div class="welcome-badge">统一智能体运行时 · 工具受控调用 · 全程可审计</div>
          <h3>告诉我您的监管或运营目标</h3>
          <p>中枢将自动识别意图、调度对应专业智能体并在安全边界内输出脱敏事实与可审计依据链。</p>
          <div class="starter-grid">
            <div class="starter-card" @click="sendText('审核一份 DZBL-7 病历并根据结果生成报告')">
              <strong>审核病历并生成报告</strong>
              <span>自动调度监管审核 + 报告生成，生成一次性受控审核提案</span>
            </div>
            <div class="starter-card" @click="sendText('分析全院病组画像数据并给出重点亏损病组结论')">
              <strong>分析病组画像并给出结论</strong>
              <span>读取 256 病组支付率与盈亏排行，定位亏损与高 CV 异常</span>
            </div>
            <div class="starter-card" @click="sendText('查看 DZBL-7 的 DRG 2.0 预分组与替代方案，并查询推荐创新药目录')">
              <strong>多智能体协同处理目标</strong>
              <span>联合合规入组与运营决策智能体推演主诊断/主手术路径</span>
            </div>
          </div>
        </div>

        <div v-for="(m, idx) in messages" :key="idx" class="msg-row" :class="m.role">
          <div class="msg-card">
            <div class="msg-meta" v-if="m.role === 'assistant'">
              <el-tag size="small" effect="dark" type="primary">{{ m.agentName || 'AI 中枢' }}</el-tag>
              <span v-if="m.meta?.durationMs" class="meta-time">{{ m.meta.durationMs }}ms</span>
              <el-link v-if="m.meta?.taskId" type="primary" :underline="false" @click="router.push('/contest/tasks')">
                任务 {{ m.meta.taskId }}
              </el-link>
            </div>

            <!-- Tool execution trace chips -->
            <div v-if="m.meta?.toolsUsed?.length" class="tool-traces">
              <div v-for="(t, ti) in m.meta.toolsUsed" :key="ti" class="tool-chip">
                <el-icon><Operation /></el-icon>
                <code>{{ t.tool }}</code>
                <span>{{ t.summary }}</span>
              </div>
            </div>

            <div class="markdown-body" v-html="renderSimpleMarkdown(m.content)"></div>

            <!-- Controlled Audit Proposal Confirmation Card -->
            <div v-if="m.meta?.proposal" class="proposal-card">
              <div class="prop-info">
                <strong>{{ m.meta.proposal.title }}</strong>
                <span>{{ m.meta.proposal.description }}</span>
              </div>
              <el-button
                type="warning"
                size="small"
                :loading="sending"
                @click="confirmProposal(m.meta.proposal)"
              >
                确认执行双线审核（{{ m.meta.proposal.actionId }}）
              </el-button>
            </div>
          </div>
        </div>

        <div v-if="sending" class="msg-row assistant">
          <div class="msg-card">正在调度专业智能体并执行受控工具调用…</div>
        </div>
      </div>

      <!-- Composer -->
      <div class="hw-composer">
        <el-input
          v-model="inputText"
          type="textarea"
          :rows="2"
          resize="none"
          placeholder="输入协同目标（支持指定 DZBL-7 等病例号，Enter 发送，Shift+Enter 换行）"
          @keydown.enter.exact.prevent="sendText()"
        />
        <div class="composer-bar">
          <span class="safety-note">安全边界：仅脱敏检索，审核/入组结论须由人工最终确认</span>
          <el-button type="primary" :loading="sending" @click="sendText()">
            协同对话发送
          </el-button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import request from '@/api/request';
import { renderSimpleMarkdown } from '@/utils/markdown';

const route = useRoute();
const router = useRouter();

const currentAgentCode = computed(() =>
  route.params.agentCode ? String(route.params.agentCode) : 'HUB'
);

const agentNameMap: Record<string, string> = {
  HUB: 'AI 中枢',
  SUPERVISE_AUDIT: '监管审核',
  COMPLIANCE_GROUP: '合规入组',
  PORTRAIT_QUERY: '画像问数',
  PORTRAIT_EXPLAIN: '画像解读',
  OPS_ASSISTANT: '运营助手',
  OPS_EMR: '病历生成',
  OPS_DECISION: '运营决策',
  REPORT_GEN: '报告生成',
};

const currentTitle = computed(() => agentNameMap[currentAgentCode.value] || currentAgentCode.value);

const sessions = ref<any[]>([]);
const activeSessionId = ref('');
const messages = ref<any[]>([]);
const inputText = ref('');
const selectedCaseId = ref('DZBL-7');
const sending = ref(false);
const msgScrollRef = ref<HTMLElement | null>(null);

async function scrollBottom() {
  await nextTick();
  if (msgScrollRef.value) {
    msgScrollRef.value.scrollTop = msgScrollRef.value.scrollHeight;
  }
}

async function loadSessions() {
  const res: any = await request.get('/contest/chat/sessions', { params: { channel: 'HUB' } });
  sessions.value = res.data || [];
}

async function selectSession(sid: string) {
  activeSessionId.value = sid;
  const res: any = await request.get(`/contest/chat/sessions/${sid}/messages`);
  messages.value = res.data || [];
  await scrollBottom();
}

async function createNewSession() {
  const res: any = await request.post('/contest/chat/sessions', {
    channel: 'HUB',
    agentCode: currentAgentCode.value,
  });
  activeSessionId.value = res.data.session_id;
  messages.value = [];
  await loadSessions();
}

async function sendText(preset?: string) {
  const text = (preset ?? inputText.value).trim();
  if (!text || sending.value) return;
  inputText.value = '';
  messages.value.push({ role: 'user', content: text });
  await scrollBottom();
  sending.value = true;
  try {
    const res: any = await request.post('/contest/chat/send', {
      sessionId: activeSessionId.value || undefined,
      agentCode: currentAgentCode.value,
      channel: 'HUB',
      message: text,
      caseId: selectedCaseId.value || undefined,
    });
    activeSessionId.value = res.data.sessionId;
    messages.value.push({
      role: 'assistant',
      content: res.data.reply,
      agentName: res.data.agentName,
      meta: res.data.meta,
    });
    await loadSessions();
    await scrollBottom();
  } finally {
    sending.value = false;
  }
}

async function confirmProposal(proposal: any) {
  if (sending.value) return;
  sending.value = true;
  messages.value.push({
    role: 'user',
    content: `确认执行受控提案 ${proposal.actionId}（病例 ${proposal.caseId}）`,
  });
  await scrollBottom();
  try {
    const res: any = await request.post('/contest/chat/send', {
      sessionId: activeSessionId.value || undefined,
      agentCode: 'SUPERVISE_AUDIT',
      channel: 'HUB',
      caseId: proposal.caseId,
      confirmActionId: proposal.actionId,
      message: `确认执行双线审核 ${proposal.caseId}`,
    });
    activeSessionId.value = res.data.sessionId;
    messages.value.push({
      role: 'assistant',
      content: res.data.reply,
      agentName: res.data.agentName,
      meta: res.data.meta,
    });
    await loadSessions();
    await scrollBottom();
  } finally {
    sending.value = false;
  }
}

watch(currentAgentCode, () => {
  activeSessionId.value = '';
  messages.value = [];
});

onMounted(() => {
  loadSessions();
});
</script>

<style scoped>
.hub-chat-shell {
  display: flex;
  height: calc(100vh - 90px);
  background: #f5f8fc;
}

.hub-sidebar {
  width: 268px;
  flex-shrink: 0;
  background: #0b182e;
  color: #e2e8f0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #1e293b;
}

.hs-top {
  padding: 16px 14px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}

.hs-title {
  font-size: 15px;
  font-weight: 700;
  margin-bottom: 10px;
  color: #ffffff;
}

.hs-sec-label {
  padding: 10px 14px 6px;
  font-size: 11.5px;
  color: #94a3b8;
}

.hs-list {
  flex: 1;
  padding: 0 10px;
}

.hs-item {
  padding: 10px 11px;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 6px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid transparent;
  transition: background 0.15s;
}
.hs-item:hover {
  background: rgba(56, 189, 248, 0.12);
}
.hs-item.active {
  background: rgba(37, 99, 235, 0.28);
  border-color: rgba(96, 165, 250, 0.55);
}

.hs-item-top {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #7dd3fc;
  margin-bottom: 4px;
}

.hs-turns {
  color: #94a3b8;
}

.hs-item-title {
  font-size: 13px;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.hs-item-time {
  font-size: 11px;
  color: #64748b;
  margin-top: 3px;
}

.hs-bottom {
  padding: 10px 12px;
  border-top: 1px solid rgba(148, 163, 184, 0.16);
  display: flex;
  justify-content: space-between;
}

.hub-workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
}

.hw-header {
  padding: 14px 24px;
  border-bottom: 1px solid #e5edf7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.hw-eyebrow {
  font-size: 11px;
  letter-spacing: 1.2px;
  font-weight: 700;
  color: #2563eb;
}

.hw-header h2 {
  margin: 2px 0 0;
  font-size: 17px;
  color: #0f3b78;
}

.hw-controls {
  display: flex;
  gap: 8px;
  align-items: center;
}

.hw-messages {
  flex: 1;
  overflow-y: auto;
  padding: 22px 28px;
  background: #f8fbff;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hw-welcome {
  max-width: 820px;
  margin: 26px auto;
  text-align: center;
}

.welcome-badge {
  display: inline-block;
  padding: 4px 14px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0369a1;
  font-size: 12px;
  font-weight: 700;
  margin-bottom: 12px;
}

.hw-welcome h3 {
  margin: 0 0 8px;
  font-size: 22px;
  color: #0f3b78;
}

.hw-welcome p {
  margin: 0 0 24px;
  color: #64748b;
  font-size: 14px;
}

.starter-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  text-align: left;
}

.starter-card {
  background: #ffffff;
  border: 1px solid #dce6f2;
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.starter-card:hover {
  border-color: #409eff;
  transform: translateY(-2px);
}
.starter-card strong {
  display: block;
  font-size: 14px;
  color: #0f3b78;
  margin-bottom: 6px;
}
.starter-card span {
  font-size: 12.5px;
  color: #64748b;
  line-height: 1.5;
}

.msg-row {
  display: flex;
}
.msg-row.user {
  justify-content: flex-end;
}
.msg-row.user .msg-card {
  background: #2563eb;
  color: #ffffff;
  max-width: 72%;
}
.msg-row.assistant .msg-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  max-width: 86%;
}

.msg-card {
  padding: 14px 18px;
  border-radius: 14px;
  box-shadow: 0 2px 8px rgba(15, 59, 120, 0.05);
}

.msg-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 12px;
  color: #64748b;
}

.tool-traces {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}

.tool-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 8px;
  background: #f1f5f9;
  font-size: 12px;
  color: #334155;
}

.proposal-card {
  margin-top: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.prop-info strong {
  display: block;
  font-size: 13.5px;
  color: #92400e;
}
.prop-info span {
  font-size: 12px;
  color: #78350f;
}

.hw-composer {
  padding: 12px 24px 16px;
  border-top: 1px solid #e5edf7;
  background: #ffffff;
}

.composer-bar {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.safety-note {
  font-size: 12px;
  color: #64748b;
}
</style>
