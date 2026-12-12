<template>
  <!-- Global AI Drawers triggered cleanly from top header bar (zero overlap with page content!) -->

  <!-- 小护 Drawer -->
  <el-drawer
    v-model="appStore.nurseDrawerOpen"
    size="430px"
    class="no-pad-drawer"
    :with-header="false"
    append-to-body
  >
    <div class="drawer-wrap">
      <div class="drawer-head nurse-head">
        <div>
          <div class="drawer-title">小护 · 本地AI模型</div>
          <div class="drawer-sub">权限内查询 · 导航 · 综合咨询</div>
        </div>
        <el-button text style="color:#fff" @click="appStore.nurseDrawerOpen = false">
          <el-icon size="18"><Close /></el-icon>
        </el-button>
      </div>

      <div class="quick-chips">
        <el-button size="small" round @click="quickNurse('请帮我检索 DZBL-7 病历概况和风险疑点')">查病历</el-button>
        <el-button size="small" round @click="quickNurse('上海 DRG 2.0 神经介入和创新药预算单列政策是什么？')">政策制度</el-button>
        <el-button size="small" round @click="router.push('/contest/home'); appStore.nurseDrawerOpen = false">打开智能体全景</el-button>
        <el-button size="small" round @click="router.push('/contest/portrait'); appStore.nurseDrawerOpen = false">病组画像</el-button>
      </div>

      <div class="drawer-chat-list">
        <div v-for="(m, idx) in nurseMsgs" :key="idx" class="chat-bubble" :class="m.role">
          <div class="bubble-inner markdown-body" v-html="renderSimpleMarkdown(m.content)"></div>
        </div>
        <div v-if="nurseLoading" class="chat-bubble assistant">
          <div class="bubble-inner">正在调用权限内工具检索事实…</div>
        </div>
      </div>

      <div class="drawer-input">
        <el-input
          v-model="nurseInput"
          placeholder="输入病例号、政策问题或功能导航需求…"
          @keyup.enter="sendNurse"
        />
        <el-button type="primary" :loading="nurseLoading" @click="sendNurse">发送</el-button>
      </div>
    </div>
  </el-drawer>

  <!-- 分组助手 Drawer -->
  <el-drawer
    v-model="appStore.grouperDrawerOpen"
    size="470px"
    class="no-pad-drawer"
    :with-header="false"
    append-to-body
  >
    <div class="drawer-wrap">
      <div class="drawer-head group-head">
        <div>
          <div class="drawer-title">AI 分组助手 · 上海 2025 DRG 2.0</div>
          <div class="drawer-sub">当前上下文病例：{{ activeCaseInput }}</div>
        </div>
        <el-button text style="color:#fff" @click="appStore.grouperDrawerOpen = false">
          <el-icon size="18"><Close /></el-icon>
        </el-button>
      </div>

      <div class="grouper-body" v-loading="groupLoading">
        <div class="case-picker">
          <el-input v-model="activeCaseInput" size="small" placeholder="输入 DZBL-7 等病例号" style="width: 170px" />
          <el-button size="small" type="primary" @click="loadQuickGroup()">载入病例</el-button>
          <el-button size="small" plain @click="router.push('/contest/pre-grouping'); appStore.grouperDrawerOpen = false">
            进入完整工作台
          </el-button>
        </div>

        <template v-if="groupData">
          <div class="drg-summary-card">
            <div class="drg-code-row">
              <span class="drg-badge">{{ groupData.result.drgCode }}</span>
              <span class="drg-name">{{ groupData.result.drgName }}</span>
            </div>
            <div class="drg-kpis">
              <div><span>MDC</span><strong>{{ groupData.result.mdcCode }}</strong></div>
              <div><span>ADRG</span><strong>{{ groupData.result.adrgCode }}</strong></div>
              <div><span>权重</span><strong>{{ groupData.result.weight }}</strong></div>
              <div><span>标准均费</span><strong>¥{{ Number(groupData.result.avgFee).toLocaleString() }}</strong></div>
            </div>
          </div>

          <div class="adjust-box">
            <div class="box-title">快速调整主诊断 / 主手术实时模拟</div>
            <el-form label-position="top" size="small">
              <el-form-item label="主诊断">
                <el-select v-model="selectedDiag" style="width: 100%">
                  <el-option
                    v-for="d in groupData.diagnoses"
                    :key="d.code"
                    :label="`${d.code} · ${d.name}`"
                    :value="d.code"
                  />
                </el-select>
              </el-form-item>
              <el-form-item label="主手术操作">
                <el-select v-model="selectedProc" clearable placeholder="无主要手术" style="width: 100%">
                  <el-option label="无主要手术（内科路径）" value="" />
                  <el-option
                    v-for="p in groupData.procedures"
                    :key="p.code"
                    :label="`${p.code} · ${p.name}`"
                    :value="p.code"
                  />
                </el-select>
              </el-form-item>
              <el-button type="success" style="width: 100%" @click="runQuickAdjust">
                重新推演 DRG 2.0 预分组
              </el-button>
            </el-form>
          </div>

          <div class="trace-mini">
            <div class="box-title">5步确定性轨迹</div>
            <div v-for="s in groupData.result.trace" :key="s.stepId" class="trace-row">
              <el-tag size="small" :type="s.status === 'NOT_MATCHED' ? 'info' : 'success'">{{ s.stage }}</el-tag>
              <span class="trace-lbl">{{ s.label }}</span>
            </div>
          </div>
        </template>
      </div>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '@/stores/app';
import request from '@/api/request';
import { renderSimpleMarkdown } from '@/utils/markdown';

const router = useRouter();
const appStore = useAppStore();

const nurseInput = ref('');
const nurseLoading = ref(false);
const nurseMsgs = ref<Array<{ role: string; content: string }>>([
  {
    role: 'assistant',
    content: '您好！我是 **AI 小护士（小护）**，可在您的角色权限内协助检索脱敏病例、解答上海 DRG 2.0 医保政策或直达各业务模块。',
  },
]);

async function quickNurse(text: string) {
  nurseInput.value = text;
  await sendNurse();
}

async function sendNurse() {
  const q = nurseInput.value.trim();
  if (!q || nurseLoading.value) return;
  nurseMsgs.value.push({ role: 'user', content: q });
  nurseInput.value = '';
  nurseLoading.value = true;
  try {
    const res: any = await request.post('/ai/nurse/chat', {
      message: q,
      caseId: appStore.activeCaseId,
    });
    nurseMsgs.value.push({ role: 'assistant', content: res.data?.reply || '已完成检索。' });
  } finally {
    nurseLoading.value = false;
  }
}

const activeCaseInput = ref('DZBL-7');
const groupLoading = ref(false);
const groupData = ref<any>(null);
const selectedDiag = ref('');
const selectedProc = ref('');

async function openGrouper() {
  activeCaseInput.value = appStore.activeCaseId || 'DZBL-7';
  await loadQuickGroup();
}

watch(
  () => appStore.grouperDrawerOpen,
  (isOpen) => {
    if (isOpen) openGrouper();
  }
);

async function loadQuickGroup(customDiag?: string, customProc?: string) {
  groupLoading.value = true;
  try {
    const payload: any = { caseId: activeCaseInput.value };
    if (customDiag !== undefined) payload.primaryDiagCode = customDiag;
    if (customProc !== undefined) payload.primaryProcCode = customProc;
    const res: any = await request.post('/contest/pregroup/quick', payload);
    groupData.value = res.data;
    selectedDiag.value = res.data.result.primaryDiagCode;
    selectedProc.value = res.data.result.primaryProcCode;
  } finally {
    groupLoading.value = false;
  }
}

async function runQuickAdjust() {
  await loadQuickGroup(selectedDiag.value, selectedProc.value);
}
</script>

<style scoped>
.float-dock {
  position: fixed;
  right: 12px;
  top: 56%;
  transform: translateY(-50%);
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dock-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 56px;
  padding: 8px 4px;
  border-radius: 14px;
  border: none;
  cursor: pointer;
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(15, 59, 120, 0.22);
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.dock-btn:hover {
  transform: translateX(-3px);
  box-shadow: 0 10px 22px rgba(15, 59, 120, 0.3);
}

.nurse-btn {
  background: linear-gradient(145deg, #2563eb, #38bdf8);
}

.group-btn {
  background: linear-gradient(145deg, #0f766e, #10b981);
}

.dock-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
  margin-bottom: 3px;
}

.dock-label {
  font-size: 11px;
  font-weight: 600;
  line-height: 1.1;
}

.drawer-wrap {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.drawer-head {
  padding: 16px 18px;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.nurse-head {
  background: linear-gradient(120deg, #1d4ed8, #0ea5e9);
}

.group-head {
  background: linear-gradient(120deg, #0f5132, #0f766e);
}

.drawer-title {
  font-size: 16px;
  font-weight: 700;
}

.drawer-sub {
  font-size: 12px;
  opacity: 0.88;
  margin-top: 2px;
}

.quick-chips {
  padding: 10px 14px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  border-bottom: 1px solid #edf2f7;
  background: #f8fbff;
}

.drawer-chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #f5f8fc;
}

.chat-bubble {
  display: flex;
}
.chat-bubble.user {
  justify-content: flex-end;
}
.chat-bubble.user .bubble-inner {
  background: #2563eb;
  color: #ffffff;
  border-radius: 12px 12px 2px 12px;
}
.chat-bubble.assistant .bubble-inner {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px 12px 12px 2px;
}
.bubble-inner {
  max-width: 90%;
  padding: 10px 12px;
  font-size: 13.5px;
}

.drawer-input {
  padding: 12px 14px;
  border-top: 1px solid #e5edf7;
  display: flex;
  gap: 8px;
  background: #ffffff;
}

.grouper-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.case-picker {
  display: flex;
  gap: 8px;
  align-items: center;
}

.drg-summary-card {
  background: linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%);
  border: 1px solid #a7f3d0;
  border-radius: 10px;
  padding: 14px;
}

.drg-code-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.drg-badge {
  background: #0f766e;
  color: #fff;
  font-weight: 700;
  font-size: 14px;
  padding: 3px 10px;
  border-radius: 6px;
}

.drg-name {
  font-weight: 600;
  color: #0f172a;
}

.drg-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.drg-kpis div {
  background: #ffffff;
  border-radius: 8px;
  padding: 8px;
  text-align: center;
  border: 1px solid #d1fae5;
}
.drg-kpis span {
  display: block;
  font-size: 11px;
  color: #64748b;
}
.drg-kpis strong {
  font-size: 13px;
  color: #0f766e;
}

.adjust-box,
.trace-mini {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 14px;
}

.box-title {
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
  margin-bottom: 10px;
}

.trace-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
  border-bottom: 1px dashed #e2e8f0;
  font-size: 12.5px;
}
.trace-row:last-child {
  border-bottom: none;
}
.trace-lbl {
  color: #334155;
}
</style>
