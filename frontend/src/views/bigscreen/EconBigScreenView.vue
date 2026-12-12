<template>
  <BigScreenShell title="全院经济运营指挥大屏" v-model:campusCode="campusCode" backPath="/econ-ops/overview">
    <template #left-extra>
      <div class="period-pills">
        <button v-for="p in periods" :key="p.key" class="pp-btn" :class="{ active: period === p.key }" @click="period = p.key">{{ p.label }}</button>
      </div>
    </template>

    <!-- Row 1: Revenue Cards + 3-Campus CMI -->
    <div class="top-row">
      <div class="rev-grid">
        <div class="rev-card main">
          <div class="rc-l">全院医疗总收入</div>
          <div class="rc-v">¥{{ Number(rev.totalWan || 0).toLocaleString() }} 万</div>
          <div class="rc-s">预算完成率 <b>{{ rev.totalBudgetPct ?? 100 }}%</b> · 总人次 {{ Number(vis.total || 0).toLocaleString() }}</div>
        </div>
        <div class="rev-card">
          <div class="rc-l">门诊收入</div>
          <div class="rc-v cyan">¥{{ Number(rev.opWan || 0).toLocaleString() }} 万</div>
          <div class="rc-s">预算比 {{ rev.opBudgetPct ?? 100 }}% · {{ Number(vis.op || 0).toLocaleString() }} 人次</div>
        </div>
        <div class="rev-card">
          <div class="rc-l">急诊收入</div>
          <div class="rc-v amber">¥{{ Number(rev.erWan || 0).toLocaleString() }} 万</div>
          <div class="rc-s">预算比 {{ rev.erBudgetPct ?? 100 }}% · {{ Number(vis.er || 0).toLocaleString() }} 人次</div>
        </div>
        <div class="rev-card">
          <div class="rc-l">住院收入</div>
          <div class="rc-v green">¥{{ Number(rev.ipWan || 0).toLocaleString() }} 万</div>
          <div class="rc-s">预算比 {{ rev.ipBudgetPct ?? 100 }}% · {{ Number(vis.ip || 0).toLocaleString() }} 出院</div>
        </div>
      </div>

      <div class="cmi-strip">
        <div v-for="c in d.campusCmi || []" :key="c.name" class="cmi-card">
          <span>{{ c.name }}</span>
          <strong>{{ c.value }}</strong>
        </div>
      </div>
    </div>

    <!-- Row 2: 12-Item Per-Visit Cost Breakdown + Monthly Revenue Chart + Dept Budget Ranking -->
    <div class="main-grid">
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>门 / 急 / 住 次均费用 12 项拆解</span><small>药 / 耗 / 检 / 劳务均次(元)</small></div>
          <div class="pv-groups">
            <div class="pv-group">
              <div class="pvg-head"><span>门诊次均</span><strong class="cyan">¥{{ pv.op?.total ?? 0 }}</strong></div>
              <div class="pvg-4">
                <div><small>药费</small><b>¥{{ pv.op?.drug ?? 0 }}</b></div>
                <div><small>耗材</small><b>¥{{ pv.op?.cons ?? 0 }}</b></div>
                <div><small>检检</small><b>¥{{ pv.op?.exam ?? 0 }}</b></div>
                <div><small>劳务</small><b>¥{{ pv.op?.labor ?? 0 }}</b></div>
              </div>
            </div>
            <div class="pv-group">
              <div class="pvg-head"><span>急诊次均</span><strong class="amber">¥{{ pv.er?.total ?? 0 }}</strong></div>
              <div class="pvg-4">
                <div><small>药费</small><b>¥{{ pv.er?.drug ?? 0 }}</b></div>
                <div><small>耗材</small><b>¥{{ pv.er?.cons ?? 0 }}</b></div>
                <div><small>检检</small><b>¥{{ pv.er?.exam ?? 0 }}</b></div>
                <div><small>劳务</small><b>¥{{ pv.er?.labor ?? 0 }}</b></div>
              </div>
            </div>
            <div class="pv-group">
              <div class="pvg-head"><span>住院次均</span><strong class="green">¥{{ pv.ip?.total ?? 0 }}</strong></div>
              <div class="pvg-4">
                <div><small>药费</small><b>¥{{ pv.ip?.drug ?? 0 }}</b></div>
                <div><small>耗材</small><b>¥{{ pv.ip?.cons ?? 0 }}</b></div>
                <div><small>检检</small><b>¥{{ pv.ip?.exam ?? 0 }}</b></div>
                <div><small>劳务</small><b>¥{{ pv.ip?.labor ?? 0 }}</b></div>
              </div>
            </div>
          </div>
        </div>

        <div class="dk-panel flex-1">
          <div class="dp-h"><span>12 个月全院医疗收入完成情况</span><small>实际收入 vs 月度预算(万元)</small></div>
          <EChartBox :option="monthlyOpt" height="220px" />
        </div>
      </div>

      <div class="col">
        <div class="dk-panel flex-1">
          <div class="dp-h">
            <span>临床科室预算执行排名</span>
            <div class="rank-tabs">
              <button v-for="t in rankTabs" :key="t.key" class="rt-btn" :class="{ active: rankTab === t.key }" @click="rankTab = t.key">{{ t.label }}</button>
            </div>
          </div>
          <div class="rank-list">
            <div v-for="(r, i) in sortedRanks" :key="r.deptName" class="rl-row">
              <span class="rl-idx" :class="{ top3: i < 3 }">{{ i + 1 }}</span>
              <span class="rl-name">{{ r.deptName }}</span>
              <div class="rl-bar-bg">
                <div class="rl-bar-fill" :style="{ width: `${Math.min(100, r.pct)}%` }"></div>
              </div>
              <span class="rl-val">¥{{ r.revWan }}万</span>
              <span class="rl-pct" :class="r.pct >= 95 ? 'green' : 'amber'">{{ r.pct }}%</span>
            </div>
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
const period = ref('year');
const rankTab = ref<'ip' | 'op' | 'er'>('ip');

const periods = [
  { key: 'year', label: '本年' },
  { key: 'month', label: '本月' },
  { key: 'week', label: '本周' },
  { key: 'today', label: '今日' },
];
const rankTabs = [
  { key: 'ip' as const, label: '住院' },
  { key: 'op' as const, label: '门诊' },
  { key: 'er' as const, label: '急诊' },
];

const d = ref<any>({ revenue: {}, visits: {}, campusCmi: [], perVisit: {}, monthlyRev: [], deptRanking: [] });
const rev = computed(() => d.value.revenue || {});
const vis = computed(() => d.value.visits || {});
const pv = computed(() => d.value.perVisit || {});

const sortedRanks = computed(() => {
  return (d.value.deptRanking || [])
    .map((r: any) => ({
      deptName: r.deptName,
      pct: rankTab.value === 'ip' ? r.ipPct : rankTab.value === 'op' ? r.opPct : r.erPct,
      revWan: rankTab.value === 'ip' ? r.ipRevWan : rankTab.value === 'op' ? r.opRevWan : r.erRevWan,
    }))
    .sort((a: any, b: any) => b.pct - a.pct);
});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/bigscreen/econ', { params: { campusCode: campusCode.value, period: period.value } });
  d.value = resp.data.data;
}
watch([campusCode, period], loadData);

const monthlyOpt = computed(() => {
  const m = d.value.monthlyRev || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['实际收入(万)', '月度预算(万)'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 54, right: 20, top: 28, bottom: 24 },
    xAxis: { type: 'category', data: m.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    series: [
      { name: '实际收入(万)', type: 'bar', barMaxWidth: 18, data: m.map((x: any) => x.actualWan), itemStyle: { color: '#38bdf8', borderRadius: [3, 3, 0, 0] } },
      { name: '月度预算(万)', type: 'line', smooth: true, areaStyle: { color: 'rgba(167,139,250,0.18)' }, data: m.map((x: any) => x.budgetWan), itemStyle: { color: '#a78bfa' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.period-pills { display: flex; gap: 4px; }
.pp-btn { padding: 3px 9px; border-radius: 6px; border: 1px solid rgba(125,211,252,0.28); background: rgba(15,41,82,0.6); color: #93c5fd; font-size: 11.5px; cursor: pointer; }
.pp-btn.active { background: #2563eb; border-color: #60a5fa; color: #fff; font-weight: 700; }
.top-row { display: grid; grid-template-columns: 1fr 330px; gap: 12px; }
.rev-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.rev-card { padding: 12px 14px; border-radius: 10px; background: linear-gradient(180deg, rgba(16,49,98,0.82), rgba(9,29,64,0.9)); border: 1px solid rgba(56,189,248,0.26); }
.rev-card.main { background: linear-gradient(135deg, #0369a1, #1d4ed8); border-color: #38bdf8; }
.rc-l { font-size: 12px; color: #bae6fd; }
.rc-v { font-size: 22px; font-weight: 800; color: #fff; margin: 5px 0; }
.rc-s { font-size: 11px; color: #cbd5e1; }
.cyan { color: #38bdf8 !important; } .green { color: #34d399 !important; } .amber { color: #fbbf24 !important; }
.cmi-strip { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.cmi-card { padding: 12px 8px; border-radius: 10px; background: rgba(14,48,98,0.78); border: 1px solid rgba(167,139,250,0.35); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.cmi-card span { font-size: 11px; color: #c4b5fd; }
.cmi-card strong { font-size: 24px; font-weight: 800; color: #fff; }
.main-grid { flex: 1; display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; }
.col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dk-panel { background: rgba(8,28,62,0.8); border: 1px solid rgba(56,189,248,0.24); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
.dk-panel.flex-1 { flex: 1; }
.dp-h { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(56,189,248,0.16); }
.dp-h span { font-size: 13.5px; font-weight: 700; color: #e0f2fe; padding-left: 8px; border-left: 3px solid #38bdf8; }
.dp-h small { font-size: 11px; color: #7da2c8; }
.pv-groups { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.pv-group { padding: 10px; border-radius: 8px; background: rgba(14,48,98,0.68); border: 1px solid rgba(56,189,248,0.2); }
.pvg-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 12.5px; color: #e0f2fe; }
.pvg-4 { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.pvg-4 div { background: rgba(5,22,52,0.65); padding: 5px 8px; border-radius: 6px; display: flex; justify-content: space-between; font-size: 11.5px; }
.pvg-4 small { color: #93c5fd; } .pvg-4 b { color: #fff; }
.rank-tabs { display: flex; gap: 4px; }
.rt-btn { border: 1px solid rgba(125,211,252,0.28); background: transparent; color: #93c5fd; font-size: 11px; padding: 2px 9px; border-radius: 4px; cursor: pointer; }
.rt-btn.active { background: #0284c7; border-color: #38bdf8; color: #fff; }
.rank-list { display: flex; flex-direction: column; gap: 11px; padding-top: 4px; }
.rl-row { display: grid; grid-template-columns: 24px 120px 1fr 82px 54px; align-items: center; gap: 8px; font-size: 12px; }
.rl-idx { width: 20px; height: 20px; border-radius: 5px; background: rgba(56,189,248,0.18); color: #93c5fd; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 11px; }
.rl-idx.top3 { background: linear-gradient(135deg, #f59e0b, #ea580c); color: #fff; }
.rl-name { color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rl-bar-bg { height: 7px; border-radius: 4px; background: rgba(56,189,248,0.14); overflow: hidden; }
.rl-bar-fill { height: 100%; border-radius: 4px; background: linear-gradient(90deg, #0ea5e9, #34d399); }
.rl-val { text-align: right; color: #bae6fd; }
.rl-pct { text-align: right; font-weight: 700; }
@media (max-width: 1180px) { .top-row, .main-grid, .pv-groups { grid-template-columns: 1fr; } .rev-grid { grid-template-columns: 1fr 1fr; } }
</style>
