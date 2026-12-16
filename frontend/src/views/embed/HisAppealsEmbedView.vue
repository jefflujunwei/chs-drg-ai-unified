<template>
  <div class="his-embed-shell">
    <header class="his-embed-header">
      <div class="his-title-block">
        <div class="his-badge">HIS 临床医生工作站 · 嵌入式医保申诉</div>
        <h1>临床医生医保违规单申诉工作台</h1>
        <p>实时同步医保办分发至本科室与本人的待申诉违规单，支持一键获取申诉重点、自动生成申诉草稿及上传图片/Word 佐证材料</p>
      </div>
      <div class="his-header-controls">
        <el-select v-model="q.deptCode" size="small" style="width: 140px" @change="loadBills">
          <el-option label="全部临床科室" value="all" />
          <el-option v-for="d in depts" :key="d.code" :label="d.name" :value="d.code" />
        </el-select>
        <el-select v-model="q.doctorCode" filterable size="small" style="width: 195px" @change="loadBills">
          <el-option label="全部临床医师" value="all" />
          <el-option
            v-for="doc in doctors"
            :key="doc.code"
            :label="`${doc.name} (${doc.dept_name || doc.dept_code}) · 待申诉 ${doc.pending_count}`"
            :value="doc.code"
          />
        </el-select>
        <el-button type="primary" size="small" @click="loadBills">刷新待申诉单</el-button>
      </div>
    </header>

    <section class="his-body">
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">HIS 已接收违规单</div><div class="kpi-value blue">{{ summary.total ?? 0 }} 份</div></div>
        <div class="kpi-card"><div class="kpi-label">待医生申诉处理</div><div class="kpi-value amber">{{ summary.pendingAppeal ?? 0 }} 份</div></div>
        <div class="kpi-card"><div class="kpi-label">已提交待医保办复核</div><div class="kpi-value blue">{{ summary.appealed ?? 0 }} 份</div></div>
        <div class="kpi-card">
          <div class="kpi-label">申诉通过 / 已认定扣款</div>
          <div class="kpi-value green">{{ summary.approved ?? 0 }} / <span style="color:#f5222d">{{ summary.deducted ?? 0 }}</span></div>
          <div class="kpi-sub">涉及疑点总额 ¥{{ summary.totalSuspectedAmt ?? 0 }}</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="filter-bar">
          <el-radio-group v-model="q.status" size="small" @change="loadBills">
            <el-radio-button value="all">全部违规单</el-radio-button>
            <el-radio-button value="dispatched">待医生申诉 ({{ summary.pendingAppeal ?? 0 }})</el-radio-button>
            <el-radio-button value="appealed">已提交审核 ({{ summary.appealed ?? 0 }})</el-radio-button>
            <el-radio-button value="ybb_approved">申诉通过 ({{ summary.approved ?? 0 }})</el-radio-button>
            <el-radio-button value="deducted">认定扣款 ({{ summary.deducted ?? 0 }})</el-radio-button>
          </el-radio-group>
          <el-input v-model="q.keyword" size="small" placeholder="违规单号/病案号/患者/规则/项目" style="width: 220px" clearable @keyup.enter="loadBills" />
          <el-button type="primary" size="small" @click="loadBills">查询</el-button>
        </div>

        <el-table :data="bills" border size="small" v-loading="loading">
          <el-table-column prop="bill_no" label="违规单号" width="125" />
          <el-table-column prop="medcasno" label="病案号" width="110" />
          <el-table-column prop="ipt_otp_no" label="住院号" width="110" />
          <el-table-column prop="psn_name" label="患者姓名" width="85" />
          <el-table-column prop="dept_name" label="科室" width="110" />
          <el-table-column prop="doctor_name" label="责任医师" width="85" />
          <el-table-column prop="rule_name" label="违规规则" min-width="180" show-overflow-tooltip />
          <el-table-column prop="item_name" label="涉及项目" width="140" show-overflow-tooltip />
          <el-table-column prop="suspected_amt" label="疑点金额(元)" width="105" />
          <el-table-column label="申诉状态" width="115">
            <template #default="{ row }">
              <el-tag size="small" :type="row.dispatch_status === 'ybb_approved' ? 'success' : row.dispatch_status === 'deducted' ? 'danger' : row.dispatch_status === 'dispatched' ? 'warning' : 'primary'">
                {{ statusLabel(row.dispatch_status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="160" fixed="right">
            <template #default="{ row }">
              <el-button v-if="row.dispatch_status === 'dispatched'" link type="primary" size="small" @click="openAppeal(row)">填写申诉材料</el-button>
              <el-button v-if="row.appeal" link type="success" size="small" @click="openViewAppeal(row)">查看已提交申诉</el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </section>

    <!-- Submit Appeal Dialog -->
    <el-dialog v-model="appealDialog" title="HIS 医生工作站 — 填写并提交申诉材料" width="600px">
      <div v-if="assist" class="qc-callout" style="margin-bottom: 12px">
        <div><b>申诉单号 / 患者：</b>{{ assist.billNo }} / {{ assist.psnName }}（病案号 {{ assist.medcasno }}）</div>
        <div style="margin-top: 4px"><b>系统辅助申诉重点：</b>{{ assist.appealFocus }}</div>
        <div style="margin-top: 4px"><b>系统辅助申诉建议：</b>{{ assist.appealAdvice }}</div>
        <div v-if="assist.suggestedMaterials?.length" style="margin-top: 4px">
          <b>建议准备佐证：</b>{{ assist.suggestedMaterials.join('、') }}
        </div>
      </div>
      <el-form label-width="95px" size="small">
        <el-form-item label="申诉说明正文">
          <el-input v-model="appealContent" type="textarea" :rows="4" placeholder="请结合临床诊疗经过说明用药/项目合理性" />
        </el-form-item>
        <el-form-item label="上传图片/Word">
          <input type="file" multiple accept="image/*,.doc,.docx,.pdf" @change="onFileChange" />
          <div v-if="appealFiles.length" style="font-size: 12px; color: #0f6f9f; margin-top: 4px">
            已选择 {{ appealFiles.length }} 个文件：{{ appealFiles.map((f) => f.name).join('、') }}
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="appealDialog = false">取消</el-button>
        <el-button type="primary" @click="submitAppeal">提交申诉至医保办</el-button>
      </template>
    </el-dialog>

    <!-- View Submitted Appeal Dialog -->
    <el-dialog v-model="viewDialog" title="已提交申诉材料与审核结果" width="580px">
      <el-descriptions v-if="viewRow" :column="2" border size="small" style="margin-bottom: 12px">
        <el-descriptions-item label="违规单号">{{ viewRow.bill_no }}</el-descriptions-item>
        <el-descriptions-item label="患者 / 病案号">{{ viewRow.psn_name }} ({{ viewRow.medcasno }})</el-descriptions-item>
        <el-descriptions-item label="提交医师">{{ viewRow.appeal?.doctor_name || viewRow.doctor_name }}</el-descriptions-item>
        <el-descriptions-item label="当前状态">{{ statusLabel(viewRow.dispatch_status) }}</el-descriptions-item>
        <el-descriptions-item label="申诉正文" :span="2">{{ viewRow.appeal?.appeal_content }}</el-descriptions-item>
        <el-descriptions-item label="医保办审核意见" :span="2">{{ viewRow.appeal?.ybb_comment || '待医保办审核' }}</el-descriptions-item>
      </el-descriptions>
      <div v-if="viewRow?.appeal?.attachments?.length">
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 8px">已上传佐证材料</div>
        <div style="display: flex; flex-wrap: wrap; gap: 10px">
          <div v-for="f in viewRow.appeal.attachments" :key="f.fileId" style="border: 1px solid #e4e7ed; border-radius: 6px; padding: 6px; text-align: center">
            <el-image
              v-if="isImage(f)"
              :src="`${f.url}?inline=1`"
              :preview-src-list="viewImageUrls"
              preview-teleported
              fit="cover"
              style="width: 100px; height: 74px; border-radius: 4px; display: block; cursor: zoom-in"
            />
            <div style="font-size: 11px; color: #475569; max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 4px">{{ f.originalName }}</div>
            <a :href="f.url" target="_blank" style="font-size: 12px; color: #2563eb; text-decoration: none">下载附件</a>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage } from 'element-plus';
import axios from 'axios';

const route = useRoute();
const loading = ref(false);
const depts = ref<any[]>([]);
const doctors = ref<any[]>([]);
const q = reactive({
  deptCode: String(route.query.deptCode || 'all'),
  doctorCode: String(route.query.doctorCode || 'all'),
  status: 'all',
  keyword: '',
});
const summary = ref<any>({});
const bills = ref<any[]>([]);

const appealDialog = ref(false);
const curBill = ref<any>(null);
const assist = ref<any>(null);
const appealContent = ref('');
const appealFiles = ref<File[]>([]);

const viewDialog = ref(false);
const viewRow = ref<any>(null);

function statusLabel(s: string) {
  return s === 'dispatched' ? '待医生申诉' : s === 'appealed' ? '已提交待审' : s === 'ybb_approved' ? '申诉通过免扣' : s === 'deducted' ? '已认定扣款' : s;
}

function isImage(f: any) {
  const name = String(f?.originalName || f?.fileId || '').toLowerCase();
  const mime = String(f?.mimeType || '').toLowerCase();
  return mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/.test(name);
}

const viewImageUrls = computed(() =>
  (viewRow.value?.appeal?.attachments || []).filter(isImage).map((f: any) => `${f.url}?inline=1`)
);

async function loadMeta() {
  const res = await axios.get('/api/smart-audit/his-workstation/meta');
  depts.value = res.data.data.depts || [];
  doctors.value = res.data.data.doctors || [];
}

async function loadBills() {
  loading.value = true;
  try {
    const res = await axios.get('/api/smart-audit/his-workstation/bills', { params: q });
    summary.value = res.data.data.summary || {};
    bills.value = res.data.data.list || [];
  } finally {
    loading.value = false;
  }
}

async function openAppeal(row: any) {
  curBill.value = row;
  const res = await axios.get(`/api/smart-audit/his-workstation/assist/${row.id}`);
  assist.value = res.data.data;
  appealContent.value = assist.value.draftTemplate || '';
  appealFiles.value = [];
  appealDialog.value = true;
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  appealFiles.value = Array.from(input.files || []);
}

async function submitAppeal() {
  if (!curBill.value) return;
  const fd = new FormData();
  fd.append('billId', curBill.value.id);
  fd.append('appealFocus', assist.value?.appealFocus || '');
  fd.append('appealAdvice', assist.value?.appealAdvice || '');
  fd.append('appealContent', appealContent.value);
  fd.append('doctorCode', curBill.value.doctor_code || (q.doctorCode !== 'all' ? q.doctorCode : ''));
  fd.append('doctorName', curBill.value.doctor_name || '');
  appealFiles.value.forEach((f) => fd.append('files', f));
  const res = await axios.post('/api/smart-audit/his-workstation/appeals', fd);
  ElMessage.success(res.data.msg || '申诉提交成功');
  appealDialog.value = false;
  await Promise.all([loadMeta(), loadBills()]);
}

function openViewAppeal(row: any) {
  viewRow.value = row;
  viewDialog.value = true;
}

onMounted(async () => {
  await loadMeta();
  await loadBills();
});
</script>

<style scoped>
.his-embed-shell {
  min-height: 100vh;
  background: #f1f5f9;
  display: flex;
  flex-direction: column;
}
.his-embed-header {
  background: linear-gradient(120deg, #0b3b66 0%, #0f6f9f 55%, #1d4ed8 100%);
  color: #fff;
  padding: 18px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
}
.his-badge {
  display: inline-block;
  font-size: 11px;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  margin-bottom: 6px;
}
.his-title-block h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}
.his-title-block p {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.86);
}
.his-header-controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.his-body {
  padding: 18px 24px;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
}
</style>
