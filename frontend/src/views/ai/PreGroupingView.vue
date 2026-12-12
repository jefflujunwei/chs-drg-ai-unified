<template>
  <div class="pg-shell">
    <!-- Left Dark Green-Charcoal Session Sidebar -->
    <aside class="pg-sidebar">
      <div class="pgs-head">
        <div class="pgs-title">DRG 预分组助手</div>
        <div class="pgs-sub">上海 2025 · 方案 2.0</div>
        <div class="pgs-new">
          <el-input v-model="newCaseId" size="small" placeholder="病例号如 DZBL-7" />
          <el-button size="small" type="success" @click="createNewSession">新建</el-button>
        </div>
      </div>

      <el-scrollbar class="pgs-list">
        <div
          v-for="s in sessions"
          :key="s.session_id"
          class="pgs-item"
          :class="{ active: activeSession?.sessionId === s.session_id }"
          @click="loadSession(s.session_id)"
        >
          <div class="pgsi-top">
            <strong>{{ s.case_id }}</strong>
            <span class="pgsi-drg">{{ s.active_drg_code }}</span>
          </div>
          <div class="pgsi-title">{{ s.title }}</div>
          <div class="pgsi-foot">
            <span>V{{ s.current_version }} · 权重 {{ s.active_weight }}</span>
            <span>{{ String(s.updated_at || '').slice(5, 16) }}</span>
          </div>
        </div>
      </el-scrollbar>

      <div class="pgs-voice">
        <el-icon><Microphone /></el-icon>
        <span>浏览器本地语音输入就绪</span>
      </div>
    </aside>

    <!-- Right Pre-Grouping Analysis Workspace -->
    <section class="pg-main" v-loading="loading">
      <template v-if="activeSession && currentVer">
        <!-- Header Metadata Strip -->
        <div class="pg-header">
          <div>
            <h2>{{ activeSession.title }} <el-tag type="success" effect="dark">V{{ currentVer.versionNo }}</el-tag></h2>
            <div class="pgh-meta">
              规则集：<strong>{{ activeSession.ruleSet }}</strong> ｜ ICD：<strong>{{ activeSession.icdVersion }}</strong> ｜ 年度：<strong>{{ activeSession.yearTag }}</strong> ｜ 字典哈希：<code>{{ activeSession.dictHash }}</code>
            </div>
          </div>
          <div class="pgh-right">
            <el-tag type="info" effect="plain">{{ currentVer.stageCount }} 个可验证阶段 · {{ currentVer.elapsedSec }} 秒</el-tag>
            <el-button size="small" plain @click="router.push(`/contest/cases/${activeSession.caseId}`)">
              查看病例工作台
            </el-button>
          </div>
        </div>

        <!-- Active Grouping Result Hero + Scheme Switcher -->
        <div class="pg-grid">
          <div class="pg-col-left">
            <!-- Scheme Selector Pills -->
            <div class="page-card">
              <div class="card-h">
                <span>分组方案切换（基线方案 + {{ Math.max(0, currentVer.alternatives.length - 1) }} 套替代方案）</span>
                <el-tag size="small" type="success">{{ currentVer.groupStatus }}</el-tag>
              </div>
              <div class="scheme-pills">
                <button
                  v-for="alt in currentVer.alternatives"
                  :key="alt.schemeKey"
                  class="scheme-pill"
                  :class="{ active: selectedSchemeKey === alt.schemeKey }"
                  @click="selectedSchemeKey = alt.schemeKey"
                >
                  <span class="sp-lbl">{{ alt.schemeLabel }}</span>
                  <strong>{{ alt.drgCode }}</strong>
                </button>
              </div>

              <!-- Selected Scheme Detail Card -->
              <div class="scheme-hero" v-if="activeScheme">
                <div class="sh-boxes">
                  <div class="sh-box"><span>MDC</span><strong>{{ activeScheme.mdcCode }}</strong><small>{{ activeScheme.mdcName }}</small></div>
                  <div class="sh-box"><span>ADRG</span><strong>{{ activeScheme.adrgCode }}</strong><small>{{ activeScheme.adrgName }}</small></div>
                  <div class="sh-box primary"><span>DRG</span><strong>{{ activeScheme.drgCode }}</strong><small>{{ activeScheme.drgName }}</small></div>
                </div>

                <div class="sh-metrics">
                  <div><span>相对权重</span><strong>{{ activeScheme.weight }}</strong></div>
                  <div><span>标杆均次费用</span><strong>¥{{ Number(activeScheme.avgFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong></div>
                  <div><span>同组历史病例</span><strong>{{ Number(activeScheme.histCases).toLocaleString() }} 例</strong></div>
                  <div><span>参考平均住院日</span><strong>{{ activeScheme.avgLos }} 天</strong></div>
                </div>

                <div class="sh-diff">
                  <div><strong>主诊断：</strong><code>{{ activeScheme.primaryDiagCode }}</code> {{ activeScheme.primaryDiagName }}</div>
                  <div><strong>主手术：</strong><code>{{ activeScheme.primaryProcCode || '无' }}</code> {{ activeScheme.primaryProcName || '无主要手术' }}</div>
                  <div class="diff-tags">
                    <el-tag size="small" effect="plain">MDC: {{ activeScheme.changes.mdcDiff }}</el-tag>
                    <el-tag size="small" effect="plain">ADRG: {{ activeScheme.changes.adrgDiff }}</el-tag>
                    <el-tag size="small" effect="plain" type="success">DRG: {{ activeScheme.changes.drgDiff }}</el-tag>
                  </div>
                </div>
              </div>
            </div>

            <!-- Tabs: 完整轨迹 & 版本历史 -->
            <div class="page-card">
              <el-tabs v-model="detailTab">
                <el-tab-pane label="完整轨迹（5 步确定性溯源）" name="trace">
                  <div v-for="t in currentVer.trace" :key="t.stepId" class="trace-card">
                    <div class="tc-left">
                      <span class="tc-id">{{ t.stepId }} · {{ t.stage }}</span>
                      <el-tag size="small" :type="t.status === 'NOT_MATCHED' ? 'info' : 'success'">{{ t.status }}</el-tag>
                    </div>
                    <div class="tc-mid">
                      <strong>{{ t.label }}</strong>
                      <p>{{ t.detail }}</p>
                    </div>
                    <div class="tc-right">
                      <span>{{ t.candidates }} · {{ t.elapsedMs }}ms</span>
                      <code>{{ t.dictRef }}</code>
                    </div>
                  </div>
                </el-tab-pane>

                <el-tab-pane :label="`版本历史 (${activeSession.versions.length})`" name="versions">
                  <div
                    v-for="v in activeSession.versions"
                    :key="v.versionNo"
                    class="ver-row"
                    :class="{ active: v.versionNo === currentVer.versionNo }"
                    @click="selectedVersionNo = v.versionNo; selectedSchemeKey = 'baseline'"
                  >
                    <div>
                      <el-tag size="small" :type="v.versionNo === activeSession.currentVersion ? 'success' : 'info'">
                        V{{ v.versionNo }}{{ v.versionNo === activeSession.currentVersion ? ' · 当前' : '' }}
                      </el-tag>
                      <strong style="margin-left:8px">{{ v.drgCode }}</strong>
                      <span class="vr-note">{{ v.changeNote }}</span>
                    </div>
                    <span class="vr-time">{{ v.createdAt }}</span>
                  </div>
                </el-tab-pane>
              </el-tabs>
            </div>
          </div>

          <!-- Right Panel: 调整主项 Simulator + Dialogue -->
          <div class="pg-col-right">
            <div class="page-card">
              <div class="card-h">
                <span>调整主项（模拟重分组）</span>
                <el-tag v-if="isDirty" size="small" type="warning">结果待重算</el-tag>
              </div>
              <el-form label-position="top" size="small">
                <el-form-item label="选择主诊断（设为主诊断）">
                  <el-select v-model="simDiag" style="width: 100%" @change="isDirty = true">
                    <el-option
                      v-for="d in activeSession.caseOptions.diagnoses"
                      :key="d.code"
                      :label="`${d.code} · ${d.name}`"
                      :value="d.code"
                    />
                  </el-select>
                </el-form-item>
                <el-form-item label="选择主手术（设为主手术）">
                  <el-select v-model="simProc" clearable style="width: 100%" @change="isDirty = true">
                    <el-option label="无主要手术（内科路径）" value="" />
                    <el-option
                      v-for="p in activeSession.caseOptions.procedures"
                      :key="p.code"
                      :label="`${p.code} · ${p.name}`"
                      :value="p.code"
                    />
                  </el-select>
                </el-form-item>
                <el-button type="success" style="width: 100%" :loading="regrouping" @click="applySimulation">
                  生成新版本并重算 DRG 2.0 预分组
                </el-button>
              </el-form>
            </div>

            <div class="page-card pg-chat-box">
              <div class="card-h"><span>合规入组对话流</span></div>
              <div class="pg-msgs">
                <div v-for="(m, idx) in activeSession.messages" :key="idx" class="pgm-row" :class="m.role">
                  <div class="pgm-bubble markdown-body" v-html="renderSimpleMarkdown(m.content)"></div>
                </div>
              </div>
              <div class="pgm-input">
                <el-input
                  v-model="chatInput"
                  size="small"
                  placeholder="询问合并症升级、替代方案差异…"
                  @keyup.enter="sendChat"
                />
                <el-button size="small" type="primary" @click="sendChat">发送</el-button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';
import { renderSimpleMarkdown } from '@/utils/markdown';

const route = useRoute();
const router = useRouter();
const sessions = ref<any[]>([]);
const activeSession = ref<any>(null);
const selectedVersionNo = ref(1);
const selectedSchemeKey = ref('baseline');
const detailTab = ref('trace');
const loading = ref(false);
const regrouping = ref(false);
const newCaseId = ref('DZBL-7');
const simDiag = ref('');
const simProc = ref('');
const isDirty = ref(false);
const chatInput = ref('');

const currentVer = computed(() => {
  if (!activeSession.value?.versions?.length) return null;
  return (
    activeSession.value.versions.find((v: any) => v.versionNo === selectedVersionNo.value) ||
    activeSession.value.versions[0]
  );
});

const activeScheme = computed(() => {
  if (!currentVer.value?.alternatives?.length) return null;
  return (
    currentVer.value.alternatives.find((a: any) => a.schemeKey === selectedSchemeKey.value) ||
    currentVer.value.alternatives[0]
  );
});

async function loadSessions() {
  const res: any = await request.get('/contest/pregroup/sessions');
  sessions.value = res.data || [];
}

async function loadSession(sessionId: string) {
  loading.value = true;
  try {
    const res: any = await request.get(`/contest/pregroup/sessions/${sessionId}`);
    activeSession.value = res.data;
    selectedVersionNo.value = res.data.currentVersion;
    selectedSchemeKey.value = 'baseline';
    const latest = res.data.versions?.[0];
    simDiag.value = latest?.primaryDiagCode || '';
    simProc.value = latest?.primaryProcCode || '';
    isDirty.value = false;
  } finally {
    loading.value = false;
  }
}

async function createNewSession() {
  const cid = newCaseId.value.trim().toUpperCase() || 'DZBL-7';
  const res: any = await request.post('/contest/pregroup/sessions', { caseId: cid });
  activeSession.value = res.data;
  selectedVersionNo.value = res.data.currentVersion;
  selectedSchemeKey.value = 'baseline';
  simDiag.value = res.data.versions?.[0]?.primaryDiagCode || '';
  simProc.value = res.data.versions?.[0]?.primaryProcCode || '';
  await loadSessions();
  ElMessage.success(`已创建 ${cid} 预分组会话`);
}

async function applySimulation() {
  if (!activeSession.value) return;
  regrouping.value = true;
  try {
    const res: any = await request.post(`/contest/pregroup/sessions/${activeSession.value.sessionId}/regroup`, {
      primaryDiagCode: simDiag.value,
      primaryProcCode: simProc.value,
    });
    activeSession.value = res.data;
    selectedVersionNo.value = res.data.currentVersion;
    selectedSchemeKey.value = 'baseline';
    isDirty.value = false;
    await loadSessions();
    ElMessage.success(`已生成版本 V${res.data.currentVersion}：${res.data.activeDrgCode}`);
  } finally {
    regrouping.value = false;
  }
}

async function sendChat() {
  const text = chatInput.value.trim();
  if (!text || !activeSession.value) return;
  chatInput.value = '';
  const res: any = await request.post(`/contest/pregroup/sessions/${activeSession.value.sessionId}/chat`, {
    message: text,
  });
  activeSession.value = res.data;
}

onMounted(async () => {
  await loadSessions();
  const qCase = String(route.query.caseId || '').toUpperCase();
  if (qCase) {
    const found = sessions.value.find((s) => s.case_id === qCase);
    if (found) {
      await loadSession(found.session_id);
    } else {
      newCaseId.value = qCase;
      await createNewSession();
    }
  } else if (sessions.value.length > 0) {
    await loadSession(sessions.value[0].session_id);
  }
});
</script>

<style scoped>
.pg-shell {
  display: flex;
  min-height: calc(100vh - 90px);
}

.pg-sidebar {
  width: 262px;
  flex-shrink: 0;
  background: #142824;
  color: #e2f1ec;
  display: flex;
  flex-direction: column;
}

.pgs-head {
  padding: 16px 14px 12px;
  border-bottom: 1px solid rgba(167, 243, 208, 0.14);
}
.pgs-title {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
}
.pgs-sub {
  font-size: 11.5px;
  color: #6ee7b7;
  margin: 2px 0 10px;
}
.pgs-new {
  display: flex;
  gap: 6px;
}

.pgs-list {
  flex: 1;
  padding: 10px;
}
.pgs-item {
  padding: 10px;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 6px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid transparent;
}
.pgs-item:hover {
  background: rgba(16, 185, 129, 0.14);
}
.pgs-item.active {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(52, 211, 153, 0.55);
}
.pgsi-top {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
}
.pgsi-drg {
  color: #6ee7b7;
  font-family: Consolas, monospace;
  font-weight: 700;
}
.pgsi-title {
  font-size: 12px;
  color: #d1fae5;
  margin: 3px 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pgsi-foot {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #94a3b8;
}

.pgs-voice {
  padding: 10px 14px;
  border-top: 1px solid rgba(167, 243, 208, 0.14);
  font-size: 12px;
  color: #6ee7b7;
  display: flex;
  align-items: center;
  gap: 6px;
}

.pg-main {
  flex: 1;
  min-width: 0;
  padding: 16px 20px 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pg-header {
  background: #ffffff;
  border: 1px solid #d7ece5;
  border-left: 4px solid #0f766e;
  border-radius: 12px;
  padding: 14px 18px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.pg-header h2 {
  margin: 0 0 4px;
  font-size: 18px;
  color: #0f3b78;
  display: flex;
  align-items: center;
  gap: 8px;
}
.pgh-meta {
  font-size: 12.5px;
  color: #64748b;
}
.pgh-right {
  display: flex;
  gap: 8px;
  align-items: center;
}

.pg-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 14px;
  align-items: start;
}

.pg-col-left,
.pg-col-right {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card-h {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 700;
  color: #0f3b78;
  margin-bottom: 12px;
}

.scheme-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.scheme-pill {
  border: 1px solid #d5e4f5;
  background: #f8fbff;
  border-radius: 10px;
  padding: 7px 12px;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s;
}
.scheme-pill span {
  display: block;
  font-size: 11px;
  color: #64748b;
}
.scheme-pill strong {
  font-size: 13px;
  color: #0f3b78;
}
.scheme-pill.active {
  background: linear-gradient(120deg, #0f766e, #10b981);
  border-color: #0f766e;
}
.scheme-pill.active span,
.scheme-pill.active strong {
  color: #ffffff;
}

.scheme-hero {
  background: #f8fdfb;
  border: 1px solid #c6f1e4;
  border-radius: 12px;
  padding: 14px;
}

.sh-boxes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}
.sh-box {
  background: #ffffff;
  border: 1px solid #dce6f2;
  border-radius: 10px;
  padding: 10px 12px;
}
.sh-box.primary {
  background: linear-gradient(135deg, #ecfdf5, #eff6ff);
  border-color: #34d399;
}
.sh-box span {
  font-size: 11px;
  color: #64748b;
}
.sh-box strong {
  display: block;
  font-size: 16px;
  color: #0f766e;
  margin: 2px 0;
}
.sh-box small {
  font-size: 11.5px;
  color: #475569;
}

.sh-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 12px;
}
.sh-metrics div {
  background: #ffffff;
  border-radius: 8px;
  padding: 8px 10px;
  border: 1px solid #e2e8f0;
}
.sh-metrics span {
  display: block;
  font-size: 11px;
  color: #64748b;
}
.sh-metrics strong {
  font-size: 14px;
  color: #0f172a;
}

.sh-diff {
  font-size: 12.5px;
  color: #334155;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.diff-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.trace-card {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid #e5edf7;
  border-radius: 10px;
  margin-bottom: 8px;
  background: #fafcff;
}
.tc-left {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 135px;
}
.tc-id {
  font-size: 12px;
  font-weight: 700;
  color: #0f3b78;
}
.tc-mid {
  flex: 1;
}
.tc-mid p {
  margin: 3px 0 0;
  font-size: 12px;
  color: #64748b;
}
.tc-right {
  text-align: right;
  font-size: 11.5px;
  color: #64748b;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ver-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 12px;
  border: 1px solid #e5edf7;
  border-radius: 8px;
  margin-bottom: 8px;
  cursor: pointer;
}
.ver-row.active {
  border-color: #10b981;
  background: #ecfdf5;
}
.vr-note {
  margin-left: 8px;
  font-size: 12.5px;
  color: #475569;
}
.vr-time {
  font-size: 12px;
  color: #64748b;
}

.pg-chat-box {
  display: flex;
  flex-direction: column;
}
.pg-msgs {
  max-height: 290px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 10px;
  padding-right: 4px;
}
.pgm-row.user {
  align-self: flex-end;
}
.pgm-row.user .pgm-bubble {
  background: #0f766e;
  color: #ffffff;
}
.pgm-bubble {
  background: #f1f5f9;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 12.5px;
}
.pgm-input {
  display: flex;
  gap: 8px;
}
</style>
