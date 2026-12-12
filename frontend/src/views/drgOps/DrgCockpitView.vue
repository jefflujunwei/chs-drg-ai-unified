<template>
  <div class="bi-cockpit">
    <!-- Sticky Campus & Insurance Context Bar (Shanghai Dual-Caliber) -->
    <div class="ctx-context-bar">
      <div class="ctx-left">
        <span class="ctx-hosp">{{ appStore.branding.hospitalShortName || appStore.branding.hospitalName }}</span>
        <el-radio-group v-model="campusCode" size="small" @change="loadData">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-radio-group v-model="insutype" size="small" @change="loadData">
          <el-radio-button value="all">全险种</el-radio-button>
          <el-radio-button value="310">职工医保</el-radio-button>
          <el-radio-button value="390">居民医保</el-radio-button>
        </el-radio-group>
      </div>
      <div class="ctx-right">
        <el-switch v-model="excludeNeg" active-text="扣除国谈新优药" size="small" />
        <el-button size="small" type="primary" plain @click="$router.push('/bigscreen/drg-command')">进入全屏指挥大屏</el-button>
      </div>
    </div>

    <!-- Top Glowing Tech Banner (Matches image6 aesthetic) -->
    <div class="bi-banner">
      <div class="bi-controls">
        <el-select v-model="year" size="small" style="width: 110px" @change="loadData">
          <el-option label="2026年度" value="2026" />
          <el-option label="2025年度" value="2025" />
        </el-select>
        <el-select v-model="caseType" size="small" style="width: 135px" @change="loadData">
          <el-option label="全部病例类型" value="all" />
          <el-option label="正常倍率病例" value="normal" />
          <el-option label="费用极高病例" value="high_outlier" />
          <el-option label="费用极低病例" value="low_outlier" />
        </el-select>
      </div>
      <div class="bi-main-title">DRG 智能运营驾驶舱</div>
      <div class="bi-controls">
        <el-input v-model="rwBins" size="small" style="width: 175px" placeholder="自定义RW区间如 0,1,2,3,5">
          <template #prepend>RW区间</template>
        </el-input>
        <el-button size="small" type="primary" @click="loadData">刷新</el-button>
        <el-button size="small" type="success" plain @click="$router.push('/contest/portrait')">AI病组画像</el-button>
      </div>
    </div>

    <!-- Upgraded Executive Hero Strip: Pay-Rate Gauge + 3 Gradient Financial Cards + 3 Grouping Rings -->
    <div class="exec-hero-grid">
      <div class="exec-gauge-card">
        <EChartBox title="全院 DRG 支付率仪表盘" :option="payRateGaugeOpt" height="175px" />
      </div>
      <div class="exec-fin-cards">
        <div class="fin-card blue">
          <div class="fc-lbl">{{ excludeNeg ? '预计结余（扣国谈新优药）' : '全院预计结余' }}</div>
          <div class="fc-val">¥{{ Math.round((excludeNeg ? (ov.surplusExNeg || 0) : (ov.totalSurplus || 0)) / 10000).toLocaleString() }} 万</div>
          <div class="fc-meta">
            <span>每权重盈亏 ¥{{ ov.profitPerRw ?? 0 }}</span>
            <span>每病例盈亏 ¥{{ ov.profitPerCase ?? 0 }}</span>
          </div>
        </div>
        <div class="fin-card cyan">
          <div class="fc-lbl">预估基金支付（DRG标准）</div>
          <div class="fc-val">¥{{ Math.round((ov.estFundPay || 0) / 10000).toLocaleString() }} 万</div>
          <div class="fc-meta">
            <span>实际费率 ¥{{ Number(ov.actualRate || 0).toLocaleString() }}</span>
            <span>费率偏离度 {{ ov.rateDeviation ?? 1 }}</span>
          </div>
        </div>
        <div class="fin-card indigo">
          <div class="fc-lbl">实际基金支付与总费用</div>
          <div class="fc-val">¥{{ Math.round((ov.actualFundPay || 0) / 10000).toLocaleString() }} 万</div>
          <div class="fc-meta">
            <span>总费用 ¥{{ Math.round((ov.totalFee || 0) / 10000).toLocaleString() }} 万</span>
            <span>扣国谈支付率 {{ ov.payRateExNeg ?? 100 }}%</span>
          </div>
        </div>
      </div>
      <div class="exec-rings-card">
        <div class="erc-title">入组与倍率结构三环</div>
        <div class="erc-row">
          <div class="erc-item">
            <div class="erc-ring c1">{{ ov.applicableRate ?? 100 }}%</div>
            <span>适用率</span>
            <small>不适用 {{ ov.inapplicableCount ?? 0 }}例</small>
          </div>
          <div class="erc-item">
            <div class="erc-ring c2">{{ ov.groupRate ?? 100 }}%</div>
            <span>入组率</span>
            <small>已入组 {{ ov.groupedCases ?? 0 }}例</small>
          </div>
          <div class="erc-item">
            <div class="erc-ring c3">{{ ov.normalRate ?? 90 }}%</div>
            <span>正常倍率</span>
            <small>高{{ ov.highOutlierCount ?? 0 }}/低{{ ov.lowOutlierCount ?? 0 }}</small>
          </div>
        </div>
      </div>
    </div>

    <!-- 6 LED KPI Pedestals -->
    <div class="bi-kpi-row">
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">全院病例数</div>
        <div class="bi-kpi-num">{{ ov.totalCases ?? 0 }}</div>
        <div class="bi-kpi-sub">入组率 {{ ov.groupRate ?? 0 }}%</div>
      </div>
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">全院总结余 (元)</div>
        <div class="bi-kpi-num" :class="(ov.totalSurplus || 0) >= 0 ? 'green' : 'amber'">¥{{ Number(ov.totalSurplus || 0).toLocaleString() }}</div>
        <div class="bi-kpi-sub">费用消耗指数 {{ ov.costIndex ?? 1 }}</div>
      </div>
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">全院 CMI (救治难度)</div>
        <div class="bi-kpi-num">{{ ov.cmi ?? 0 }}</div>
        <div class="bi-kpi-sub">总权重 {{ ov.totalRw ?? 0 }}</div>
      </div>
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">DRG 病组数</div>
        <div class="bi-kpi-num">{{ ov.distinctDrgs ?? 0 }}</div>
        <div class="bi-kpi-sub">覆盖学科广度</div>
      </div>
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">次均住院费用</div>
        <div class="bi-kpi-num amber">¥{{ Number(ov.avgFee || 0).toLocaleString() }}</div>
        <div class="bi-kpi-sub">平均住院日 {{ ov.avgDays ?? 0 }} 天</div>
      </div>
      <div class="bi-kpi-pedestal">
        <div class="bi-kpi-label">时间消耗 / 中低风险死亡率</div>
        <div class="bi-kpi-num green">{{ ov.timeIndex ?? 1 }} / {{ ov.lowRiskDeathRate ?? 0 }}%</div>
        <div class="bi-kpi-sub">质量效率核心指标</div>
      </div>
    </div>

    <!-- Main BI Grid (All charts wrapped in EChartBox for Zoom + PNG Download) -->
    <div class="bi-grid-2">
      <div class="bi-card">
        <EChartBox title="全院超支结余与高低倍率趋势（点击可下钻）" :option="surplusTrendOpt" height="270px" @chart-click="drillToCases" />
      </div>
      <div class="bi-card">
        <EChartBox title="全院科室超支结余分布（点击科室下钻）" :option="deptSurplusOpt" height="270px" @chart-click="drillDept" />
      </div>
      <div class="bi-card">
        <EChartBox title="全院费用构成分析（药/耗/检/医服金额占比）" :option="expenseOpt" height="260px" />
      </div>
      <div class="bi-card">
        <EChartBox title="病例类型分布（正常/高倍率/低倍率/未入组·点击下钻）" :option="caseTypeDistOpt" height="260px" @chart-click="drillCaseType" />
      </div>
      <div class="bi-card">
        <EChartBox title="药占比 / 耗占比 / 检查检验 / 医疗服务占比月度趋势" :option="feeRatioTrendOpt" height="260px" />
      </div>
      <div class="bi-card">
        <EChartBox title="全院资源使用效率分析（次均费用/住院日·与去年同期对比）" :option="efficiencyYoYOpt" height="260px" />
      </div>
      <div class="bi-card">
        <EChartBox title="全院 CMI 救治难度趋势（同比）" :option="cmiTrendOpt" height="255px" />
      </div>
      <div class="bi-card">
        <EChartBox title="自定义 RW 区间病组分布（点击区间下钻对应病组）" :option="rwDistOpt" height="255px" @chart-click="drillRw" />
      </div>
    </div>

    <!-- Drilldown Drawer -->
    <el-drawer v-model="drillVisible" :title="drillTitle" size="58%">
      <el-table :data="drillRows" border size="small">
        <el-table-column prop="medcasno" label="病案号" width="125" />
        <el-table-column prop="psn_name" label="姓名" width="90" />
        <el-table-column prop="dscg_dept_name" label="出院科室" width="130" />
        <el-table-column prop="drg_code" label="DRG组" width="85" />
        <el-table-column prop="rw" label="RW" width="70" />
        <el-table-column prop="total_fee" label="总费用(元)" width="105" />
        <el-table-column prop="surplus_amt" label="结余(元)" width="105">
          <template #default="{ row }">
            <span :style="{ color: Number(row.surplus_amt) >= 0 ? '#16a34a' : '#f5222d', fontWeight: 600 }">{{ row.surplus_amt }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="main_diag_name" label="主要诊断" show-overflow-tooltip />
      </el-table>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { api } from '../../api/client';
import { useAppStore } from '../../stores/app';
import EChartBox from '../../components/EChartBox.vue';

const appStore = useAppStore();
const year = ref('2026');
const campusCode = ref('all');
const insutype = ref('all');
const excludeNeg = ref(false);
const caseType = ref('all');
const rwBins = ref('0,1,2,3,5');
const data = ref<any>({ overview: {}, monthlyTrend: [], deptSurplusDist: [], caseTypeDist: [], expenseComposition: [], rwDistribution: [] });

const drillVisible = ref(false);
const drillTitle = ref('');
const drillRows = ref<any[]>([]);

const ov = computed(() => data.value.overview || {});

const payRateGaugeOpt = computed(() => {
  const val = Number(excludeNeg.value ? ov.value.payRateExNeg ?? 100 : ov.value.payRate ?? 100);
  return {
    series: [
      {
        type: 'gauge',
        min: 70,
        max: 130,
        startAngle: 205,
        endAngle: -25,
        radius: '92%',
        center: ['50%', '62%'],
        progress: { show: true, width: 10, itemStyle: { color: val >= 100 ? '#10b981' : '#3b82f6' } },
        axisLine: { lineStyle: { width: 10, color: [[1, '#e2e8f0']] } },
        pointer: { width: 4, length: '55%' },
        axisTick: { show: false },
        splitLine: { length: 6, lineStyle: { width: 1, color: '#94a3b8' } },
        axisLabel: { distance: 12, fontSize: 10, color: '#64748b' },
        title: { offsetCenter: [0, '38%'], fontSize: 11, color: '#475569' },
        detail: { valueAnimation: true, offsetCenter: [0, '16%'], fontSize: 18, fontWeight: 800, color: '#0f3b78', formatter: '{value}%' },
        data: [{ value: val, name: excludeNeg.value ? '支付率(扣国谈)' : '全院支付率' }],
      },
    ],
  };
});

async function loadData() {
  const resp = await api.get('/api/drg/analytics/cockpit', {
    params: { year: year.value, campusCode: campusCode.value, insutype: insutype.value, caseType: caseType.value, rwBins: rwBins.value },
  });
  data.value = resp.data.data;
}

async function drillToCases() {
  const resp = await api.get('/api/drg/analytics/cases', { params: { pageSize: 40 } });
  drillTitle.value = '全院病例明细下钻';
  drillRows.value = resp.data.data.list || [];
  drillVisible.value = true;
}

async function drillDept(params: any) {
  const dept = (data.value.deptSurplusDist || []).find((d: any) => d.deptName === params.name);
  if (!dept) return;
  const resp = await api.get('/api/drg/analytics/cases', { params: { deptCode: dept.deptCode, pageSize: 50 } });
  drillTitle.value = `科室下钻：${dept.deptName}（结余 ¥${dept.surplus}）`;
  drillRows.value = resp.data.data.list || [];
  drillVisible.value = true;
}

async function drillRw(params: any) {
  const bin = (data.value.rwDistribution || [])[params.dataIndex];
  if (!bin) return;
  const resp = await api.get('/api/drg/analytics/cases', { params: { pageSize: 180 } });
  const all = resp.data.data.list || [];
  drillRows.value = all.filter((c: any) => Number(c.rw) >= bin.min && (bin.max === null || Number(c.rw) < bin.max));
  drillTitle.value = `RW 区间 ${bin.range} 病例下钻（覆盖病组：${bin.drgCodes.join(', ') || '无'}）`;
  drillVisible.value = true;
}

async function drillCaseType(params: any) {
  const item = (data.value.caseTypeDist || [])[params.dataIndex];
  if (!item) return;
  const resp = await api.get('/api/drg/analytics/cases', { params: { caseType: item.type, pageSize: 60 } });
  drillTitle.value = `病例类型下钻：${item.label}（共 ${item.count} 例）`;
  drillRows.value = resp.data.data.list || [];
  drillVisible.value = true;
}

const caseTypeDistOpt = computed(() => {
  const list = data.value.caseTypeDist || [];
  return {
    tooltip: { trigger: 'item', formatter: '{b}: {c}例 ({d}%)' },
    legend: { orient: 'vertical', right: 12, top: 'center', itemGap: 10, textStyle: { fontSize: 12 } },
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['33%', '50%'],
        avoidLabelOverlap: true,
        label: { show: true, position: 'inside', formatter: '{d}%', fontSize: 11, color: '#fff' },
        labelLine: { show: false },
        data: list.map((x: any) => ({ name: x.label, value: x.count })),
      },
    ],
  };
});

const feeRatioTrendOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['药占比%', '耗占比%', '检查检验占比%', '医疗服务占比%'], top: 0 },
    grid: { left: 45, right: 20, top: 32, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month.slice(5) + '月') },
    yAxis: { type: 'value', name: '%' },
    series: [
      { name: '药占比%', type: 'line', smooth: true, data: t.map((x: any) => x.drugRatio) },
      { name: '耗占比%', type: 'line', smooth: true, data: t.map((x: any) => x.consumableRatio) },
      { name: '检查检验占比%', type: 'line', smooth: true, data: t.map((x: any) => x.examRatio) },
      { name: '医疗服务占比%', type: 'line', smooth: true, data: t.map((x: any) => x.medicalRatio) },
    ],
  };
});

const surplusTrendOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['月度结余(元)', '高倍率占比(%)', '低倍率占比(%)'], top: 0 },
    grid: { left: 55, right: 48, top: 32, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month.slice(5) + '月') },
    yAxis: [{ type: 'value', name: '元' }, { type: 'value', name: '%' }],
    series: [
      { name: '月度结余(元)', type: 'bar', data: t.map((x: any) => x.surplus), itemStyle: { color: (p: any) => (p.value >= 0 ? '#2684ff' : '#ff4d4f') } },
      { name: '高倍率占比(%)', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.highOutlierRate), itemStyle: { color: '#f59e0b' } },
      { name: '低倍率占比(%)', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.lowOutlierRate), itemStyle: { color: '#10b981' } },
    ],
  };
});

const deptSurplusOpt = computed(() => {
  const list = data.value.deptSurplusDist || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 55, right: 20, top: 18, bottom: 48 },
    xAxis: { type: 'category', data: list.map((d: any) => d.deptName), axisLabel: { rotate: 22, fontSize: 11 } },
    yAxis: { type: 'value', name: '结余(元)' },
    series: [
      {
        name: '科室结余',
        type: 'bar',
        data: list.map((d: any) => d.surplus),
        itemStyle: { color: (p: any) => (p.value >= 0 ? '#16a34a' : '#ef4444') },
      },
    ],
  };
});

const expenseOpt = computed(() => {
  const list = data.value.expenseComposition || [];
  return {
    tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
    legend: { orient: 'vertical', right: 12, top: 'center', itemGap: 10, textStyle: { fontSize: 12 } },
    series: [
      {
        type: 'pie',
        radius: ['42%', '68%'],
        center: ['33%', '50%'],
        avoidLabelOverlap: true,
        label: { show: true, position: 'inside', formatter: '{d}%', fontSize: 11, color: '#fff' },
        labelLine: { show: false },
        data: list.map((e: any) => ({ name: e.name, value: e.amount })),
      },
    ],
  };
});

const efficiencyYoYOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['本期次均费用', '去年同期次均费用', '本期平均住院日', '去年同期住院日'], top: 0 },
    grid: { left: 55, right: 45, top: 34, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month.slice(5) + '月') },
    yAxis: [{ type: 'value', name: '元' }, { type: 'value', name: '天' }],
    series: [
      { name: '本期次均费用', type: 'bar', data: t.map((x: any) => x.avgFee), itemStyle: { color: '#2684ff' } },
      { name: '去年同期次均费用', type: 'bar', data: t.map((x: any) => x.prevAvgFee), itemStyle: { color: '#94a3b8' } },
      { name: '本期平均住院日', type: 'line', yAxisIndex: 1, data: t.map((x: any) => x.avgDays), itemStyle: { color: '#f59e0b' } },
      { name: '去年同期住院日', type: 'line', yAxisIndex: 1, lineStyle: { type: 'dashed' }, data: t.map((x: any) => x.prevAvgDays), itemStyle: { color: '#10b981' } },
    ],
  };
});

const cmiTrendOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['本期 CMI', '去年同期 CMI'], top: 0 },
    grid: { left: 45, right: 20, top: 32, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month.slice(5) + '月') },
    yAxis: { type: 'value', name: 'CMI' },
    series: [
      { name: '本期 CMI', type: 'line', smooth: true, areaStyle: { opacity: 0.2 }, data: t.map((x: any) => x.cmi), itemStyle: { color: '#2684ff' } },
      { name: '去年同期 CMI', type: 'line', smooth: true, lineStyle: { type: 'dashed' }, data: t.map((x: any) => x.prevCmi), itemStyle: { color: '#10b981' } },
    ],
  };
});

const rwDistOpt = computed(() => {
  const list = data.value.rwDistribution || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['病例数', 'DRG病组数'], top: 0 },
    grid: { left: 45, right: 45, top: 32, bottom: 26 },
    xAxis: { type: 'category', data: list.map((x: any) => `RW ${x.range}`) },
    yAxis: [{ type: 'value', name: '例' }, { type: 'value', name: '组' }],
    series: [
      { name: '病例数', type: 'bar', data: list.map((x: any) => x.caseCount), itemStyle: { color: '#3b82f6' } },
      { name: 'DRG病组数', type: 'line', yAxisIndex: 1, data: list.map((x: any) => x.drgCount), itemStyle: { color: '#f59e0b' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.bi-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  margin-bottom: 12px;
  background: linear-gradient(90deg, rgba(14, 52, 118, 0.7), rgba(19, 82, 178, 0.85), rgba(14, 52, 118, 0.7));
  border: 1px solid #1d64c8;
  border-radius: 6px;
}
.bi-main-title {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 3px;
  color: #ffffff;
  text-shadow: 0 0 12px rgba(0, 212, 255, 0.7);
}
.bi-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.bi-kpi-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 10px;
  margin-bottom: 12px;
}
.bi-kpi-label { font-size: 12px; color: #9fd4ff; margin-bottom: 4px; }
.bi-kpi-sub { font-size: 11px; color: #7fa7d9; margin-top: 4px; }
.bi-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.ctx-context-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  margin-bottom: 10px;
  background: #ffffff;
  border: 1px solid #dbe7f6;
  border-radius: 8px;
  flex-wrap: wrap;
}
.ctx-left, .ctx-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.ctx-hosp {
  font-size: 13px;
  font-weight: 700;
  color: #0f3b78;
  padding-right: 8px;
  border-right: 2px solid #cbd5e1;
}
.exec-hero-grid {
  display: grid;
  grid-template-columns: 245px 1fr 275px;
  gap: 10px;
  margin-bottom: 12px;
}
.exec-gauge-card, .exec-rings-card {
  background: #ffffff;
  border: 1px solid #dbe7f6;
  border-radius: 10px;
  padding: 10px 12px;
}
.exec-fin-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.fin-card {
  border-radius: 10px;
  padding: 16px 14px;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.fin-card.blue { background: linear-gradient(135deg, #2563eb, #4f46e5); }
.fin-card.cyan { background: linear-gradient(135deg, #0284c7, #0ea5e9); }
.fin-card.indigo { background: linear-gradient(135deg, #0f766e, #0284c7); }
.fc-lbl { font-size: 12px; opacity: 0.92; }
.fc-val { font-size: 24px; font-weight: 800; margin: 10px 0; }
.fc-meta { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; opacity: 0.92; }
.erc-title { font-size: 13px; font-weight: 700; color: #0f3b78; margin-bottom: 12px; }
.erc-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; text-align: center; }
.erc-item { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 12px; color: #334155; }
.erc-item small { font-size: 10.5px; color: #64748b; }
.erc-ring {
  width: 62px; height: 62px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 800; background: #f8fbff; margin-bottom: 3px;
}
.erc-ring.c1 { border: 4px solid #0284c7; color: #0284c7; }
.erc-ring.c2 { border: 4px solid #10b981; color: #059669; }
.erc-ring.c3 { border: 4px solid #6366f1; color: #4f46e5; }
@media (max-width: 1180px) {
  .exec-hero-grid { grid-template-columns: 1fr; }
}
</style>
