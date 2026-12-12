<template>
  <div class="wb-shell" v-loading="loading">
    <!-- Left Clinical Navigation Index -->
    <aside class="wb-left">
      <div class="wl-group-title">就诊信息</div>
      <div
        v-for="item in visitSections"
        :key="item.id"
        class="wl-link"
        :class="{ active: activeAnchor === item.id }"
        @click="scrollToSec(item.id)"
      >
        <span>{{ item.label }}</span>
      </div>

      <div class="wl-group-title" style="margin-top: 14px">临床文书</div>
      <div
        v-for="doc in docSections"
        :key="doc.id"
        class="wl-link"
        :class="{ active: activeAnchor === doc.id }"
        @click="scrollToSec(doc.id)"
      >
        <span>{{ doc.label }}</span>
        <span class="wl-count">{{ doc.count }}</span>
      </div>

      <el-button size="small" plain style="margin-top: 14px; width: 100%" @click="loadCase">
        刷新章节目录
      </el-button>
    </aside>

    <!-- Center Continuous Medical Record -->
    <section class="wb-center" v-if="c">
      <!-- Sticky Patient Action Banner -->
      <div class="patient-banner">
        <div class="pb-left">
          <el-button size="small" text @click="router.push('/contest/cases')">← 返回病历库</el-button>
          <span class="pb-name">{{ c.patientNameMasked }}</span>
          <span class="pb-meta">{{ c.gender }} · {{ c.age }}岁 · {{ c.medTypeName }} · {{ c.deptName }}</span>
          <el-tag size="small" type="success" effect="dark">{{ c.drgCode }} (权重 {{ c.drgWeight }})</el-tag>
          <el-tag size="small" :type="c.latestAudit ? 'warning' : 'info'">
            {{ c.latestAudit ? `报告已生成 · Batch #${c.latestAudit.batchNo}` : '待审核' }}
          </el-tag>
        </div>
        <div class="pb-actions">
          <el-button size="small" type="success" plain @click="goPregroup">预分组</el-button>
          <el-button size="small" type="primary" @click="auditDrawerOpen = true" :disabled="!c.latestAudit">
            查看报告
          </el-button>
          <el-button size="small" type="warning" :loading="auditing" @click="runAudit">
            {{ c.latestAudit ? '重新审核' : 'AI 审核' }}
          </el-button>
          <el-button size="small" plain @click="rightCollapsed = !rightCollapsed">
            {{ rightCollapsed ? '展开侧栏' : '收起侧栏' }}
          </el-button>
        </div>
      </div>

      <!-- 1. 基本信息 -->
      <div id="sec-basic" class="page-card wb-sec">
        <h3>基本信息</h3>
        <el-descriptions :column="3" size="small" border>
          <el-descriptions-item label="病例编号">{{ c.caseId }}</el-descriptions-item>
          <el-descriptions-item label="就诊业务号">{{ c.visitBizNo }}</el-descriptions-item>
          <el-descriptions-item label="结算号">{{ c.setlNo }}</el-descriptions-item>
          <el-descriptions-item label="住院号">{{ c.inpNo }}</el-descriptions-item>
          <el-descriptions-item label="入院科室">{{ c.deptName }}（{{ c.deptCode }}）</el-descriptions-item>
          <el-descriptions-item label="主管医师">{{ c.attendingDoctor }}</el-descriptions-item>
          <el-descriptions-item label="入院时间">{{ c.admitTime }}</el-descriptions-item>
          <el-descriptions-item label="出院时间">{{ c.dischargeTime }}</el-descriptions-item>
          <el-descriptions-item label="实际住院天数"><strong>{{ c.losDays }} 天</strong></el-descriptions-item>
        </el-descriptions>
      </div>

      <!-- 2. 结算信息 -->
      <div id="sec-settle" class="page-card wb-sec">
        <h3>结算信息</h3>
        <div class="settle-cards">
          <div class="st-box">
            <span>医疗总费用</span>
            <strong>¥{{ Number(c.totalFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong>
          </div>
          <div class="st-box blue">
            <span>医保基金支付</span>
            <strong>¥{{ Number(c.fundPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong>
          </div>
          <div class="st-box amber">
            <span>个人现金支付</span>
            <strong>¥{{ Number(c.cashPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong>
          </div>
          <div class="st-box teal">
            <span>DRG 2.0 标杆均费 ({{ c.drgCode }})</span>
            <strong>¥{{ Number(c.drgStdFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong>
          </div>
        </div>
      </div>

      <!-- 3. 诊断信息 -->
      <div id="sec-diagnoses" class="page-card wb-sec">
        <h3>诊断信息（{{ c.diagnoses?.length || 0 }} 项 ICD-10 编码）</h3>
        <el-table :data="c.diagnoses" size="small" border stripe>
          <el-table-column prop="seq" label="序号" width="62" />
          <el-table-column prop="type" label="诊断类别" width="100">
            <template #default="{ row }">
              <el-tag size="small" :type="row.type === '主诊断' ? 'primary' : 'info'">{{ row.type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="code" label="ICD-10 编码" width="130" />
          <el-table-column prop="name" label="诊断名称" min-width="200" />
          <el-table-column prop="admitCond" label="入院病情" width="105" />
          <el-table-column prop="outcome" label="转归" width="85" />
        </el-table>
      </div>

      <!-- 4. 手术信息 -->
      <div id="sec-procedures" class="page-card wb-sec">
        <h3>手术操作信息（{{ c.procedures?.length || 0 }} 项）</h3>
        <el-table :data="c.procedures" size="small" border stripe>
          <el-table-column prop="seq" label="序号" width="62" />
          <el-table-column prop="type" label="类别" width="95">
            <template #default="{ row }">
              <el-tag size="small" :type="row.type === '主手术' ? 'success' : 'info'">{{ row.type }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="code" label="ICD-9-CM-3" width="120" />
          <el-table-column prop="name" label="手术及操作名称" min-width="210" />
          <el-table-column prop="opDate" label="手术时间" width="145" />
          <el-table-column prop="surgeon" label="术者" width="90" />
          <el-table-column prop="level" label="级别" width="90" />
        </el-table>
      </div>

      <!-- 5. 费用构成 -->
      <div id="sec-fee-cats" class="page-card wb-sec">
        <h3>费用构成（{{ c.feeCategories?.length || 0 }} 类）</h3>
        <div class="fee-cat-grid">
          <div v-for="fc in c.feeCategories" :key="fc.category" class="fc-item">
            <div class="fc-top">
              <span>{{ fc.category }}</span>
              <strong>¥{{ Number(fc.amount).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong>
            </div>
            <el-progress :percentage="Math.min(100, Number(fc.ratio || 0))" :stroke-width="7" :show-text="false" />
            <div class="fc-pct">{{ fc.ratio }}%</div>
          </div>
        </div>
      </div>

      <!-- 6. 费用明细 (1,595 records paginated & searchable) -->
      <div id="sec-fee-items" class="page-card wb-sec">
        <div class="sec-head-row">
          <h3>费用明细（共 {{ feeTotal.toLocaleString() }} 条）</h3>
          <div style="display:flex;gap:8px;">
            <el-input
              v-model="feeKeyword"
              size="small"
              placeholder="搜索项目名或编码（如 BG1528）"
              clearable
              style="width: 220px"
              @keyup.enter="loadFees(1)"
            />
            <el-button size="small" type="primary" @click="loadFees(1)">筛选</el-button>
          </div>
        </div>
        <el-table :data="feeItems" size="small" border stripe v-loading="feeLoading">
          <el-table-column prop="seq_no" label="序号" width="64" />
          <el-table-column prop="fee_time" label="费用发生时间" width="152" />
          <el-table-column prop="item_name" label="项目名称" min-width="160" />
          <el-table-column prop="item_code" label="项目编码" width="105" />
          <el-table-column prop="yb_catalog_name" label="医保目录名称" min-width="165" show-overflow-tooltip />
          <el-table-column prop="detail_category" label="明细类别" width="100" />
          <el-table-column prop="yb_category" label="医保目录类别" width="102" />
          <el-table-column prop="spec" label="规格" width="105" />
          <el-table-column prop="qty" label="数量" width="60" />
          <el-table-column prop="unit_price" label="单价(元)" width="90" />
          <el-table-column prop="amount" label="金额(元)" width="96" />
          <el-table-column prop="order_dept" label="开单科室" width="95" />
        </el-table>
        <div style="margin-top: 12px; display:flex; justify-content: flex-end;">
          <el-pagination
            v-model:current-page="feePage"
            :page-size="20"
            :total="feeTotal"
            layout="total, prev, pager, next"
            small
            background
            @current-change="loadFees"
          />
        </div>
      </div>

      <!-- 7. 临床文书（病案首页、入院记录、病程记录、出院记录） -->
      <div id="sec-homepage" class="page-card wb-sec" v-if="c.documents?.homePage">
        <h3>住院病案首页（已合规脱敏）</h3>
        <p class="doc-text">{{ c.documents.homePage.summary }}</p>
      </div>

      <div id="sec-admission" class="page-card wb-sec" v-if="c.documents?.admissionRecord">
        <h3>入院记录 · {{ c.documents.admissionRecord.time }}</h3>
        <div class="doc-kv"><strong>主诉：</strong>{{ c.documents.admissionRecord.chiefComplaint }}</div>
        <div class="doc-kv"><strong>现病史：</strong>{{ c.documents.admissionRecord.presentIllness }}</div>
        <div class="doc-kv"><strong>体格检查：</strong>{{ c.documents.admissionRecord.physicalExam }}</div>
      </div>

      <div id="sec-progress" class="page-card wb-sec" v-if="c.documents?.progressNotes?.length">
        <h3>病程记录（{{ c.documents.progressNotes.length }} 份）</h3>
        <el-collapse>
          <el-collapse-item
            v-for="pn in c.documents.progressNotes.slice(0, showAllProgress ? 50 : 6)"
            :key="pn.seq"
            :title="`#${pn.seq} · ${pn.time} · ${pn.title}（${pn.doctor}）`"
          >
            <p class="doc-text">{{ pn.content }}</p>
          </el-collapse-item>
        </el-collapse>
        <el-button
          v-if="c.documents.progressNotes.length > 6"
          link
          type="primary"
          style="margin-top: 8px"
          @click="showAllProgress = !showAllProgress"
        >
          {{ showAllProgress ? '收起部分病程记录' : `展开全部 ${c.documents.progressNotes.length} 份病程记录` }}
        </el-button>
      </div>

      <div id="sec-discharge" class="page-card wb-sec" v-if="c.documents?.dischargeRecord">
        <h3>出院记录 · {{ c.documents.dischargeRecord.time }}</h3>
        <div class="doc-kv"><strong>诊疗经过：</strong>{{ c.documents.dischargeRecord.course }}</div>
        <div class="doc-kv"><strong>出院情况：</strong>{{ c.documents.dischargeRecord.dischargeStatus }}</div>
        <div class="doc-kv"><strong>出院医嘱：</strong>{{ c.documents.dischargeRecord.dischargeAdvice }}</div>
      </div>
    </section>

    <!-- Right Intelligent Analysis Rail -->
    <aside class="wb-right" v-if="c && !rightCollapsed">
      <div class="wr-card">
        <div class="wr-head">
          <strong>智能分析轨道</strong>
          <el-tag size="small" type="primary">监管审核</el-tag>
        </div>
        <div class="wr-audit-box" v-if="c.latestAudit">
          <div class="wra-row">
            <span>医保合规关注</span>
            <el-tag size="small" type="warning">{{ c.latestAudit.compliance.flaggedCount }} 项</el-tag>
          </div>
          <div class="wra-row">
            <span>临床合理性疑点</span>
            <el-tag size="small" type="danger">{{ c.latestAudit.clinical.flaggedCount }} 项（{{ c.latestAudit.clinical.maxSeverity }}）</el-tag>
          </div>
          <el-button type="primary" size="small" style="width:100%;margin-top:8px" @click="auditDrawerOpen = true">
            打开病例双线审核报告
          </el-button>
        </div>
        <el-button v-else type="warning" size="small" style="width:100%" :loading="auditing" @click="runAudit">
          立即发起双线审核
        </el-button>
      </div>

      <div class="wr-card">
        <div class="wr-head">
          <strong>诊疗决策与云影像</strong>
        </div>
        <div class="wr-btns">
          <el-button size="small" type="success" plain style="width:100%" @click="medDrawerOpen = true">
            查看推荐药耗（创新/国谈/新优）
          </el-button>
          <el-button size="small" type="primary" plain style="width:100%" @click="imagingDrawerOpen = true">
            打开云影像对比（{{ c.imagingCount || 0 }} 份）
          </el-button>
          <el-button size="small" plain style="width:100%" @click="goPregroup">
            DRG 2.0 预分组推演
          </el-button>
        </div>
      </div>

      <div class="wr-card" v-if="c.historyVisits?.length">
        <div class="wr-head">
          <strong>历史就医对比（{{ c.historyVisits.length }}）</strong>
        </div>
        <div v-for="h in c.historyVisits" :key="h.visitId" class="hist-visit-card">
          <div class="hv-time">{{ h.visitTime }}</div>
          <div class="hv-dept">{{ h.deptName }} · {{ h.medType }}</div>
          <div class="hv-diag">{{ h.primaryDiag }}</div>
          <el-button size="small" link type="primary" @click="openHistoryCompare(h.visitId)">
            对比本次就医 →
          </el-button>
        </div>
      </div>
    </aside>

    <!-- Drawers & Modals -->
    <DualAuditDrawer v-model="auditDrawerOpen" :audit="c?.latestAudit" @locate="onEvidenceLocate" />
    <MedRecommendDrawer v-model="medDrawerOpen" :case-id="caseId" />
    <HistoryCompareModal v-model="histModalOpen" :current-case="c" :initial-visit-id="selectedHistVisitId" />

    <el-drawer v-model="imagingDrawerOpen" title="云影像对比（DICOM 智能阅片与历史对照）" size="82%" append-to-body>
      <CloudImagingViewer :case-id="caseId" />
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';
import DualAuditDrawer from '@/components/DualAuditDrawer.vue';
import MedRecommendDrawer from '@/components/MedRecommendDrawer.vue';
import HistoryCompareModal from '@/components/HistoryCompareModal.vue';
import CloudImagingViewer from '@/components/CloudImagingViewer.vue';

const route = useRoute();
const router = useRouter();
const caseId = computed(() => String(route.params.caseId || 'DZBL-7').toUpperCase());

const loading = ref(false);
const auditing = ref(false);
const rightCollapsed = ref(false);
const showAllProgress = ref(false);
const activeAnchor = ref('sec-basic');

const c = ref<any>(null);
const feeItems = ref<any[]>([]);
const feeTotal = ref(0);
const feePage = ref(1);
const feeKeyword = ref('');
const feeLoading = ref(false);

const auditDrawerOpen = ref(false);
const medDrawerOpen = ref(false);
const histModalOpen = ref(false);
const selectedHistVisitId = ref('');
const imagingDrawerOpen = ref(false);

const visitSections = [
  { id: 'sec-basic', label: '基本信息' },
  { id: 'sec-settle', label: '结算信息' },
  { id: 'sec-diagnoses', label: '诊断信息' },
  { id: 'sec-procedures', label: '手术信息' },
  { id: 'sec-fee-cats', label: '费用构成' },
  { id: 'sec-fee-items', label: '费用明细' },
];

const docSections = computed(() => {
  const counts = c.value?.documents?.counts || {};
  return [
    { id: 'sec-homepage', label: '病案首页', count: counts.homePage ?? 1 },
    { id: 'sec-admission', label: '入院记录', count: counts.admission ?? 1 },
    { id: 'sec-progress', label: '病程记录', count: counts.progress ?? 0 },
    { id: 'sec-discharge', label: '出院记录', count: counts.discharge ?? 1 },
  ];
});

function scrollToSec(id: string) {
  activeAnchor.value = id;
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadCase() {
  loading.value = true;
  try {
    const res: any = await request.get(`/contest/cases/${caseId.value}`);
    c.value = res.data;
    await loadFees(1);
  } finally {
    loading.value = false;
  }
}

async function loadFees(p = 1) {
  feePage.value = p;
  feeLoading.value = true;
  try {
    const res: any = await request.get(`/contest/cases/${caseId.value}/fees`, {
      params: { page: p, pageSize: 20, keyword: feeKeyword.value },
    });
    feeItems.value = res.data?.list || [];
    feeTotal.value = res.data?.total || 0;
  } finally {
    feeLoading.value = false;
  }
}

async function runAudit() {
  auditing.value = true;
  try {
    const res: any = await request.post(`/contest/cases/${caseId.value}/audit/run`);
    if (c.value) c.value.latestAudit = res.data;
    ElMessage.success(`双线审核完成（Batch #${res.data.batchNo}）`);
    auditDrawerOpen.value = true;
  } finally {
    auditing.value = false;
  }
}

function goPregroup() {
  router.push({ path: '/contest/pre-grouping', query: { caseId: caseId.value } });
}

function openHistoryCompare(visitId: string) {
  selectedHistVisitId.value = visitId;
  histModalOpen.value = true;
}

function onEvidenceLocate(chip: any) {
  auditDrawerOpen.value = false;
  if (chip.section === 'imaging') {
    imagingDrawerOpen.value = true;
  } else if (chip.section === 'fees') {
    if (chip.targetCode) {
      feeKeyword.value = chip.targetCode;
      loadFees(1);
    }
    scrollToSec('sec-fee-items');
  } else if (chip.section === 'procedures') {
    scrollToSec('sec-procedures');
  } else if (chip.section === 'documents') {
    scrollToSec('sec-admission');
  } else {
    scrollToSec('sec-diagnoses');
  }
}

watch(caseId, () => loadCase());
onMounted(() => loadCase());
</script>

<style scoped>
.wb-shell {
  display: flex;
  gap: 14px;
  padding: 14px 18px 28px;
  align-items: flex-start;
}

.wb-left {
  width: 174px;
  flex-shrink: 0;
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 14px 12px;
  position: sticky;
  top: 102px;
}

.wl-group-title {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
  margin-bottom: 8px;
  padding-left: 8px;
}

.wl-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 13px;
  color: #334155;
  cursor: pointer;
  margin-bottom: 2px;
}
.wl-link:hover {
  background: #f1f6fd;
  color: #1565c0;
}
.wl-link.active {
  background: #eaf3ff;
  color: #1565c0;
  font-weight: 600;
}
.wl-count {
  font-size: 11px;
  background: #e2e8f0;
  color: #475569;
  border-radius: 999px;
  padding: 1px 7px;
}

.wb-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.patient-banner {
  background: #ffffff;
  border: 1px solid #d5e4f8;
  border-left: 4px solid #2563eb;
  border-radius: 12px;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  position: sticky;
  top: 96px;
  z-index: 15;
  box-shadow: 0 4px 14px rgba(15, 59, 120, 0.06);
}
.pb-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.pb-name {
  font-size: 17px;
  font-weight: 800;
  color: #0f3b78;
}
.pb-meta {
  font-size: 13px;
  color: #475569;
}
.pb-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.wb-sec h3 {
  margin: 0 0 12px;
  font-size: 15px;
  color: #0f3b78;
}

.sec-head-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  flex-wrap: wrap;
  gap: 8px;
}
.sec-head-row h3 {
  margin: 0;
}

.settle-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}
.st-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
}
.st-box span {
  display: block;
  font-size: 12px;
  color: #64748b;
}
.st-box strong {
  display: block;
  font-size: 17px;
  color: #0f172a;
  margin-top: 4px;
}
.st-box.blue strong { color: #1d4ed8; }
.st-box.amber strong { color: #d97706; }
.st-box.teal strong { color: #0f766e; }

.fee-cat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.fc-item {
  background: #f8fbff;
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 10px 12px;
}
.fc-top {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  margin-bottom: 6px;
}
.fc-pct {
  font-size: 11px;
  color: #64748b;
  margin-top: 4px;
  text-align: right;
}

.doc-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.75;
  color: #334155;
}
.doc-kv {
  font-size: 13.5px;
  line-height: 1.72;
  color: #334155;
  margin-bottom: 8px;
}

.wb-right {
  width: 268px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  position: sticky;
  top: 102px;
}

.wr-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 14px;
}

.wr-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 14px;
  color: #0f3b78;
}

.wra-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  font-size: 13px;
  border-bottom: 1px dashed #e2e8f0;
}

.wr-btns {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wr-btns :deep(.el-button + .el-button) {
  margin-left: 0;
}

.hist-visit-card {
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 9px 10px;
  margin-bottom: 8px;
  background: #fafcff;
}
.hv-time { font-size: 11.5px; color: #64748b; }
.hv-dept { font-size: 12.5px; font-weight: 700; color: #0f3b78; margin: 2px 0; }
.hv-diag { font-size: 12px; color: #475569; margin-bottom: 4px; }
</style>
