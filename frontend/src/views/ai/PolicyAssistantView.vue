<template>
  <div class="policy-shell">
    <!-- Left Soft Sky-Blue Session Sidebar -->
    <aside class="policy-sidebar">
      <div class="ps-head">
        <div class="ps-title">医保政策AI助手</div>
        <el-button type="primary" size="small" style="width: 100%" @click="createNewSession">
          <el-icon style="margin-right: 4px"><Plus /></el-icon> 新建对话
        </el-button>
      </div>

      <el-scrollbar class="ps-list">
        <div
          v-for="s in sessions"
          :key="s.session_id"
          class="ps-item"
          :class="{ active: activeSessionId === s.session_id }"
          @click="selectSession(s.session_id)"
        >
          <div class="psi-title">{{ s.title }}</div>
          <div class="psi-time">今天 · {{ String(s.updated_at || '').slice(11, 16) }}</div>
        </div>
        <div v-if="sessions.length === 0" class="ps-item active">
          <div class="psi-title">今天 · 新对话</div>
          <div class="psi-time">向量库检索已就绪</div>
        </div>
      </el-scrollbar>

      <div class="ps-foot">
        <el-button link type="primary" size="small" @click="router.push('/knowledge-base')">
          管理医保文件向量库 →
        </el-button>
      </div>
    </aside>

    <!-- Right Clean White Chat Canvas -->
    <section class="policy-main">
      <div class="pm-head">
        <div>
          <h2>智能 AI 助手 · 医保政策法规与运营问答</h2>
          <span>实时检索本院已向量化 14 份医保政策文件（上海 DRG 2.0 / 创新药单列 / 735 号令 / 内蒙古 / 广西）</span>
        </div>
        <el-button size="small" plain @click="clearCurrent">清空对话</el-button>
      </div>

      <div class="pm-messages" ref="scrollRef">
        <div v-if="messages.length === 0" class="pm-welcome">
          <h3>智能 AI 助手</h3>
          <p>支持医保政策原文检索、DRG 2.0 规则释义、创新药预算单列及监管合规条款解读。</p>
          <div class="pm-starters">
            <div class="pms-card" @click="send('帮我分析医保数据中的异常情况与双线审核要求')">
              <strong>帮我分析医保数据中的异常情况</strong>
              <span>了解医保合规线与临床合理性双线审核重点</span>
            </div>
            <div class="pms-card" @click="send('上海市 DRG 2.0 神经介入入组与创新药预算单列政策是如何规定的？')">
              <strong>解释医保政策中的关键条款</strong>
              <span>检索沪医保发〔2025〕18号与创新药单列细则</span>
            </div>
            <div class="pms-card" @click="send('生成一份医保监管报告需要包含哪些核心指标和735号令合规底线？')">
              <strong>生成一份医保监管报告</strong>
              <span>梳理 735 号令监管红线与 CMI/支付率评价指标</span>
            </div>
          </div>
        </div>

        <div v-for="(m, idx) in messages" :key="idx" class="pm-row" :class="m.role">
          <div class="pm-bubble">
            <div class="markdown-body" v-html="renderSimpleMarkdown(m.content)"></div>
            <div v-if="m.meta?.citations?.length" class="cite-box">
              <div class="cb-lbl">引用政策向量切片：</div>
              <el-tag
                v-for="(c, ci) in m.meta.citations"
                :key="ci"
                size="small"
                effect="plain"
                style="margin: 2px 4px 2px 0"
              >
                {{ c.fileName.slice(0, 26) }}… (#{{ c.chunkIndex }} · {{ Math.round(c.score * 100) }}%)
              </el-tag>
            </div>
          </div>
        </div>

        <div v-if="sending" class="pm-row assistant">
          <div class="pm-bubble">正在检索医保文件向量库并组织政策解答…</div>
        </div>
      </div>

      <!-- Composer with right padding so floating dock NEVER overlaps 发送 button! -->
      <div class="pm-composer">
        <el-input
          v-model="inputText"
          type="textarea"
          :rows="2"
          resize="none"
          placeholder="请输入医保政策、DRG 2.0 细则、国谈药品限定支付或监管条例问题…"
          @keydown.enter.exact.prevent="send()"
        />
        <div class="pmc-bar">
          <el-button size="small" :type="listening ? 'danger' : 'default'" plain @click="toggleVoice">
            <el-icon style="margin-right: 4px"><Microphone /></el-icon>
            {{ listening ? '正在语音识别…' : '语音输入' }}
          </el-button>
          <el-button type="primary" :loading="sending" @click="send()">发送</el-button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';
import { renderSimpleMarkdown } from '@/utils/markdown';

const router = useRouter();
const sessions = ref<any[]>([]);
const activeSessionId = ref('');
const messages = ref<any[]>([]);
const inputText = ref('');
const sending = ref(false);
const listening = ref(false);
const scrollRef = ref<HTMLElement | null>(null);

async function scrollBottom() {
  await nextTick();
  if (scrollRef.value) scrollRef.value.scrollTop = scrollRef.value.scrollHeight;
}

async function loadSessions() {
  const res: any = await request.get('/contest/chat/sessions', { params: { channel: 'POLICY' } });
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
    channel: 'POLICY',
    agentCode: 'OPS_ASSISTANT',
  });
  activeSessionId.value = res.data.session_id;
  messages.value = [];
  await loadSessions();
}

function clearCurrent() {
  messages.value = [];
  activeSessionId.value = '';
}

async function send(preset?: string) {
  const text = (preset ?? inputText.value).trim();
  if (!text || sending.value) return;
  inputText.value = '';
  messages.value.push({ role: 'user', content: text });
  await scrollBottom();
  sending.value = true;
  try {
    const res: any = await request.post('/contest/chat/send', {
      sessionId: activeSessionId.value || undefined,
      channel: 'POLICY',
      agentCode: 'OPS_ASSISTANT',
      message: text,
    });
    activeSessionId.value = res.data.sessionId;
    messages.value.push({
      role: 'assistant',
      content: res.data.reply,
      meta: res.data.meta,
    });
    await loadSessions();
    await scrollBottom();
  } finally {
    sending.value = false;
  }
}

function toggleVoice() {
  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SpeechRec) {
    ElMessage.info('当前浏览器不支持原生 Web Speech 语音识别，请直接键盘输入');
    return;
  }
  const rec = new SpeechRec();
  rec.lang = 'zh-CN';
  listening.value = true;
  rec.onresult = (e: any) => {
    const transcript = e.results?.[0]?.[0]?.transcript || '';
    if (transcript) inputText.value += transcript;
    listening.value = false;
  };
  rec.onerror = () => {
    listening.value = false;
  };
  rec.onend = () => {
    listening.value = false;
  };
  rec.start();
}

onMounted(() => loadSessions());
</script>

<style scoped>
.policy-shell {
  display: flex;
  height: calc(100vh - 90px);
}

.policy-sidebar {
  width: 248px;
  flex-shrink: 0;
  background: linear-gradient(180deg, #e8f3ff 0%, #f1f7ff 100%);
  border-right: 1px solid #d5e6fb;
  display: flex;
  flex-direction: column;
}

.ps-head {
  padding: 16px 14px 12px;
  border-bottom: 1px solid #d5e6fb;
}
.ps-title {
  font-size: 15px;
  font-weight: 700;
  color: #0f3b78;
  margin-bottom: 10px;
}

.ps-list {
  flex: 1;
  padding: 10px;
}
.ps-item {
  padding: 10px 12px;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 6px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid transparent;
}
.ps-item.active {
  background: #ffffff;
  border-color: #60a5fa;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.1);
}
.psi-title {
  font-size: 13px;
  font-weight: 600;
  color: #0f3b78;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.psi-time {
  font-size: 11px;
  color: #64748b;
  margin-top: 3px;
}

.ps-foot {
  padding: 10px 14px;
  border-top: 1px solid #d5e6fb;
}

.policy-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: #ffffff;
}

.pm-head {
  padding: 14px 24px;
  border-bottom: 1px solid #e5edf7;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.pm-head h2 {
  margin: 0 0 3px;
  font-size: 17px;
  color: #0f3b78;
}
.pm-head span {
  font-size: 12px;
  color: #64748b;
}

.pm-messages {
  flex: 1;
  overflow-y: auto;
  padding: 20px 28px;
  background: #f8fbff;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pm-welcome {
  max-width: 780px;
  margin: 28px auto;
  text-align: center;
}
.pm-welcome h3 {
  margin: 0 0 8px;
  font-size: 22px;
  color: #0f3b78;
}
.pm-welcome p {
  margin: 0 0 22px;
  color: #64748b;
  font-size: 14px;
}
.pm-starters {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  text-align: left;
}
.pms-card {
  background: #ffffff;
  border: 1px solid #dce6f2;
  border-radius: 12px;
  padding: 14px;
  cursor: pointer;
}
.pms-card:hover {
  border-color: #409eff;
}
.pms-card strong {
  display: block;
  font-size: 13.5px;
  color: #0f3b78;
  margin-bottom: 5px;
}
.pms-card span {
  font-size: 12px;
  color: #64748b;
}

.pm-row {
  display: flex;
}
.pm-row.user {
  justify-content: flex-end;
}
.pm-row.user .pm-bubble {
  background: #2563eb;
  color: #ffffff;
  max-width: 72%;
}
.pm-row.assistant .pm-bubble {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  max-width: 84%;
}
.pm-bubble {
  padding: 12px 16px;
  border-radius: 12px;
}
.cite-box {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed #e2eaf4;
}
.cb-lbl {
  font-size: 11.5px;
  color: #64748b;
  margin-bottom: 4px;
}

.pm-composer {
  padding: 12px 84px 16px 24px;
  border-top: 1px solid #e5edf7;
  background: #ffffff;
}
.pmc-bar {
  margin-top: 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>
