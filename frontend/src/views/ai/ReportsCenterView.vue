<template>
  <div class="page-container">
    <div class="page-card rpt-head">
      <div>
        <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">报告中心 · 按适用对象选择报告</h2>
        <span class="rh-sub">内容版本 <code>business-v1</code> ｜ 支持一键生成正式中文 PDF 报告、在线预览与下载归档</span>
      </div>
      <el-tag type="primary" effect="plain">PDF · business-v1 · 9 套业务预设</el-tag>
    </div>

    <!-- 3 Categories x 3 Presets -->
    <div v-for="cat in categories" :key="cat" class="cat-section">
      <h3 class="cat-title">{{ cat }}</h3>
      <div class="preset-grid">
        <article
          v-for="p in presetsByCat(cat)"
          :key="p.key"
          class="preset-card"
        >
          <div class="pc-top">
            <el-tag size="small" type="primary">{{ p.targetRole }}</el-tag>
            <el-tag size="small" effect="plain" type="info">PDF · {{ p.version }}</el-tag>
          </div>
          <h4>{{ p.title }}</h4>
          <p>{{ p.subtitle }}</p>
          <div class="pc-foot">
            <el-button
              type="primary"
              size="small"
              :loading="generatingKey === p.key"
              @click="generateReport(p)"
            >
              {{ generatingKey === p.key ? '正在验证身份并生成报告…' : '生成并查看 PDF 报告' }}
            </el-button>
          </div>
        </article>
      </div>
    </div>

    <!-- Generated History -->
    <div class="page-card" style="margin-top: 18px" v-if="history.length > 0">
      <h3 style="margin: 0 0 12px; font-size: 15px; color: #0f3b78">最近已生成报告记录（{{ history.length }}）</h3>
      <el-table :data="history" size="small" border stripe>
        <el-table-column prop="report_id" label="报告编号" width="165" />
        <el-table-column prop="category" label="分类" width="120" />
        <el-table-column prop="title" label="报告标题" min-width="240" />
        <el-table-column prop="target_role" label="适用对象" width="145" />
        <el-table-column prop="created_at" label="生成时间" width="165" />
        <el-table-column label="操作" width="160" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="downloadPdf(row.report_id, true)">在线打开PDF</el-button>
            <el-button link type="success" size="small" @click="downloadPdf(row.report_id, false)">下载</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- Generated Report Preview Dialog -->
    <el-dialog v-model="previewOpen" :title="latestReport?.title || '报告预览'" width="760px">
      <div v-if="latestReport?.previewPayload" class="rpt-preview">
        <div class="rp-banner">
          <div>{{ latestReport.previewPayload.category }} · {{ latestReport.previewPayload.versionTag }} · 编号 {{ latestReport.reportId }}</div>
          <small>适用对象：{{ latestReport.previewPayload.targetRole }} · 生成时间：{{ latestReport.previewPayload.generatedAt }}</small>
        </div>

        <div class="rp-kpis">
          <div v-for="k in latestReport.previewPayload.kpis" :key="k.label" class="rp-kpi">
            <span>{{ k.label }}</span>
            <strong>{{ k.value }}</strong>
          </div>
        </div>

        <div v-for="sec in latestReport.previewPayload.sections" :key="sec.heading" class="rp-sec">
          <h5>{{ sec.heading }}</h5>
          <p v-for="(p, pi) in sec.paragraphs" :key="pi">{{ p }}</p>
          <ul v-if="sec.bullets?.length">
            <li v-for="(b, bi) in sec.bullets" :key="bi">{{ b }}</li>
          </ul>
        </div>
      </div>
      <template #footer>
        <el-button @click="previewOpen = false">关闭</el-button>
        <el-button type="primary" @click="downloadPdf(latestReport.reportId, true)">浏览器打开完整 PDF</el-button>
        <el-button type="success" @click="downloadPdf(latestReport.reportId, false)">下载正式 PDF 文件</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import request, { TOKEN_KEY } from '@/api/request';

const presets = ref<any[]>([]);
const history = ref<any[]>([]);
const generatingKey = ref('');
const previewOpen = ref(false);
const latestReport = ref<any>(null);

const categories = ['单病例审核', '病组画像分析', '月度DRG运营专题'];

function presetsByCat(cat: string) {
  return presets.value.filter((p) => p.category === cat);
}

async function loadPresets() {
  const res: any = await request.get('/contest/reports/presets');
  presets.value = res.data?.presets || [];
  history.value = res.data?.history || [];
}

async function generateReport(preset: any) {
  generatingKey.value = preset.key;
  try {
    const res: any = await request.post('/contest/reports', { presetKey: preset.key });
    latestReport.value = res.data;
    previewOpen.value = true;
    ElMessage.success('正式中文 PDF 报告已生成');
    await loadPresets();
  } finally {
    generatingKey.value = '';
  }
}

function downloadPdf(reportId: string, inline: boolean) {
  const token = localStorage.getItem(TOKEN_KEY) || '';
  const url = `/prod-api/contest/reports/${encodeURIComponent(reportId)}/download?inline=${inline ? '1' : '0'}&token=${encodeURIComponent(token)}`;
  window.open(url, '_blank');
}

onMounted(() => loadPresets());
</script>

<style scoped>
.rpt-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}
.rh-sub {
  font-size: 12.5px;
  color: #64748b;
}
.cat-section {
  margin-bottom: 18px;
}
.cat-title {
  margin: 0 0 10px;
  font-size: 15px;
  color: #0f3b78;
  padding-left: 8px;
  border-left: 3px solid #2563eb;
}
.preset-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
}
.preset-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.pc-top {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 10px;
}
.preset-card h4 {
  margin: 0 0 6px;
  font-size: 14.5px;
  color: #0f172a;
}
.preset-card p {
  margin: 0 0 14px;
  font-size: 12.5px;
  color: #64748b;
  line-height: 1.55;
  flex: 1;
}
.pc-foot {
  display: flex;
  justify-content: flex-end;
}

.rp-banner {
  background: #0f3b78;
  color: #ffffff;
  padding: 12px 16px;
  border-radius: 10px;
  margin-bottom: 12px;
}
.rp-banner small {
  display: block;
  opacity: 0.85;
  margin-top: 3px;
}
.rp-kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}
.rp-kpi {
  background: #f1f6fd;
  border: 1px solid #d5e4f8;
  border-radius: 8px;
  padding: 8px 10px;
}
.rp-kpi span { display: block; font-size: 11px; color: #64748b; }
.rp-kpi strong { font-size: 13px; color: #0f3b78; }
.rp-sec {
  margin-bottom: 12px;
}
.rp-sec h5 {
  margin: 0 0 5px;
  color: #0f3b78;
  font-size: 13.5px;
}
.rp-sec p, .rp-sec li {
  font-size: 13px;
  color: #334155;
  line-height: 1.65;
}
</style>
