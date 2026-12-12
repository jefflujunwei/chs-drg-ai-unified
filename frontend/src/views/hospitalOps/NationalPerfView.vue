<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>公立医院综合绩效管理（国考监测 · 10大单病种 · DRG绩效）</h2>
        <p>覆盖国家三级公立医院绩效考核四大维度雷达得分、24项核心考核/监测指标填报审核、国家10大重点单病种质量监测及绩效DRG能力分析</p>
      </div>
      <div class="page-header-actions">
        <el-radio-group v-model="campusCode" size="small" @change="loadData">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-button size="small" type="primary" plain @click="$router.push('/bigscreen/perf-screen')">绩效管理大屏</el-button>
        <el-button size="small" type="primary" plain @click="$router.push('/bigscreen/inpatient-screen')">住院运行大屏</el-button>
        <el-button size="small" type="warning" plain @click="exportExcel">导出国考报表</el-button>
      </div>
    </div>

    <!-- Top Score & Core KPIs -->
    <div class="kpi-grid-5">
      <div class="kpi-card hero-score">
        <div class="kl" style="color: #dbeafe">国考预估总分（满分1000）</div>
        <div class="kv" style="color: #fff">{{ s.estimatedTotalScore ?? 924 }} 分</div>
        <div class="ks" style="color: #bae6fd">同比 +{{ s.yoyGrowthPct ?? 4.25 }}% · {{ s.grade }}</div>
      </div>
      <div class="kpi-card">
        <div class="kl">全院 CMI / DRG 总权重</div>
        <div class="kv">{{ s.cmi ?? 2.26 }}</div>
        <div class="ks">总权重 {{ s.totalRw ?? 0 }} · 入组率 {{ s.groupRate ?? 96.7 }}%</div>
      </div>
      <div class="kpi-card">
        <div class="kl">四级手术 / 微创手术占比</div>
        <div class="kv ok">{{ s.surgeryL4Ratio ?? 0 }}% / {{ s.surgeryMinRatio ?? 0 }}%</div>
        <div class="ks">累计手术 {{ Number(s.surgeryTotal || 0).toLocaleString() }} 台次</div>
      </div>
      <div class="kpi-card">
        <div class="kl">RW ≥ 2 高难度病例</div>
        <div class="kv">{{ s.rwGe2Count ?? 0 }} 例</div>
        <div class="ks">占入组病例 {{ s.rwGe2Ratio ?? 0 }}%</div>
      </div>
      <div class="kpi-card warn-card">
        <div class="kl">指标填报待审核</div>
        <div class="kv amber">{{ s.pendingAuditCount ?? 0 }} 项</div>
        <div class="ks">支持在线修正数值与审核流转</div>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="activeTab">
        <!-- Tab 1: 国考全院概况与24项指标填报审核 -->
        <el-tab-pane label="国考全院概况与指标填报审核" name="exam">
          <div style="display: grid; grid-template-columns: 360px 1fr; gap: 14px; margin-bottom: 14px">
            <EChartBox title="国考四大分类维度得分雷达图" :option="radarOpt" height="250px" />
            <div class="dim-cards">
              <div v-for="d in data.dimensionScores" :key="d.dimension" class="dim-card">
                <div class="dc-head">
                  <strong>{{ d.dimension }}</strong>
                  <el-tag size="small" type="success">{{ d.score }} / 100分</el-tag>
                </div>
                <el-progress :percentage="Math.min(100, Math.round(d.score))" :stroke-width="10" :color="d.score >= 92 ? '#16a34a' : '#2563eb'" />
                <div class="dc-foot">纳管指标 {{ d.count }} 项 · 已审定 {{ d.approvedCount }} 项</div>
              </div>
            </div>
          </div>

          <div class="toolbar-row">
            <div style="display: flex; gap: 8px; flex-wrap: wrap">
              <el-radio-group v-model="dimension" size="small" @change="loadData">
                <el-radio-button value="all">全部维度</el-radio-button>
                <el-radio-button value="医疗质量">医疗质量</el-radio-button>
                <el-radio-button value="运营效率">运营效率</el-radio-button>
                <el-radio-button value="持续发展">持续发展</el-radio-button>
                <el-radio-button value="满意度评价">满意度评价</el-radio-button>
              </el-radio-group>
              <el-radio-group v-model="indicatorType" size="small" @change="loadData">
                <el-radio-button value="all">考核+监测</el-radio-button>
                <el-radio-button value="exam">国考考核指标</el-radio-button>
                <el-radio-button value="monitor">日常监测指标</el-radio-button>
              </el-radio-group>
            </div>
          </div>

          <el-table :data="data.indicators" border size="small" max-height="420">
            <el-table-column prop="code" label="编码" width="76" fixed />
            <el-table-column prop="dimension" label="维度" width="94" fixed />
            <el-table-column prop="name" label="国考指标名称" min-width="210" fixed show-overflow-tooltip />
            <el-table-column label="全院本期" width="95">
              <template #default="{ row }"><strong>{{ row.hospital_val }}{{ row.unit }}</strong></template>
            </el-table-column>
            <el-table-column prop="yangpu_val" label="杨浦院区" width="88" />
            <el-table-column prop="jiading_val" label="嘉定院区" width="88" />
            <el-table-column prop="prev_year_val" label="去年同期" width="88" />
            <el-table-column prop="national_bench" label="全国标杆" width="88" />
            <el-table-column prop="actual_score" label="折算得分" width="88" sortable>
              <template #default="{ row }">
                <span :style="{ color: Number(row.actual_score) >= 90 ? '#16a34a' : '#d97706', fontWeight: 700 }">{{ row.actual_score }}</span>
              </template>
            </el-table-column>
            <el-table-column label="审核状态" width="95">
              <template #default="{ row }">
                <el-tag :type="row.audit_status === 'approved' ? 'success' : 'warning'" size="small">
                  {{ row.audit_status === 'approved' ? '已审定' : '待审核' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="115" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openEdit(row)">填报/审核</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 2: 国家10大重点单病种质量监测 -->
        <el-tab-pane label="国家 10 大重点单病种质量监测" name="singleDisease">
          <EChartBox title="国家 10 大单病种次均费用 vs 标杆费用对比(元)" :option="sdChartOpt" height="255px" style="margin-bottom: 12px" />
          <el-table :data="data.singleDiseases" border size="small" max-height="420">
            <el-table-column prop="campus_name" label="院区" width="88" />
            <el-table-column prop="disease_code" label="编码" width="76" />
            <el-table-column prop="disease_name" label="单病种名称" min-width="180" />
            <el-table-column prop="dept_name" label="主力科室" width="120" />
            <el-table-column prop="med_group_name" label="责任医疗组" width="130" />
            <el-table-column prop="case_count" label="收治例数" width="85" sortable />
            <el-table-column prop="avg_fee" label="均次费用(元)" width="108" sortable />
            <el-table-column prop="bench_fee" label="标杆均费" width="95" />
            <el-table-column prop="avg_los" label="平均住院日" width="95" />
            <el-table-column prop="mortality_rate" label="病死率%" width="85" />
            <el-table-column prop="quality_score" label="质控得分" width="88" sortable />
            <el-table-column label="达标判定" width="95">
              <template #default="{ row }">
                <el-tag :type="Number(row.is_compliant) === 1 ? 'success' : 'danger'" size="small">
                  {{ Number(row.is_compliant) === 1 ? '达标' : '待整改' }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="editDialog" title="国考绩效指标填报与审定" width="460px">
      <el-form :model="editForm" label-width="110px" size="small">
        <el-form-item label="指标名称"><strong>{{ editForm.code }} {{ editForm.name }}</strong></el-form-item>
        <el-form-item label="全院填报值"><el-input-number v-model="editForm.hospital_val" :step="0.5" style="width: 100%" /></el-form-item>
        <el-form-item label="杨浦院区值"><el-input-number v-model="editForm.yangpu_val" :step="0.5" style="width: 100%" /></el-form-item>
        <el-form-item label="嘉定院区值"><el-input-number v-model="editForm.jiading_val" :step="0.5" style="width: 100%" /></el-form-item>
        <el-form-item label="折算得分"><el-input-number v-model="editForm.actual_score" :min="0" :max="100" style="width: 100%" /></el-form-item>
        <el-form-item label="审核状态">
          <el-radio-group v-model="editForm.audit_status">
            <el-radio-button value="approved">审核通过</el-radio-button>
            <el-radio-button value="pending">待复核</el-radio-button>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog = false">取消</el-button>
        <el-button type="primary" @click="saveIndicator">保存并生效</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { api, downloadFile } from '../../api/client';
import EChartBox from '../../components/EChartBox.vue';

const activeTab = ref('exam');
const campusCode = ref('all');
const dimension = ref('all');
const indicatorType = ref('all');
const data = ref<any>({ summary: {}, dimensionScores: [], indicators: [], singleDiseases: [], singleDiseasesAgg: [] });
const s = computed(() => data.value.summary || {});

const editDialog = ref(false);
const editForm = reactive({ id: '', code: '', name: '', hospital_val: 0, yangpu_val: 0, jiading_val: 0, actual_score: 90, audit_status: 'approved' });

async function loadData() {
  const resp = await api.get('/api/hospital-ops/perf/overview', {
    params: { campusCode: campusCode.value, dimension: dimension.value, indicatorType: indicatorType.value },
  });
  data.value = resp.data.data;
}

function openEdit(row: any) {
  Object.assign(editForm, {
    id: row.id, code: row.code, name: row.name,
    hospital_val: Number(row.hospital_val), yangpu_val: Number(row.yangpu_val),
    jiading_val: Number(row.jiading_val), actual_score: Number(row.actual_score),
    audit_status: row.audit_status,
  });
  editDialog.value = true;
}

async function saveIndicator() {
  await api.put(`/api/hospital-ops/perf/indicators/${editForm.id}`, editForm);
  ElMessage.success('国考指标已更新并持久化至数据库');
  editDialog.value = false;
  await loadData();
}

function exportExcel() {
  downloadFile('/api/hospital-ops/perf/export', '公立医院国考绩效监测明细表.xlsx');
}

const radarOpt = computed(() => {
  const ds = data.value.dimensionScores || [];
  if (!ds.length) return {};
  return {
    tooltip: {},
    radar: {
      radius: '64%',
      indicator: ds.map((d: any) => ({ name: d.dimension, max: 100 })),
    },
    series: [{
      type: 'radar',
      data: [{ value: ds.map((d: any) => d.score), name: '维度得分', areaStyle: { color: 'rgba(37,99,235,0.22)' }, itemStyle: { color: '#2563eb' } }],
    }],
  };
});

const sdChartOpt = computed(() => {
  const agg = data.value.singleDiseasesAgg || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['本院均次费用(元)', '全国标杆均费(元)'], top: 0 },
    grid: { left: 56, right: 20, top: 32, bottom: 52 },
    xAxis: { type: 'category', data: agg.map((x: any) => x.diseaseName.slice(0, 7)), axisLabel: { rotate: 20, fontSize: 11, interval: 0 } },
    yAxis: { type: 'value', name: '元' },
    series: [
      { name: '本院均次费用(元)', type: 'bar', data: agg.map((x: any) => x.avgFee), itemStyle: { color: '#2563eb' } },
      { name: '全国标杆均费(元)', type: 'line', smooth: true, data: agg.map((x: any) => x.benchFee), itemStyle: { color: '#f59e0b' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.kpi-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.kpi-card { background: #fff; border: 1px solid #e2eaf4; border-radius: 10px; padding: 14px 16px; }
.kpi-card.hero-score { background: linear-gradient(135deg, #0f3b78, #2563eb); border-color: #1d4ed8; }
.kpi-card.warn-card { background: linear-gradient(135deg, #fffbeb, #fff7ed); border-color: #fde68a; }
.kl { font-size: 12px; color: #64748b; }
.kv { font-size: 21px; font-weight: 800; color: #0f3b78; margin: 4px 0; }
.kv.ok { color: #16a34a; }
.kv.amber { color: #d97706; }
.ks { font-size: 11.5px; color: #64748b; }
.dim-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-content: center; }
.dim-card { padding: 14px 16px; border-radius: 10px; background: #f8fbff; border: 1px solid #dbeafe; display: flex; flex-direction: column; gap: 8px; }
.dc-head { display: flex; justify-content: space-between; align-items: center; font-size: 14px; color: #0f3b78; }
.dc-foot { font-size: 12px; color: #64748b; }
.toolbar-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; gap: 8px; }
</style>
