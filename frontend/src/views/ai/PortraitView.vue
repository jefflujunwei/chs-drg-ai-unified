<template>
  <div class="page-container" v-loading="loading">
    <!-- Filter Bar -->
    <div class="page-card portrait-filter">
      <div>
        <h2 style="margin: 0; font-size: 18px; color: #0f3b78">DRG / 病组画像 - 病组分析</h2>
        <div class="pf-sub">
          来源批次 {{ data?.batchMeta?.batchId || 'XINHUA-CONFIG-2026-20260828' }} · 公式 {{ data?.batchMeta?.formulaVersion || 'XINHUA-YYBZ-2026-V1' }}
        </div>
      </div>
      <div class="pf-controls">
        <el-select v-model="insType" style="width: 170px" placeholder="参保类型">
          <el-option label="全部参保类型 (2,1,6,7)" value="ALL" />
          <el-option label="参保类型 2（职工医保）" value="2" />
          <el-option label="参保类型 1（居民医保）" value="1" />
          <el-option label="参保类型 6（异地就医）" value="6" />
          <el-option label="参保类型 7（大病保障）" value="7" />
        </el-select>
        <el-input v-model="keyword" placeholder="筛选病组编码或名称" clearable style="width: 190px" @keyup.enter="loadOverview" />
        <el-button type="primary" @click="loadOverview">查询</el-button>
        <el-button @click="insType = 'ALL'; keyword = ''; loadOverview()">重置</el-button>
        <el-button type="success" plain @click="openExplain()">画像解读</el-button>
      </div>
    </div>

    <template v-if="data">
      <!-- 5 Multi-Color Gradient KPI Cards -->
      <div class="kpi-grid">
        <article class="metric-card metric-0">
          <span class="mc-lbl">DRG 组数</span>
          <strong class="mc-val">{{ data.kpis.drgCount }} <small>组</small></strong>
          <div class="mc-split">
            <span>内科 {{ data.kpis.drgSplit.内科组 }}</span>
            <span>外科 {{ data.kpis.drgSplit.外科组 }}</span>
            <span>操作 {{ data.kpis.drgSplit.操作组 }}</span>
          </div>
        </article>
        <article class="metric-card metric-1">
          <span class="mc-lbl">总权重</span>
          <strong class="mc-val">{{ Number(data.kpis.totalWeight).toLocaleString() }}</strong>
          <div class="mc-split">
            <span>内科 {{ data.kpis.weightSplit.内科组 }}</span>
            <span>外科 {{ data.kpis.weightSplit.外科组 }}</span>
            <span>操作 {{ data.kpis.weightSplit.操作组 }}</span>
          </div>
        </article>
        <article class="metric-card metric-2">
          <span class="mc-lbl">病例数</span>
          <strong class="mc-val">{{ Number(data.kpis.totalCases).toLocaleString() }} <small>例</small></strong>
          <div class="mc-split">
            <span>内科 {{ data.kpis.casesSplit.内科组 }}</span>
            <span>外科 {{ data.kpis.casesSplit.外科组 }}</span>
            <span>操作 {{ data.kpis.casesSplit.操作组 }}</span>
          </div>
        </article>
        <article class="metric-card metric-3">
          <span class="mc-lbl">总费用</span>
          <strong class="mc-val">¥{{ (data.kpis.totalFee / 10000).toFixed(2) }} <small>万</small></strong>
          <div class="mc-split">
            <span>精确 ¥{{ Number(data.kpis.totalFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
          </div>
        </article>
        <article class="metric-card metric-4">
          <span class="mc-lbl">综合支付率</span>
          <strong class="mc-val">{{ data.kpis.payRate }} <small>%</small></strong>
          <div class="mc-split">
            <span>内科 {{ data.kpis.payRateSplit.内科组 }}%</span>
            <span>外科 {{ data.kpis.payRateSplit.外科组 }}%</span>
            <span>操作 {{ data.kpis.payRateSplit.操作组 }}%</span>
          </div>
        </article>
      </div>

      <!-- Coverage + 3 Trend ECharts -->
      <div class="coverage-bar page-card">
        <div class="cov-item"><span>病组覆盖情况</span><strong>{{ data.coverage.mdcCount }} MDC · {{ data.coverage.adrgCount }} ADRG · {{ data.coverage.drgCount }} DRG</strong></div>
        <div class="cov-item"><span>费用归集匹配率</span><strong>{{ data.coverage.dataQuality.feeMatchRate }}</strong></div>
        <div class="cov-item"><span>2026年度参考覆盖</span><strong>{{ data.coverage.dataQuality.refYearCoverage }}</strong></div>
        <div class="cov-item"><span>数据同步状态</span><strong>{{ data.coverage.dataQuality.settlementSync }}</strong></div>
      </div>

      <div class="trends-grid">
        <div class="page-card">
          <div class="sec-h">期间趋势 · 支付率（%）</div>
          <EChartBox :option="payRateTrendOpt" height="220px" />
        </div>
        <div class="page-card">
          <div class="sec-h">期间趋势 · 盈亏结余（万元）</div>
          <EChartBox :option="profitTrendOpt" height="220px" />
        </div>
        <div class="page-card">
          <div class="sec-h">期间趋势 · 结算病例数（例）</div>
          <EChartBox :option="caseTrendOpt" height="220px" />
        </div>
      </div>

      <!-- Rankings TOP10 / LAST10 -->
      <div class="rank-grid">
        <div class="page-card">
          <div class="sec-h-row">
            <span>支付率排行</span>
            <el-radio-group v-model="payRankMode" size="small">
              <el-radio-button value="TOP">TOP 10</el-radio-button>
              <el-radio-button value="LAST">LAST 10</el-radio-button>
            </el-radio-group>
          </div>
          <el-table
            :data="payRankMode === 'TOP' ? data.rankings.payRateTop10 : data.rankings.payRateLast10"
            size="small"
            border
            stripe
            max-height="310"
          >
            <el-table-column label="病组编码" width="105">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDrilldown(row.drg_code)">{{ row.drg_code }}</el-button>
              </template>
            </el-table-column>
            <el-table-column prop="drg_name" label="病组名称" min-width="150" show-overflow-tooltip />
            <el-table-column prop="case_count" label="例数" width="65" />
            <el-table-column prop="pay_rate" label="支付率(%)" width="90">
              <template #default="{ row }">
                <span :style="{ color: row.pay_rate < 100 ? '#dc2626' : '#059669', fontWeight: 700 }">{{ row.pay_rate }}%</span>
              </template>
            </el-table-column>
            <el-table-column label="盈亏(元)" width="115">
              <template #default="{ row }">
                <span :style="{ color: row.profit_loss < 0 ? '#dc2626' : '#0f766e' }">
                  {{ Number(row.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="page-card">
          <div class="sec-h-row">
            <span>盈亏排行</span>
            <el-radio-group v-model="profitRankMode" size="small">
              <el-radio-button value="TOP">TOP 10</el-radio-button>
              <el-radio-button value="LAST">LAST 10</el-radio-button>
            </el-radio-group>
          </div>
          <el-table
            :data="profitRankMode === 'TOP' ? data.rankings.profitTop10 : data.rankings.profitLast10"
            size="small"
            border
            stripe
            max-height="310"
          >
            <el-table-column label="病组编码" width="105">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDrilldown(row.drg_code)">{{ row.drg_code }}</el-button>
              </template>
            </el-table-column>
            <el-table-column prop="drg_name" label="病组名称" min-width="150" show-overflow-tooltip />
            <el-table-column prop="case_count" label="例数" width="65" />
            <el-table-column label="盈亏(元)" width="115">
              <template #default="{ row }">
                <span :style="{ color: row.profit_loss < 0 ? '#dc2626' : '#0f766e', fontWeight: 700 }">
                  {{ Number(row.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="pay_rate" label="支付率(%)" width="90" />
          </el-table>
        </div>
      </div>

      <!-- Focus & High CV Tables -->
      <div class="rank-grid">
        <div class="page-card">
          <div class="sec-h">重点关注病组</div>
          <el-table :data="data.focusGroups" size="small" border stripe>
            <el-table-column label="病组编码" width="105">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDrilldown(row.drg_code)">{{ row.drg_code }}</el-button>
              </template>
            </el-table-column>
            <el-table-column prop="drg_name" label="病组名称" min-width="140" show-overflow-tooltip />
            <el-table-column prop="case_count" label="例数" width="60" />
            <el-table-column prop="avg_fee" label="次均费用(元)" width="105" />
            <el-table-column prop="annual_ref_fee" label="年度参考(元)" width="105" />
            <el-table-column prop="fee_ratio" label="费用比" width="76">
              <template #default="{ row }">
                <el-tag size="small" type="danger">{{ row.fee_ratio }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>

        <div class="page-card">
          <div class="sec-h">费用偏差高病组（高 CV 预警）</div>
          <el-table :data="data.highCvGroups" size="small" border stripe max-height="270">
            <el-table-column label="病组编码" width="105">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDrilldown(row.drg_code)">{{ row.drg_code }}</el-button>
              </template>
            </el-table-column>
            <el-table-column prop="drg_name" label="病组名称" min-width="140" show-overflow-tooltip />
            <el-table-column prop="case_count" label="例数" width="60" />
            <el-table-column prop="avg_fee" label="次均费用(元)" width="105" />
            <el-table-column prop="annual_ref_fee" label="年度参考(元)" width="105" />
            <el-table-column prop="fee_cv" label="费用CV" width="76">
              <template #default="{ row }">
                <el-tag size="small" type="warning">{{ row.fee_cv }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- Full Detail Table -->
      <div class="page-card" style="margin-top: 14px">
        <div class="sec-h-row">
          <span>病种详情（点击任意病组编码下钻 14 类费用雷达与病例分布）</span>
          <el-tag size="small" type="info">当前展示 {{ data.details.length }} / {{ data.detailsTotal }} 组</el-tag>
        </div>
        <el-table :data="data.details" size="small" border stripe max-height="420">
          <el-table-column label="病组编码" width="110" fixed="left">
            <template #default="{ row }">
              <el-button link type="primary" @click="openDrilldown(row.drg_code)">{{ row.drg_code }}</el-button>
            </template>
          </el-table-column>
          <el-table-column prop="drg_name" label="病组名称" min-width="180" show-overflow-tooltip />
          <el-table-column prop="group_type" label="类别" width="76" />
          <el-table-column prop="case_count" label="例数" width="68" />
          <el-table-column prop="avg_los" label="平均住院日" width="95" />
          <el-table-column label="总费用(元)" width="120">
            <template #default="{ row }">{{ Number(row.total_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</template>
          </el-table-column>
          <el-table-column label="DRG费用(元)" width="120">
            <template #default="{ row }">{{ Number(row.drg_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</template>
          </el-table-column>
          <el-table-column label="医保实际费用(元)" width="130">
            <template #default="{ row }">{{ Number(row.yb_actual_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</template>
          </el-table-column>
          <el-table-column label="支付率(%)" width="96">
            <template #default="{ row }">
              <span :style="{ color: row.pay_rate < 100 ? '#dc2626' : '#059669', fontWeight: 700 }">{{ row.pay_rate }}%</span>
            </template>
          </el-table-column>
          <el-table-column label="盈亏(元)" width="120">
            <template #default="{ row }">
              <span :style="{ color: row.profit_loss < 0 ? '#dc2626' : '#0f766e' }">
                {{ Number(row.profit_loss).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="cmi" label="CMI" width="72" />
        </el-table>
      </div>

      <!-- Footer AI Interpretation Banner -->
      <div class="explain-footer">
        <div>
          <strong>画像解读智能体（PORTRAIT_EXPLAIN）</strong>
          <span>来源批次 {{ data.batchMeta.batchId }} · 公式 {{ data.batchMeta.formulaVersion }}</span>
        </div>
        <el-button type="primary" @click="openExplain()">读取当前画像解读</el-button>
      </div>
    </template>

    <!-- DRG Drilldown Dialog -->
    <el-dialog
      v-model="drillOpen"
      :title="drillData ? `病组详情 · ${drillData.drgCode} ${drillData.drgName}` : '病组详情'"
      width="1120px"
      top="3vh"
    >
      <div v-if="drillData" class="drill-wrap">
        <div class="drill-top">
          <div class="dt-badges">
            <el-tag type="primary" effect="dark">{{ drillData.mdcCode }} / {{ drillData.adrgCode }}</el-tag>
            <el-tag type="success">{{ drillData.groupType }} · 权重 {{ drillData.weight }}</el-tag>
            <span>病例数 <strong>{{ drillData.caseCount }}</strong> · 平均住院日 <strong>{{ drillData.avgLos }}天</strong> · 支付率 <strong>{{ drillData.payRate }}%</strong></span>
          </div>
          <div style="display:flex;gap:8px;">
            <el-button size="small" type="success" plain @click="openExplain(drillData.drgCode)">AI解读此病组</el-button>
            <el-button size="small" plain @click="drillOpen = false">返回上一级</el-button>
          </div>
        </div>

        <h4 class="d-h4">科室 / 诊疗组分布</h4>
        <el-table :data="drillData.deptBreakdown" size="small" border stripe style="margin-bottom: 16px">
          <el-table-column prop="dept" label="科室 / 诊疗组" min-width="150" />
          <el-table-column prop="cases" label="病例数" width="85" />
          <el-table-column prop="totalFee" label="总费用(元)" width="130" />
          <el-table-column prop="drgFee" label="DRG费用(元)" width="130" />
          <el-table-column prop="ybActual" label="医保实际费用(元)" width="140" />
          <el-table-column prop="payRate" label="支付率(%)" width="95" />
          <el-table-column prop="profitLoss" label="盈亏(元)" width="130" />
        </el-table>

        <h4 class="d-h4">费用结构 · 院端14类（参考为2026年度目录）</h4>
        <div class="fee14-grid">
          <div class="radar-box">
            <EChartBox :option="radarOption" height="360px" />
          </div>
          <div>
            <el-table :data="drillData.fee14" size="small" border stripe max-height="330">
              <el-table-column prop="category" label="费用类别" width="110" />
              <el-table-column prop="actualAvg" label="实际次均(元)" width="105" />
              <el-table-column prop="annualRef" label="年度参考(元)" width="105" />
              <el-table-column label="偏离率(%)" width="95">
                <template #default="{ row }">
                  <span :style="{ color: row.deviationPct > 15 ? '#dc2626' : '#059669', fontWeight: 600 }">
                    {{ row.deviationPct > 0 ? '+' : '' }}{{ row.deviationPct }}%
                  </span>
                </template>
              </el-table-column>
              <el-table-column prop="coverage" label="覆盖" width="70" />
            </el-table>
            <div class="reconcile-note">
              总次均费用与14类合计差额：<strong>{{ drillData.reconciliationDiff }} 元</strong>。差额保留，不归零、不隐去。
            </div>
          </div>
        </div>

        <h4 class="d-h4" style="margin-top: 16px">病例住院日与费用分布</h4>
        <EChartBox :option="scatterOption" height="250px" />
      </div>
    </el-dialog>

    <!-- AI Interpretation Drawer -->
    <el-drawer v-model="explainOpen" title="画像解读 · PORTRAIT_EXPLAIN" size="460px">
      <div v-if="explainData" class="explain-box">
        <h3>{{ explainData.title }}</h3>
        <div class="eb-meta">{{ explainData.batchMeta }}</div>
        <p class="eb-sum">{{ explainData.summary }}</p>
        <div v-for="(h, idx) in explainData.highlights" :key="idx" class="eb-item">
          <strong>要点 {{ idx + 1 }}：</strong>{{ h }}
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import request from '@/api/request';
import EChartBox from '@/components/EChartBox.vue';

const loading = ref(false);
const insType = ref('ALL');
const keyword = ref('');
const payRankMode = ref('TOP');
const profitRankMode = ref('TOP');
const data = ref<any>(null);

const drillOpen = ref(false);
const drillData = ref<any>(null);
const explainOpen = ref(false);
const explainData = ref<any>(null);

async function loadOverview() {
  loading.value = true;
  try {
    const res: any = await request.get('/contest/portrait/overview', {
      params: { insType: insType.value, keyword: keyword.value },
    });
    data.value = res.data;
  } finally {
    loading.value = false;
  }
}

async function openDrilldown(code: string) {
  const res: any = await request.get(`/contest/portrait/drilldown/${encodeURIComponent(code)}`);
  drillData.value = res.data;
  drillOpen.value = true;
}

async function openExplain(drgCode?: string) {
  const res: any = await request.get('/contest/portrait/explain', { params: { drgCode } });
  explainData.value = res.data;
  explainOpen.value = true;
}

const payRateTrendOpt = computed(() => {
  const t = data.value?.trends || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 42, right: 16, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: t.map((x: any) => x.period_label) },
    yAxis: { type: 'value', min: 180 },
    series: [{ type: 'line', smooth: true, data: t.map((x: any) => x.pay_rate), areaStyle: { opacity: 0.18 }, itemStyle: { color: '#2563eb' } }],
  };
});

const profitTrendOpt = computed(() => {
  const t = data.value?.trends || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 45, right: 16, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: t.map((x: any) => x.period_label) },
    yAxis: { type: 'value' },
    series: [{ type: 'bar', data: t.map((x: any) => Number((x.profit_loss / 10000).toFixed(1))), itemStyle: { color: '#0f766e', borderRadius: [4, 4, 0, 0] } }],
  };
});

const caseTrendOpt = computed(() => {
  const t = data.value?.trends || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 42, right: 16, top: 20, bottom: 28 },
    xAxis: { type: 'category', data: t.map((x: any) => x.period_label) },
    yAxis: { type: 'value' },
    series: [{ type: 'line', smooth: true, data: t.map((x: any) => x.case_count), itemStyle: { color: '#4f46e5' } }],
  };
});

const radarOption = computed(() => {
  const f14 = drillData.value?.fee14 || [];
  if (!f14.length) return {};
  const maxVal = Math.max(...f14.map((x: any) => Math.max(x.actualAvg, x.annualRef)), 100);
  return {
    tooltip: {},
    legend: { bottom: 0, data: ['实际次均', '2026年度参考'] },
    radar: {
      radius: '62%',
      indicator: f14.map((x: any) => ({ name: x.category, max: Math.ceil(maxVal * 1.15) })),
    },
    series: [
      {
        type: 'radar',
        data: [
          { value: f14.map((x: any) => x.actualAvg), name: '实际次均', areaStyle: { opacity: 0.22 }, itemStyle: { color: '#2563eb' } },
          { value: f14.map((x: any) => x.annualRef), name: '2026年度参考', lineStyle: { type: 'dashed' }, itemStyle: { color: '#0f766e' } },
        ],
      },
    ],
  };
});

const scatterOption = computed(() => {
  const pts = drillData.value?.scatter || [];
  return {
    tooltip: {
      formatter: (p: any) => `${p.data[2]}<br/>住院日：${p.data[0]} 天<br/>总费用：¥${Number(p.data[1]).toLocaleString()}`,
    },
    grid: { left: 60, right: 24, top: 18, bottom: 32 },
    xAxis: { name: '住院日(天)', type: 'value' },
    yAxis: { name: '费用(元)', type: 'value' },
    series: [
      {
        type: 'scatter',
        symbolSize: 10,
        itemStyle: { color: '#2563eb', opacity: 0.8 },
        data: pts.map((p: any) => [p.los, p.fee, p.caseNo]),
      },
    ],
  };
});

onMounted(() => loadOverview());
</script>

<style scoped>
.portrait-filter {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}
.pf-sub {
  font-size: 12px;
  color: #64748b;
  margin-top: 3px;
}
.pf-controls {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  margin-bottom: 14px;
}

.metric-card {
  border-radius: 14px;
  padding: 16px 18px;
  color: #ffffff;
  box-shadow: 0 8px 20px rgba(37, 99, 235, 0.16);
}
.metric-0 { background: linear-gradient(135deg, #2563eb, #3b82f6); }
.metric-1 { background: linear-gradient(135deg, #3b5bdb, #4f46e5); }
.metric-2 { background: linear-gradient(135deg, #1d4ed8, #2563eb); }
.metric-3 { background: linear-gradient(135deg, #0f766e, #0d9488); }
.metric-4 { background: linear-gradient(135deg, #4338ca, #6366f1); }

.mc-lbl {
  font-size: 12.5px;
  opacity: 0.9;
}
.mc-val {
  display: block;
  font-size: 24px;
  margin: 6px 0 8px;
}
.mc-val small {
  font-size: 13px;
  font-weight: 500;
}
.mc-split {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11px;
  opacity: 0.9;
  border-top: 1px solid rgba(255, 255, 255, 0.22);
  padding-top: 6px;
}

.coverage-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 14px;
}
.cov-item span {
  display: block;
  font-size: 12px;
  color: #64748b;
}
.cov-item strong {
  font-size: 14px;
  color: #0f3b78;
}

.trends-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}
.rank-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 14px;
}
.sec-h {
  font-size: 14px;
  font-weight: 700;
  color: #0f3b78;
  margin-bottom: 10px;
}
.sec-h-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 700;
  color: #0f3b78;
  margin-bottom: 10px;
}

.explain-footer {
  margin-top: 14px;
  background: linear-gradient(90deg, #eff6ff, #ecfdf5);
  border: 1px solid #bfdbfe;
  border-radius: 12px;
  padding: 14px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.explain-footer strong {
  display: block;
  color: #0f3b78;
  font-size: 14.5px;
}
.explain-footer span {
  font-size: 12px;
  color: #64748b;
}

.drill-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  flex-wrap: wrap;
  gap: 8px;
}
.dt-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
}
.d-h4 {
  margin: 0 0 8px;
  color: #0f3b78;
  font-size: 14px;
}
.fee14-grid {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 14px;
}
.radar-box {
  border: 1px solid #e5edf7;
  border-radius: 10px;
  padding: 10px;
}
.reconcile-note {
  margin-top: 8px;
  font-size: 12px;
  color: #475569;
  background: #f8fafc;
  padding: 7px 10px;
  border-radius: 6px;
}

.explain-box h3 {
  margin: 0 0 6px;
  color: #0f3b78;
}
.eb-meta {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 12px;
}
.eb-sum {
  background: #f0f7ff;
  padding: 12px;
  border-radius: 8px;
  line-height: 1.65;
  font-size: 13.5px;
}
.eb-item {
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 10px 12px;
  margin-top: 10px;
  font-size: 13px;
  line-height: 1.6;
}
</style>
