<template>
  <div class="bs-root" ref="screenRef">
    <!-- Top Glowing Tech Command Header -->
    <header class="bs-header">
      <div class="bsh-left">
        <div class="bsh-campus-pills">
          <button
            v-for="c in campusOptions"
            :key="c.code"
            class="campus-pill"
            :class="{ active: campusCode === c.code }"
            @click="switchCampus(c.code)"
          >
            {{ c.label }}
          </button>
        </div>
        <span class="bsh-clock">{{ clockStr }}</span>
      </div>

      <div class="bsh-center">
        <div class="bsh-hosp">{{ appStore.branding.hospitalShortName || appStore.branding.hospitalName }}</div>
        <h1>DRG 智能运营与 AI 监管指挥大屏</h1>
      </div>

      <div class="bsh-right">
        <el-select v-model="year" size="small" style="width: 92px" @change="loadData">
          <el-option label="2026年" value="2026" />
          <el-option label="2025年" value="2025" />
        </el-select>
        <el-button size="small" type="primary" class="bs-btn" @click="aiDrawerVisible = true">
          <el-icon style="margin-right: 4px"><Cpu /></el-icon> AI 诊断 ({{ screenData.aiInsights?.length || 0 }})
        </el-button>
        <el-dropdown trigger="click" @command="(p: string) => router.push(p)">
          <el-button size="small" class="bs-btn ghost">切换大屏</el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="/bigscreen/drg-command">DRG 智能运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/perf-screen">绩效管理指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/inpatient-screen">住院运行指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/econ-screen">经济运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/er-ops-screen">急诊运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/er-biz-screen">急诊业务实时大屏</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button size="small" class="bs-btn ghost" @click="toggleFullscreen">
          {{ isFullscreen ? '退出全屏' : '全屏投屏' }}
        </el-button>
        <el-button size="small" class="bs-btn ghost" @click="router.push('/portal')">应用门户</el-button>
        <el-button size="small" class="bs-btn ghost" @click="router.push('/drg-ops/cockpit')">返回驾驶舱</el-button>
      </div>
    </header>

    <!-- KPI Index Strip -->
    <section class="bs-kpi-strip">
      <div class="bs-kpi">
        <span class="bk-lbl">全院 CMI</span>
        <strong class="bk-val cyan">{{ kpis.cmi }}</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">DRG 支付率</span>
        <strong class="bk-val" :class="kpis.payRate >= 100 ? 'green' : 'amber'">{{ kpis.payRate }}%</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">医保预计结余</span>
        <strong class="bk-val" :class="kpis.surplusWan >= 0 ? 'green' : 'rose'">{{ kpis.surplusWan }} 万</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">全成本核算盈亏</span>
        <strong class="bk-val" :class="kpis.costProfitWan >= 0 ? 'green' : 'rose'">{{ kpis.costProfitWan }} 万</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">覆盖 DRG 组数</span>
        <strong class="bk-val cyan">{{ kpis.distinctDrgs }} 组</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">入组率</span>
        <strong class="bk-val green">{{ kpis.groupRate }}%</strong>
      </div>
      <div class="bs-kpi">
        <span class="bk-lbl">住院总病例数</span>
        <strong class="bk-val">{{ kpis.totalCases }} 例</strong>
      </div>
    </section>

    <!-- 3-Column Sci-Fi BI Grid -->
    <main class="bs-grid">
      <!-- Left Column: 入组三环 + 权重分布 + 费用结构雷达 -->
      <div class="bs-col">
        <div class="bs-panel">
          <div class="bp-title"><span>入组与倍率结构分析</span><small>适用 / 入组 / 正常倍率</small></div>
          <div class="rings-row">
            <div class="ring-box">
              <div class="ring-circle cyan">{{ rings.applicableRate }}%</div>
              <div class="ring-lbl">DRG适用率</div>
              <div class="ring-sub">不适用 {{ rings.inapplicableCount }} 例</div>
            </div>
            <div class="ring-box">
              <div class="ring-circle green">{{ rings.groupedRate }}%</div>
              <div class="ring-lbl">成功入组率</div>
              <div class="ring-sub">未入组 {{ rings.ungroupedCount }} 例</div>
            </div>
            <div class="ring-box">
              <div class="ring-circle purple">{{ rings.normalRate }}%</div>
              <div class="ring-lbl">正常倍率占比</div>
              <div class="ring-sub">高 {{ rings.highOutlierCount }} / 低 {{ rings.lowOutlierCount }}</div>
            </div>
          </div>
        </div>

        <div class="bs-panel">
          <div class="bp-title"><span>RW 权重难度分布</span><small>高难度病例结构</small></div>
          <div class="chart-box"><EChartBox :option="rwTierOpt" height="190px" /></div>
        </div>

        <div class="bs-panel">
          <div class="bp-title"><span>费用结构（本院 vs 同级标杆）</span><small>五大类占比雷达</small></div>
          <div class="chart-box"><EChartBox :option="radarOpt" height="205px" /></div>
        </div>
      </div>

      <!-- Center Column: 12月支付率趋势 + 科室情况分析 + AI 异常播报条 -->
      <div class="bs-col center">
        <div class="bs-panel">
          <div class="bp-title"><span>12 个月基金支付率与费用趋势</span><small>预估基金支付 vs 实际总费用</small></div>
          <div class="chart-box"><EChartBox :option="trendOpt" height="225px" /></div>
        </div>

        <div class="bs-panel flex-1">
          <div class="bp-title">
            <span>临床科室 DRG 运营实时排行</span>
            <small>按 CMI 排序 · 共 {{ screenData.deptTable?.length || 0 }} 个科室</small>
          </div>
          <div class="dark-table-wrap">
            <table class="dark-table">
              <thead>
                <tr>
                  <th>科室名称</th>
                  <th>例数</th>
                  <th>CMI</th>
                  <th>支付率</th>
                  <th>预计结余(万)</th>
                  <th>预估基金(万)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in (screenData.deptTable || []).slice(0, 8)" :key="d.deptCode">
                  <td class="dt-name">{{ d.deptName }}</td>
                  <td>{{ d.caseCount }}</td>
                  <td class="cyan">{{ d.cmi }}</td>
                  <td :class="d.payRate >= 100 ? 'green' : 'amber'">{{ d.payRate }}%</td>
                  <td :class="d.surplusWan >= 0 ? 'green' : 'rose'">{{ d.surplusWan }}</td>
                  <td>{{ d.estPayWan }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Live AI Diagnostic Banner -->
        <div class="bs-panel ai-strip-panel">
          <div class="bp-title">
            <span>AI 智能体实时异常归因播报</span>
            <el-button link size="small" style="color: #38bdf8" @click="aiDrawerVisible = true">查看全部洞察 →</el-button>
          </div>
          <div class="ai-insight-cards">
            <div
              v-for="(ins, idx) in (screenData.aiInsights || []).slice(0, 2)"
              :key="idx"
              class="ai-ins-item"
              @click="router.push(ins.route)"
            >
              <span class="ai-ins-tag" :class="ins.level">{{ ins.tag }}</span>
              <span class="ai-ins-txt">{{ ins.text }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Right Column: 内/外/操作病组分布 + 多维度 TOP10 病组排行 -->
      <div class="bs-col">
        <div class="bs-panel">
          <div class="bp-title"><span>病组类型分布（外科/操作/内科）</span><small>收治能力结构</small></div>
          <div class="chart-box"><EChartBox :option="groupTypeOpt" height="190px" /></div>
        </div>

        <div class="bs-panel flex-1">
          <div class="bp-title">
            <span>重点 DRG 病组 TOP10 排行</span>
            <div class="top-tabs">
              <button
                v-for="t in topMetrics"
                :key="t.key"
                class="top-tab"
                :class="{ active: activeTopKey === t.key }"
                @click="activeTopKey = t.key"
              >
                {{ t.label }}
              </button>
            </div>
          </div>
          <div class="top-list">
            <div v-for="(item, i) in activeTopList" :key="item.drgCode" class="top-row">
              <span class="tr-rank" :class="{ top3: i < 3 }">{{ i + 1 }}</span>
              <div class="tr-info">
                <div class="tr-name">
                  <b>{{ item.drgCode }}</b> {{ item.drgName }}
                </div>
                <div class="tr-bar-bg">
                  <div class="tr-bar-fill" :style="{ width: `${calcBarPct(item)}%` }"></div>
                </div>
              </div>
              <span class="tr-val">{{ formatTopVal(item) }}</span>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- AI Diagnostics Drawer -->
    <el-drawer v-model="aiDrawerVisible" title="AI 智能监管与全成本异常归因诊断" size="460px">
      <div style="display: flex; flex-direction: column; gap: 12px">
        <el-alert
          type="info"
          :closable="false"
          title="数据源自独立 MySQL 8.4 实时跨表聚合（DRG支付 + 全成本核算 + C01-C06耗材 + 智能审核）"
          show-icon
        />
        <div
          v-for="(ins, idx) in screenData.aiInsights || []"
          :key="idx"
          style="padding: 14px; border-radius: 10px; border: 1px solid #dbeafe; background: #f8fbff"
        >
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px">
            <el-tag :type="ins.level as any" size="small" effect="dark">{{ ins.tag }}</el-tag>
            <el-button link type="primary" size="small" @click="router.push(ins.route)">前往专题核查 →</el-button>
          </div>
          <p style="margin: 0; font-size: 13px; color: #334155; line-height: 1.6">{{ ins.text }}</p>
        </div>
        <el-button type="primary" @click="openNurse">唤起「小护助手」进行深度对话问数</el-button>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../../api/client';
import { useAppStore } from '../../stores/app';
import EChartBox from '../../components/EChartBox.vue';

const router = useRouter();
const appStore = useAppStore();

const screenRef = ref<HTMLElement | null>(null);
const campusCode = ref('all');
const year = ref('2026');
const isFullscreen = ref(false);
const aiDrawerVisible = ref(false);
const clockStr = ref('');
const activeTopKey = ref<'byRw' | 'byTotalRw' | 'byAvgFee' | 'byTotalFee' | 'byCases'>('byRw');

const campusOptions = [
  { code: 'all', label: '全院' },
  { code: 'YANGPU', label: '杨浦院区' },
  { code: 'JIADING', label: '嘉定院区' },
];

const topMetrics = [
  { key: 'byRw' as const, label: '权重' },
  { key: 'byTotalRw' as const, label: '总权重' },
  { key: 'byAvgFee' as const, label: '均费' },
  { key: 'byCases' as const, label: '例数' },
];

const screenData = ref<any>({
  kpis: { cmi: 0, payRate: 100, surplusWan: 0, costProfitWan: 0, distinctDrgs: 0, groupRate: 0, totalCases: 0 },
  rings: { applicableRate: 100, inapplicableCount: 0, groupedRate: 100, ungroupedCount: 0, normalRate: 100, highOutlierCount: 0, lowOutlierCount: 0 },
  monthlyTrend: [],
  deptTable: [],
  rwTiers: [],
  feeRadar: [],
  groupTypeSplit: [],
  topDrgs: { byRw: [], byTotalRw: [], byAvgFee: [], byTotalFee: [], byCases: [] },
  aiInsights: [],
});

const kpis = computed(() => screenData.value.kpis || {});
const rings = computed(() => screenData.value.rings || {});
const activeTopList = computed(() => (screenData.value.topDrgs?.[activeTopKey.value] || []).slice(0, 8));

function calcBarPct(item: any): number {
  const list = activeTopList.value;
  if (!list.length) return 0;
  const val = getMetricVal(item);
  const max = Math.max(...list.map(getMetricVal), 1);
  return Math.max(12, Math.round((val / max) * 100));
}

function getMetricVal(item: any): number {
  if (activeTopKey.value === 'byRw') return Number(item.rw || 0);
  if (activeTopKey.value === 'byTotalRw') return Number(item.totalRw || 0);
  if (activeTopKey.value === 'byAvgFee') return Number(item.avgFee || 0);
  return Number(item.cases || 0);
}

function formatTopVal(item: any): string {
  if (activeTopKey.value === 'byRw') return `RW ${item.rw}`;
  if (activeTopKey.value === 'byTotalRw') return `${item.totalRw}`;
  if (activeTopKey.value === 'byAvgFee') return `¥${Number(item.avgFee).toLocaleString()}`;
  return `${item.cases} 例`;
}

async function loadData() {
  const resp = await api.get('/api/drg/p0/bigscreen/drg', {
    params: { campusCode: campusCode.value, year: year.value },
  });
  screenData.value = resp.data.data;
}

function switchCampus(code: string) {
  campusCode.value = code;
  loadData();
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    screenRef.value?.requestFullscreen?.().catch(() => {});
    isFullscreen.value = true;
  } else {
    document.exitFullscreen?.().catch(() => {});
    isFullscreen.value = false;
  }
}

function openNurse() {
  aiDrawerVisible.value = false;
  router.push('/drg-ops/cockpit');
  setTimeout(() => {
    appStore.nurseDrawerOpen = true;
  }, 200);
}

const trendOpt = computed(() => {
  const t = screenData.value.monthlyTrend || [];
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { data: ['预估基金(万)', '实际费用(万)', '支付率(%)'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 46, right: 44, top: 30, bottom: 24 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month), axisLabel: { color: '#93c5fd', fontSize: 11 }, axisLine: { lineStyle: { color: '#1e4b85' } } },
    yAxis: [
      { type: 'value', name: '万元', nameTextStyle: { color: '#7da2c8', fontSize: 10 }, axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
      { type: 'value', name: '%', nameTextStyle: { color: '#7da2c8', fontSize: 10 }, axisLabel: { color: '#38bdf8', fontSize: 10 }, splitLine: { show: false } },
    ],
    series: [
      { name: '预估基金(万)', type: 'bar', barMaxWidth: 12, data: t.map((x: any) => x.estFundWan), itemStyle: { color: '#0ea5e9', borderRadius: [3, 3, 0, 0] } },
      { name: '实际费用(万)', type: 'bar', barMaxWidth: 12, data: t.map((x: any) => x.actualFeeWan), itemStyle: { color: '#6366f1', borderRadius: [3, 3, 0, 0] } },
      { name: '支付率(%)', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.payRate), itemStyle: { color: '#2dd4bf' }, lineStyle: { width: 2 } },
    ],
  };
});

const rwTierOpt = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', formatter: '{b}: {c}例 ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#f43f5e', '#f59e0b', '#38bdf8', '#2dd4bf'],
  series: [{
    type: 'pie', radius: ['45%', '72%'], center: ['30%', '50%'],
    label: { show: false },
    data: screenData.value.rwTiers || [],
  }],
}));

const radarOpt = computed(() => {
  const r = screenData.value.feeRadar || [];
  if (r.length === 0) return {};
  return {
    backgroundColor: 'transparent',
    tooltip: {},
    legend: { data: ['本院占比%', '同级标杆%'], textStyle: { color: '#93c5fd', fontSize: 11 }, bottom: 0 },
    radar: {
      radius: '62%',
      center: ['50%', '46%'],
      indicator: r.map((x: any) => ({ name: x.name, max: 45 })),
      axisName: { color: '#bae6fd', fontSize: 11 },
      splitArea: { areaStyle: { color: ['rgba(14,165,233,0.05)', 'rgba(14,165,233,0.12)'] } },
      splitLine: { lineStyle: { color: 'rgba(56,189,248,0.22)' } },
    },
    series: [{
      type: 'radar',
      data: [
        { value: r.map((x: any) => x.hospital), name: '本院占比%', areaStyle: { color: 'rgba(56,189,248,0.28)' }, itemStyle: { color: '#38bdf8' } },
        { value: r.map((x: any) => x.benchmark), name: '同级标杆%', areaStyle: { color: 'rgba(167,139,250,0.2)' }, itemStyle: { color: '#a78bfa' } },
      ],
    }],
  };
});

const groupTypeOpt = computed(() => ({
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', formatter: '{b}: {c}例 ({d}%)' },
  legend: { orient: 'vertical', right: 8, top: 'center', textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#38bdf8', '#a78bfa', '#34d399'],
  series: [{
    type: 'pie', radius: ['44%', '72%'], center: ['32%', '50%'],
    label: { show: true, position: 'inside', formatter: '{d}%', fontSize: 11, color: '#fff' },
    data: screenData.value.groupTypeSplit || [],
  }],
}));

let timer: any = null;
function tick() {
  const d = new Date();
  clockStr.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

onMounted(async () => {
  tick();
  timer = setInterval(tick, 1000);
  await appStore.fetchBranding();
  await loadData();
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.bs-root {
  min-height: 100vh;
  background: radial-gradient(circle at 50% 0%, #0d3266 0%, #051633 55%, #020b1f 100%);
  color: #e2f1ff;
  display: flex;
  flex-direction: column;
  padding: 12px 16px 14px;
  box-sizing: border-box;
  gap: 10px;
}

.bs-header {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 8px 16px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(14, 52, 108, 0.72), rgba(11, 72, 138, 0.85), rgba(14, 52, 108, 0.72));
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 24px rgba(14, 165, 233, 0.16);
}

.bsh-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.bsh-campus-pills {
  display: flex;
  gap: 6px;
}

.campus-pill {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.3);
  background: rgba(15, 41, 82, 0.65);
  color: #bae6fd;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.campus-pill.active,
.campus-pill:hover {
  background: linear-gradient(135deg, #0284c7, #2563eb);
  border-color: #38bdf8;
  color: #fff;
  font-weight: 700;
}

.bsh-clock {
  font-size: 12px;
  color: #7dd3fc;
  font-family: Consolas, monospace;
}

.bsh-center {
  text-align: center;
}

.bsh-hosp {
  font-size: 11.5px;
  color: #7dd3fc;
  letter-spacing: 1px;
}

.bsh-center h1 {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 1.5px;
  background: linear-gradient(90deg, #fff, #7dd3fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.bsh-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.bs-btn.ghost {
  background: rgba(15, 41, 82, 0.72);
  border-color: rgba(125, 211, 252, 0.32);
  color: #e0f2fe;
}
.bs-btn.ghost:hover {
  background: rgba(56, 189, 248, 0.22);
  color: #fff;
}

.bs-kpi-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
}

.bs-kpi {
  padding: 10px 14px;
  border-radius: 10px;
  background: linear-gradient(180deg, rgba(16, 49, 98, 0.8), rgba(9, 29, 64, 0.88));
  border: 1px solid rgba(56, 189, 248, 0.26);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.bk-lbl {
  font-size: 11.5px;
  color: #93c5fd;
}

.bk-val {
  font-size: 20px;
  font-weight: 800;
  color: #ffffff;
}
.bk-val.cyan, .cyan { color: #38bdf8; }
.bk-val.green, .green { color: #34d399; }
.bk-val.amber, .amber { color: #fbbf24; }
.bk-val.rose, .rose { color: #fb7185; }

.bs-grid {
  flex: 1;
  display: grid;
  grid-template-columns: 340px 1fr 340px;
  gap: 12px;
  min-height: 0;
}

.bs-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.bs-panel {
  background: rgba(8, 28, 62, 0.78);
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
}
.bs-panel.flex-1 {
  flex: 1;
}

.bp-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.16);
}

.bp-title span {
  font-size: 13.5px;
  font-weight: 700;
  color: #e0f2fe;
  padding-left: 8px;
  border-left: 3px solid #38bdf8;
}

.bp-title small {
  font-size: 11px;
  color: #7da2c8;
}

.rings-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  text-align: center;
  padding: 6px 0;
}

.ring-circle {
  width: 72px;
  height: 72px;
  margin: 0 auto 6px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 800;
  background: rgba(5, 22, 52, 0.8);
}
.ring-circle.cyan { border: 4px solid #38bdf8; color: #38bdf8; box-shadow: 0 0 12px rgba(56, 189, 248, 0.35); }
.ring-circle.green { border: 4px solid #34d399; color: #34d399; box-shadow: 0 0 12px rgba(52, 211, 153, 0.35); }
.ring-circle.purple { border: 4px solid #a78bfa; color: #a78bfa; box-shadow: 0 0 12px rgba(167, 139, 250, 0.35); }

.ring-lbl {
  font-size: 12px;
  color: #e0f2fe;
  font-weight: 600;
}
.ring-sub {
  font-size: 11px;
  color: #7da2c8;
}

.chart-box :deep(.echart-card) {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
}

.dark-table-wrap {
  overflow-x: auto;
}

.dark-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.dark-table th {
  text-align: left;
  padding: 7px 8px;
  color: #7dd3fc;
  background: rgba(14, 165, 233, 0.14);
  font-weight: 600;
}

.dark-table td {
  padding: 7px 8px;
  border-bottom: 1px solid rgba(56, 189, 248, 0.12);
  color: #dbeafe;
}

.dt-name {
  font-weight: 600;
  color: #ffffff;
}

.ai-insight-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.ai-ins-item {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(14, 48, 98, 0.72);
  border: 1px solid rgba(56, 189, 248, 0.25);
  cursor: pointer;
  font-size: 12px;
  line-height: 1.5;
  color: #dbeafe;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ai-ins-item:hover {
  border-color: #38bdf8;
}

.ai-ins-tag {
  align-self: flex-start;
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 4px;
  font-weight: 700;
}
.ai-ins-tag.danger { background: rgba(244, 63, 94, 0.25); color: #fda4af; }
.ai-ins-tag.warning { background: rgba(245, 158, 11, 0.25); color: #fcd34d; }
.ai-ins-tag.primary { background: rgba(56, 189, 248, 0.25); color: #7dd3fc; }
.ai-ins-tag.success { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; }

.top-tabs {
  display: flex;
  gap: 4px;
}

.top-tab {
  border: 1px solid rgba(125, 211, 252, 0.25);
  background: transparent;
  color: #93c5fd;
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 4px;
  cursor: pointer;
}
.top-tab.active {
  background: #0284c7;
  border-color: #38bdf8;
  color: #fff;
}

.top-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.top-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tr-rank {
  width: 20px;
  height: 20px;
  border-radius: 5px;
  background: rgba(56, 189, 248, 0.16);
  color: #93c5fd;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.tr-rank.top3 {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fff;
}

.tr-info {
  flex: 1;
  min-width: 0;
}

.tr-name {
  font-size: 11.5px;
  color: #e0f2fe;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 3px;
}

.tr-bar-bg {
  height: 5px;
  border-radius: 3px;
  background: rgba(56, 189, 248, 0.14);
  overflow: hidden;
}

.tr-bar-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, #0ea5e9, #2dd4bf);
}

.tr-val {
  font-size: 12px;
  font-weight: 700;
  color: #38bdf8;
  white-space: nowrap;
}

@media (max-width: 1200px) {
  .bs-grid {
    grid-template-columns: 1fr;
  }
  .bs-kpi-strip {
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
