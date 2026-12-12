<template>
  <div class="page-container">
    <!-- Case Picker Bar -->
    <div class="page-card audit-top-card">
      <div class="at-left">
        <h2>{{ routeCaseId ? `病例AI审核 · ${routeCaseId}` : '选择审核病例' }}</h2>
        <p>基于同一住院结构化快照，独立执行「医保合规审核」与「临床合理性审核」并固化 4 步可审计依据链。</p>
      </div>
      <div class="at-form">
        <el-input
          v-model="caseInput"
          placeholder="请输入 DZBL- 开头的病例编号（如 DZBL-7）"
          style="width: 260px"
          @keyup.enter="loadCaseAudit"
        />
        <el-button type="primary" @click="loadCaseAudit">载入审核</el-button>
        <el-button plain @click="router.push('/contest/cases')">从电子病历选择</el-button>
      </div>
    </div>

    <!-- Active Audit Detail View -->
    <template v-if="auditData">
      <div class="page-card" style="margin-top: 16px">
        <div class="detail-head">
          <div>
            <h3>
              {{ auditData.caseBrief.case_id }} · {{ auditData.caseBrief.patient_name_masked }} · {{ auditData.caseBrief.dept_name }}
            </h3>
            <span class="dh-sub">
              主诊断：{{ auditData.caseBrief.primary_diag_code }} {{ auditData.caseBrief.primary_diag_name }} ｜
              DRG：{{ auditData.caseBrief.drg_code }} ｜ 总费用 ¥{{ Number(auditData.caseBrief.total_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}
            </span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <el-button type="warning" :loading="running" @click="triggerAudit">发起双线审核</el-button>
            <el-button plain @click="fetchAudit(activeCaseId)">刷新结果</el-button>
            <el-button type="primary" @click="drawerOpen = true">查看双线审核报告</el-button>
            <el-button plain @click="router.push(`/contest/cases/${activeCaseId}`)">打开病例工作台</el-button>
          </div>
        </div>

        <div class="latest-strip" v-if="auditData.latest">
          <div class="ls-item">
            <span>最新批次</span>
            <strong>Batch #{{ auditData.latest.batchNo }}</strong>
          </div>
          <div class="ls-item">
            <span>快照哈希</span>
            <strong><code>{{ auditData.latest.snapshotHash }}</code></strong>
          </div>
          <div class="ls-item">
            <span>医保合规待研判</span>
            <strong style="color:#d97706">{{ auditData.latest.compliance.flaggedCount }} / {{ auditData.latest.compliance.checkedCount }}</strong>
          </div>
          <div class="ls-item">
            <span>临床合理性疑点</span>
            <strong style="color:#dc2626">{{ auditData.latest.clinical.flaggedCount }} 项（最高：{{ auditData.latest.clinical.maxSeverity }}）</strong>
          </div>
          <div class="ls-item">
            <span>执行时间</span>
            <strong>{{ auditData.latest.createdAt }}</strong>
          </div>
        </div>

        <h4 style="margin: 18px 0 10px; color: #0f3b78">历史审核批次记录</h4>
        <el-table :data="auditData.batches" size="small" border stripe>
          <el-table-column prop="batchNo" label="批次号" width="90">
            <template #default="{ row }">Batch #{{ row.batchNo }}</template>
          </el-table-column>
          <el-table-column prop="snapshotHash" label="快照哈希" width="140" />
          <el-table-column prop="ruleVersion" label="规则版本" width="110" />
          <el-table-column prop="overallStatus" label="综合结论" min-width="160" />
          <el-table-column label="医保合规关注" width="120">
            <template #default="{ row }">{{ row.compliance.flaggedCount }} / {{ row.compliance.checkedCount }}</template>
          </el-table-column>
          <el-table-column label="临床疑点(最高严重度)" width="160">
            <template #default="{ row }">
              {{ row.clinical.flaggedCount }} 项（{{ row.clinical.maxSeverity }}）
            </template>
          </el-table-column>
          <el-table-column prop="createdAt" label="审核时间" width="165" />
          <el-table-column label="操作" width="110">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="selectedAudit = row; drawerOpen = true">
                查看详情
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <!-- Quick Pick Examples when on /contest/audit without caseId -->
    <div v-else class="page-card" style="margin-top: 16px">
      <h4 style="margin: 0 0 12px; color: #0f3b78">快速载入典型病例</h4>
      <div class="quick-cases">
        <div class="qc-card" @click="router.push('/contest/cases/DZBL-7/audit')">
          <strong>DZBL-7 · 神经内科</strong>
          <span>大脑动脉闭塞脑梗死 · BE2_00.6 · 含高严重度支架/出血临床矛盾疑点</span>
        </div>
        <div class="qc-card" @click="router.push('/contest/cases/DZBL-12/audit')">
          <strong>DZBL-12 · 呼吸与危重症医学科</strong>
          <span>重症社区获得性肺炎 · ES21 · 呼吸支持与广谱抗感染双线复核</span>
        </div>
        <div class="qc-card" @click="router.push('/contest/cases/DZBL-18/audit')">
          <strong>DZBL-18 · 普外科</strong>
          <span>结肠恶性肿瘤 · GB21 · 腔镜微创手术高值耗材与路径核查</span>
        </div>
      </div>
    </div>

    <DualAuditDrawer v-model="drawerOpen" :audit="selectedAudit" @locate="onLocate" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';
import DualAuditDrawer from '@/components/DualAuditDrawer.vue';

const route = useRoute();
const router = useRouter();
const routeCaseId = computed(() => (route.params.caseId ? String(route.params.caseId).toUpperCase() : ''));
const caseInput = ref(routeCaseId.value || 'DZBL-7');
const activeCaseId = ref(routeCaseId.value);
const auditData = ref<any>(null);
const selectedAudit = ref<any>(null);
const drawerOpen = ref(false);
const running = ref(false);

async function fetchAudit(cid: string, openDrawer = true) {
  if (!cid) return;
  const res: any = await request.get(`/contest/cases/${cid}/audit`);
  auditData.value = res.data;
  selectedAudit.value = res.data.latest;
  activeCaseId.value = cid;
  if (openDrawer) drawerOpen.value = true;
}

function loadCaseAudit() {
  const cid = caseInput.value.trim().toUpperCase();
  if (!cid) {
    ElMessage.warning('请输入 DZBL- 开头的病例编号');
    return;
  }
  router.push(`/contest/cases/${cid}/audit`);
}

async function triggerAudit() {
  if (!activeCaseId.value) return;
  running.value = true;
  try {
    await request.post(`/contest/cases/${activeCaseId.value}/audit/run`);
    ElMessage.success('新一轮病例双线审核已完成');
    await fetchAudit(activeCaseId.value, true);
  } finally {
    running.value = false;
  }
}

function onLocate() {
  drawerOpen.value = false;
  if (activeCaseId.value) router.push(`/contest/cases/${activeCaseId.value}`);
}

watch(routeCaseId, (cid) => {
  if (cid) {
    caseInput.value = cid;
    fetchAudit(cid, true);
  } else {
    auditData.value = null;
  }
});

onMounted(() => {
  if (routeCaseId.value) {
    fetchAudit(routeCaseId.value, true);
  }
});
</script>

<style scoped>
.audit-top-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}
.at-left h2 {
  margin: 0 0 4px;
  font-size: 18px;
  color: #0f3b78;
}
.at-left p {
  margin: 0;
  font-size: 13px;
  color: #64748b;
}
.at-form {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}
.detail-head h3 {
  margin: 0 0 4px;
  color: #0f3b78;
}
.dh-sub {
  font-size: 12.5px;
  color: #64748b;
}
.latest-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  background: #f8fbff;
  border: 1px solid #dce8f8;
  border-radius: 10px;
  padding: 12px 14px;
}
.ls-item span {
  display: block;
  font-size: 11.5px;
  color: #64748b;
}
.ls-item strong {
  display: block;
  margin-top: 3px;
  font-size: 14px;
  color: #0f172a;
}
.quick-cases {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}
.qc-card {
  border: 1px solid #dce6f2;
  border-radius: 10px;
  padding: 14px;
  cursor: pointer;
  background: #fafcff;
  transition: border-color 0.15s;
}
.qc-card:hover {
  border-color: #2563eb;
  background: #eff6ff;
}
.qc-card strong {
  display: block;
  color: #0f3b78;
  margin-bottom: 4px;
}
.qc-card span {
  font-size: 12.5px;
  color: #64748b;
}
</style>
