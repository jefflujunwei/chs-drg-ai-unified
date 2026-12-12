<template>
  <BigScreenShell title="公立医院绩效管理指挥大屏" v-model:campusCode="campusCode" backPath="/perf/national-exam">
    <!-- Top 7 Executive KPI Strip -->
    <div class="kpi-strip-7">
      <div class="dk-kpi"><span class="l">门急诊总人次</span><strong class="v cyan">{{ Number(k.opErVisits || 0).toLocaleString() }}</strong></div>
      <div class="dk-kpi"><span class="l">出院总人次</span><strong class="v">{{ Number(k.ipDischarges || 0).toLocaleString() }}</strong></div>
      <div class="dk-kpi"><span class="l">手术总台次</span><strong class="v green">{{ Number(k.surgeryTotal || 0).toLocaleString() }}</strong></div>
      <div class="dk-kpi"><span class="l">平均住院日</span><strong class="v">{{ k.avgLos ?? 8.4 }} 天</strong></div>
      <div class="dk-kpi"><span class="l">床位使用率</span><strong class="v cyan">{{ k.bedOccupancyRate ?? 89 }}%</strong></div>
      <div class="dk-kpi"><span class="l">国考 CMI</span><strong class="v green">{{ k.cmi ?? 2.26 }}</strong></div>
      <div class="dk-kpi"><span class="l">高难病例(RW≥2)</span><strong class="v amber">{{ k.highDifficultyCases ?? 0 }} 例</strong></div>
    </div>

    <!-- 3-Column Dark Grid -->
    <div class="grid-3">
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>门急诊 vs 住院手术构成</span><small>手术服务能力</small></div>
          <EChartBox :option="surgMixOpt" height="185px" />
        </div>
        <div class="dk-panel">
          <div class="dp-h"><span>四级 / 微创 / 日间手术分级结构</span><small>国考核心占比</small></div>
          <div class="tier-bars">
            <div v-for="t in d.surgeryTiers" :key="t.name" class="tb-item">
              <div class="tb-row"><span>{{ t.name }}</span><strong>{{ Number(t.count).toLocaleString() }} 台 ({{ t.ratio }}%)</strong></div>
              <div class="tb-bg"><div class="tb-fill" :style="{ width: `${Math.min(100, t.ratio * 1.8)}%` }"></div></div>
            </div>
          </div>
        </div>
        <div class="dk-panel flex-1">
          <div class="dp-h"><span>DRG 权重 RW 结构分布</span><small>高权重占比</small></div>
          <EChartBox :option="rwOpt" height="180px" />
        </div>
      </div>

      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>医疗质量安全 5 项核心红线</span><small>国考监测指标</small></div>
          <div class="qual-5">
            <div v-for="q in d.qualityCards" :key="q.label" class="q5-card">
              <div class="q5-val">{{ q.value }}</div>
              <div class="q5-lbl">{{ q.label }}</div>
            </div>
          </div>
        </div>
        <div class="dk-panel flex-1">
          <div class="dp-h"><span>国家 10 大单病种质量控制监测</span><small>收治例数与质控得分</small></div>
          <EChartBox :option="sdOpt" height="230px" />
        </div>
        <div class="dk-panel">
          <div class="dp-h"><span>12 个月住院次均费用与增幅趋势</span><small>控费合规监控</small></div>
          <EChartBox :option="feeTrendOpt" height="195px" />
        </div>
      </div>

      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>运营效率 · 医疗收入结构占比</span><small>医疗服务收入占比</small></div>
          <EChartBox :option="revMixOpt" height="225px" />
        </div>
        <div class="dk-panel flex-1">
          <div class="dp-h"><span>收入结构明细台账</span><small>总收入 ¥{{ Number(k.totalRevWan || 0).toLocaleString() }} 万</small></div>
          <div class="rev-rows">
            <div v-for="r in d.revMix" :key="r.name" class="rr-item">
              <span class="rr-name">{{ r.name }}</span>
              <strong class="rr-val">¥{{ Number(r.value).toLocaleString() }} 万</strong>
              <span class="rr-pct">{{ k.totalRevWan ? Math.round((r.value / k.totalRevWan) * 1000) / 10 : 0 }}%</span>
            </div>
          </div>
          <div style="margin-top: auto; padding-top: 12px; display: flex; gap: 8px">
            <el-button size="small" type="primary" style="flex: 1" @click="$router.push('/perf/national-exam')">进入国考填报工作台</el-button>
            <el-button size="small" type="success" plain style="flex: 1" @click="$router.push('/bigscreen/inpatient-screen')">切换住院大屏</el-button>
          </div>
        </div>
      </div>
    </div>
  </BigScreenShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '../../api/client';
import BigScreenShell from '../../components/BigScreenShell.vue';
import EChartBox from '../../components/EChartBox.vue';

const campusCode = ref('all');
const d = ref<any>({ kpis: {}, surgeryMix: [], surgeryTiers: [], rwStructure: [], qualityCards: [], revMix: [], singleDiseases: [], avgFeeTrend: [] });
const k = computed(() => d.value.kpis || {});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/bigscreen/perf', { params: { campusCode: campusCode.value } });
  d.value = resp.data.data;
}
watch(campusCode, loadData);

const surgMixOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}台 ({d}%)' },
  legend: { orient: 'vertical', right: 8, top: 'center', textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#38bdf8', '#a78bfa'],
  series: [{ type: 'pie', radius: ['45%', '72%'], center: ['32%', '50%'], label: { show: true, position: 'inside', formatter: '{d}%', color: '#fff', fontSize: 11 }, data: d.value.surgeryMix || [] }],
}));

const rwOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}例 ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#f43f5e', '#f59e0b', '#38bdf8', '#2dd4bf'],
  series: [{ type: 'pie', radius: ['44%', '70%'], center: ['30%', '50%'], label: { show: false }, data: d.value.rwStructure || [] }],
}));

const revMixOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}万 ({d}%)' },
  legend: { bottom: 0, textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#34d399', '#38bdf8', '#a78bfa', '#fbbf24'],
  series: [{ type: 'pie', radius: ['42%', '68%'], center: ['50%', '44%'], label: { show: true, formatter: '{d}%', color: '#e2f1ff', fontSize: 11 }, data: d.value.revMix || [] }],
}));

const sdOpt = computed(() => {
  const list = d.value.singleDiseases || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['病例数', '质控得分'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 42, right: 42, top: 28, bottom: 44 },
    xAxis: { type: 'category', data: list.map((x: any) => x.name), axisLabel: { color: '#93c5fd', fontSize: 10, rotate: 24, interval: 0 } },
    yAxis: [
      { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
      { type: 'value', min: 60, max: 100, axisLabel: { color: '#34d399', fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: '病例数', type: 'bar', barMaxWidth: 16, data: list.map((x: any) => x.count), itemStyle: { color: '#0ea5e9', borderRadius: [3, 3, 0, 0] } },
      { name: '质控得分', type: 'line', yAxisIndex: 1, smooth: true, data: list.map((x: any) => x.score), itemStyle: { color: '#34d399' } },
    ],
  };
});

const feeTrendOpt = computed(() => {
  const t = d.value.avgFeeTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['住院次均费用(元)', '增幅(%)'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 50, right: 42, top: 28, bottom: 24 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: [
      { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
      { type: 'value', axisLabel: { color: '#fbbf24', fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: '住院次均费用(元)', type: 'bar', barMaxWidth: 14, data: t.map((x: any) => x.avgFee), itemStyle: { color: '#6366f1' } },
      { name: '增幅(%)', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.yoyPct), itemStyle: { color: '#fbbf24' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.kpi-strip-7 { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 10px; }
.dk-kpi { padding: 10px 14px; border-radius: 10px; background: linear-gradient(180deg, rgba(16,49,98,0.82), rgba(9,29,64,0.9)); border: 1px solid rgba(56,189,248,0.26); display: flex; flex-direction: column; gap: 3px; }
.dk-kpi .l { font-size: 11.5px; color: #93c5fd; }
.dk-kpi .v { font-size: 20px; font-weight: 800; color: #fff; }
.cyan { color: #38bdf8 !important; } .green { color: #34d399 !important; } .amber { color: #fbbf24 !important; }
.grid-3 { flex: 1; display: grid; grid-template-columns: 330px 1fr 330px; gap: 12px; }
.col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dk-panel { background: rgba(8,28,62,0.8); border: 1px solid rgba(56,189,248,0.24); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
.dk-panel.flex-1 { flex: 1; }
.dp-h { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(56,189,248,0.16); }
.dp-h span { font-size: 13.5px; font-weight: 700; color: #e0f2fe; padding-left: 8px; border-left: 3px solid #38bdf8; }
.dp-h small { font-size: 11px; color: #7da2c8; }
.tier-bars { display: flex; flex-direction: column; gap: 12px; padding: 6px 0; }
.tb-row { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; color: #dbeafe; }
.tb-bg { height: 8px; border-radius: 4px; background: rgba(56,189,248,0.14); overflow: hidden; }
.tb-fill { height: 100%; border-radius: 4px; background: linear-gradient(90deg, #0ea5e9, #34d399); }
.qual-5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
.q5-card { text-align: center; padding: 10px 6px; border-radius: 8px; background: rgba(14,48,98,0.72); border: 1px solid rgba(52,211,153,0.3); }
.q5-val { font-size: 17px; font-weight: 800; color: #34d399; }
.q5-lbl { font-size: 11px; color: #bae6fd; margin-top: 3px; }
.rev-rows { display: flex; flex-direction: column; gap: 10px; padding-top: 6px; }
.rr-item { display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; border-radius: 8px; background: rgba(14,48,98,0.65); border: 1px solid rgba(56,189,248,0.18); font-size: 12.5px; }
.rr-val { color: #38bdf8; } .rr-pct { color: #34d399; font-weight: 700; }
@media (max-width: 1180px) { .grid-3 { grid-template-columns: 1fr; } .kpi-strip-7 { grid-template-columns: repeat(4, 1fr); } }
</style>
