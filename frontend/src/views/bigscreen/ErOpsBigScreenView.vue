<template>
  <BigScreenShell title="急诊运营预算与费用指挥大屏" v-model:campusCode="campusCode" backPath="/econ-ops/overview">
    <div class="kpi-4">
      <div class="dk-kpi hero"><span class="l">急诊全年累计收入</span><strong class="v">¥{{ Number(s.yearRevWan || 0).toLocaleString() }} 万</strong><span class="s">年度预算 ¥{{ Number(s.yearBudgetWan || 0).toLocaleString() }} 万 · 完成 {{ s.revBudgetPct ?? 100 }}%</span></div>
      <div class="dk-kpi"><span class="l">急诊当月收入</span><strong class="v cyan">¥{{ Number(s.monthRevWan || 0).toLocaleString() }} 万</strong><span class="s">预算执行平稳可控</span></div>
      <div class="dk-kpi"><span class="l">急诊全年累计人次</span><strong class="v green">{{ Number(s.yearVisits || 0).toLocaleString() }}</strong><span class="s">预算 {{ Number(s.yearBudgetVisits || 0).toLocaleString() }} · 完成 {{ s.visitBudgetPct ?? 100 }}%</span></div>
      <div class="dk-kpi"><span class="l">急诊当月人次</span><strong class="v amber">{{ Number(s.monthVisits || 0).toLocaleString() }}</strong><span class="s">联动急诊业务实时大屏</span></div>
    </div>

    <div class="grid-2">
      <div class="dk-panel">
        <div class="dp-h"><span>12 个月急诊人次完成情况（实绩 vs 预算）</span><small>月度趋势监控</small></div>
        <EChartBox :option="visitOpt" height="240px" />
      </div>
      <div class="dk-panel">
        <div class="dp-h"><span>12 个月急诊收入预算执行趋势</span><small>实绩收入与完成率%</small></div>
        <EChartBox :option="revOpt" height="240px" />
      </div>
    </div>

    <div class="grid-2 flex-1">
      <div class="dk-panel">
        <div class="dp-h"><span>急诊核心费用同环比分析表</span><small>本期 vs 环期 vs 去年同期</small></div>
        <table class="dk-table">
          <thead>
            <tr><th>监测指标项</th><th>本期值</th><th>上月环期</th><th>环比%</th><th>去年同期</th><th>同比%</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in d.feeCompare || []" :key="r.item">
              <td style="font-weight: 600; color: #fff">{{ r.item }}</td>
              <td class="cyan">{{ r.cur }}</td>
              <td>{{ r.prevM }}</td>
              <td :class="r.momPct <= 0 ? 'green' : 'amber'">{{ r.momPct > 0 ? '+' : '' }}{{ r.momPct }}%</td>
              <td>{{ r.prevY }}</td>
              <td :class="r.yoyPct <= 0 ? 'green' : 'amber'">{{ r.yoyPct > 0 ? '+' : '' }}{{ r.yoyPct }}%</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="dk-panel">
        <div class="dp-h"><span>急诊次均费用月度波动监控</span><small>元 / 人次</small></div>
        <EChartBox :option="avgFeeOpt" height="210px" />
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
const d = ref<any>({ summary: {}, feeCompare: [], monthlyEr: [] });
const s = computed(() => d.value.summary || {});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/bigscreen/er-ops', { params: { campusCode: campusCode.value } });
  d.value = resp.data.data;
}
watch(campusCode, loadData);

const visitOpt = computed(() => {
  const m = d.value.monthlyEr || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['急诊实绩人次', '月度预算人次'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 50, right: 20, top: 30, bottom: 24 },
    xAxis: { type: 'category', data: m.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    series: [
      { name: '急诊实绩人次', type: 'bar', barMaxWidth: 16, data: m.map((x: any) => x.visits), itemStyle: { color: '#38bdf8', borderRadius: [3, 3, 0, 0] } },
      { name: '月度预算人次', type: 'line', smooth: true, areaStyle: { color: 'rgba(52,211,153,0.16)' }, data: m.map((x: any) => x.budgetVisits), itemStyle: { color: '#34d399' } },
    ],
  };
});

const revOpt = computed(() => {
  const m = d.value.monthlyEr || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['急诊收入(万)', '预算(万)', '完成率%'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 48, right: 44, top: 30, bottom: 24 },
    xAxis: { type: 'category', data: m.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: [
      { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
      { type: 'value', axisLabel: { color: '#fbbf24', fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: '急诊收入(万)', type: 'bar', barMaxWidth: 14, data: m.map((x: any) => x.revWan), itemStyle: { color: '#6366f1' } },
      { name: '预算(万)', type: 'bar', barMaxWidth: 14, data: m.map((x: any) => x.budgetRevWan), itemStyle: { color: 'rgba(148,163,184,0.45)' } },
      { name: '完成率%', type: 'line', yAxisIndex: 1, smooth: true, data: m.map((x: any) => x.completionPct), itemStyle: { color: '#fbbf24' } },
    ],
  };
});

const avgFeeOpt = computed(() => {
  const m = d.value.monthlyEr || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 48, right: 20, top: 18, bottom: 24 },
    xAxis: { type: 'category', data: m.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    series: [{ name: '急诊次均费用', type: 'line', smooth: true, areaStyle: { color: 'rgba(56,189,248,0.2)' }, data: m.map((x: any) => x.avgFee), itemStyle: { color: '#38bdf8' } }],
  };
});

onMounted(loadData);
</script>

<style scoped>
.kpi-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.dk-kpi { padding: 12px 16px; border-radius: 10px; background: linear-gradient(180deg, rgba(16,49,98,0.82), rgba(9,29,64,0.9)); border: 1px solid rgba(56,189,248,0.26); display: flex; flex-direction: column; gap: 4px; }
.dk-kpi.hero { background: linear-gradient(135deg, #0369a1, #1d4ed8); border-color: #38bdf8; }
.dk-kpi .l { font-size: 12px; color: #bae6fd; } .dk-kpi .v { font-size: 23px; font-weight: 800; color: #fff; } .dk-kpi .s { font-size: 11.5px; color: #cbd5e1; }
.cyan { color: #38bdf8 !important; } .green { color: #34d399 !important; } .amber { color: #fbbf24 !important; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.grid-2.flex-1 { flex: 1; }
.dk-panel { background: rgba(8,28,62,0.8); border: 1px solid rgba(56,189,248,0.24); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
.dp-h { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(56,189,248,0.16); }
.dp-h span { font-size: 13.5px; font-weight: 700; color: #e0f2fe; padding-left: 8px; border-left: 3px solid #38bdf8; }
.dp-h small { font-size: 11px; color: #7da2c8; }
.dk-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dk-table th { text-align: left; padding: 8px; color: #7dd3fc; background: rgba(14,165,233,0.14); }
.dk-table td { padding: 9px 8px; border-bottom: 1px solid rgba(56,189,248,0.12); color: #dbeafe; }
@media (max-width: 1100px) { .kpi-4, .grid-2 { grid-template-columns: 1fr; } }
</style>
