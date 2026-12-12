<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>全院经济运营管理（汇总一览 · DRG/非DRG预算 · 科主任汇总）</h2>
        <p>覆盖全院/分院区门急诊与住院预算完成进度、DRG 与非 DRG 双轨运营概况、科主任目标达成对比及床位手术运行效率监控</p>
      </div>
      <div class="page-header-actions">
        <el-radio-group v-model="campusCode" size="small" @change="loadData">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-button size="small" type="primary" plain @click="$router.push('/bigscreen/econ-screen')">经济运营大屏</el-button>
        <el-button size="small" type="primary" plain @click="$router.push('/bigscreen/er-ops-screen')">急诊运营大屏</el-button>
        <el-button size="small" type="warning" plain @click="exportExcel">导出运营汇总</el-button>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card hero-card">
        <div class="kl" style="color: #dbeafe">全院总医疗收入（时间进度 {{ s.timeProgressPct }}%）</div>
        <div class="kv" style="color: #fff">¥{{ Number(s.totalRevWan || 0).toLocaleString() }} 万</div>
        <div class="ks" style="color: #bae6fd">预算完成率 {{ s.totalBudgetPct ?? 0 }}% · 预算 ¥{{ Number(s.totalBudgetWan || 0).toLocaleString() }} 万</div>
      </div>
      <div class="kpi-card">
        <div class="kl">DRG 住院业务收入</div>
        <div class="kv ok">¥{{ Number(s.drgRevWan || 0).toLocaleString() }} 万</div>
        <div class="ks">DRG 预算完成 {{ s.drgBudgetPct ?? 0 }}%</div>
      </div>
      <div class="kpi-card">
        <div class="kl">非 DRG（门急诊/特病等）收入</div>
        <div class="kv">¥{{ Number(s.nonDrgRevWan || 0).toLocaleString() }} 万</div>
        <div class="ks">非 DRG 预算完成 {{ s.nonDrgBudgetPct ?? 0 }}%</div>
      </div>
      <div class="kpi-card">
        <div class="kl">门急诊 / 出院累计人次</div>
        <div class="kv" style="font-size: 18px">{{ Number((s.opVisits || 0) + (s.erVisits || 0)).toLocaleString() }} / {{ Number(s.ipDischarges || 0).toLocaleString() }}</div>
        <div class="ks">门诊 {{ Number(s.opVisits || 0).toLocaleString() }} · 急诊 {{ Number(s.erVisits || 0).toLocaleString() }}</div>
      </div>
      <div class="kpi-card">
        <div class="kl">预算达标科室数 (≥95%)</div>
        <div class="kv ok">{{ s.budgetAchievedDepts ?? 0 }} / {{ s.totalDepts ?? 0 }} 科</div>
        <div class="ks">月度动态监测预警</div>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="activeTab">
        <!-- Tab 1: 全院汇总一览与DRG/非DRG概况 -->
        <el-tab-pane label="全院汇总一览 & DRG/非DRG概况" name="summary">
          <div style="display: grid; grid-template-columns: 1.35fr 1fr; gap: 14px; margin-bottom: 14px">
            <EChartBox title="12 个月全院实际收入 vs 预算目标及完成率趋势" :option="monthlyOpt" height="270px" />
            <EChartBox title="全院医疗收入五维构成（含国谈新优药单列）" :option="revPieOpt" height="270px" />
          </div>

          <div class="budget-bars-grid">
            <div class="bb-card">
              <div class="bb-row"><strong>门诊收入预算执行</strong><span>¥{{ s.opRevWan }}万 / 预算 ¥{{ s.opBudgetWan }}万</span></div>
              <el-progress :percentage="Math.min(100, Math.round(s.opBudgetPct || 0))" :stroke-width="12" color="#2563eb" />
            </div>
            <div class="bb-card">
              <div class="bb-row"><strong>急诊收入预算执行</strong><span>¥{{ s.erRevWan }}万 / 预算 ¥{{ s.erBudgetWan }}万</span></div>
              <el-progress :percentage="Math.min(100, Math.round(s.erBudgetPct || 0))" :stroke-width="12" color="#0ea5e9" />
            </div>
            <div class="bb-card">
              <div class="bb-row"><strong>住院收入预算执行</strong><span>¥{{ s.ipRevWan }}万 / 预算 ¥{{ s.ipBudgetWan }}万</span></div>
              <el-progress :percentage="Math.min(100, Math.round(s.ipBudgetPct || 0))" :stroke-width="12" color="#10b981" />
            </div>
            <div class="bb-card">
              <div class="bb-row"><strong>DRG 专项预算执行</strong><span>¥{{ s.drgRevWan }}万 / 预算 ¥{{ s.drgBudgetWan }}万</span></div>
              <el-progress :percentage="Math.min(100, Math.round(s.drgBudgetPct || 0))" :stroke-width="12" color="#6366f1" />
            </div>
          </div>
        </el-tab-pane>

        <!-- Tab 2: 科主任汇总与预算执行明细 -->
        <el-tab-pane label="科室运营与科主任汇总表" name="dept">
          <div class="toolbar-row">
            <span style="font-size: 12.5px; color: #475569">按科室汇总门急诊/住院/DRG预算达成率、均次扣国谈药费用、床位与手术运行指标</span>
            <el-checkbox-group v-model="colGroups" size="small">
              <el-checkbox-button value="budget">收入与预算达成</el-checkbox-button>
              <el-checkbox-button value="avg">均次费用与扣国谈</el-checkbox-button>
              <el-checkbox-button value="eff">床位与手术效率</el-checkbox-button>
            </el-checkbox-group>
          </div>
          <el-table :data="data.byDept" border size="small" max-height="440">
            <el-table-column prop="deptName" label="科室名称" width="140" fixed />
            <el-table-column prop="campusName" label="院区" width="88" fixed />
            <el-table-column v-if="colGroups.includes('budget')" label="医疗收入与预算达成">
              <el-table-column prop="totalRevWan" label="总收入(万)" width="102" sortable />
              <el-table-column prop="totalBudgetWan" label="总预算(万)" width="102" />
              <el-table-column prop="budgetPct" label="完成率%" width="92" sortable>
                <template #default="{ row }">
                  <el-tag :type="row.budgetPct >= 95 ? 'success' : 'warning'" size="small">{{ row.budgetPct }}%</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="drgBudgetPct" label="DRG完成%" width="95" />
            </el-table-column>
            <el-table-column v-if="colGroups.includes('avg')" label="门/急/住均次费用与结构">
              <el-table-column prop="avgOpFee" label="门诊均费" width="90" />
              <el-table-column prop="avgErFee" label="急诊均费" width="90" />
              <el-table-column prop="avgIpFee" label="住院均费" width="95" sortable />
              <el-table-column prop="avgIpFeeExNeg" label="住院均费(扣国谈)" width="122" />
              <el-table-column prop="laborRatio" label="医疗服务占比%" width="108" />
            </el-table-column>
            <el-table-column v-if="colGroups.includes('eff')" label="床位与手术运行效率">
              <el-table-column prop="bedOpen" label="开放床位" width="82" />
              <el-table-column prop="bedOccupancyRate" label="床位使用率%" width="102" sortable />
              <el-table-column prop="surgTotal" label="手术台次" width="85" sortable />
              <el-table-column prop="surgL4" label="四级手术" width="85" />
              <el-table-column prop="avgPreopDays" label="术前等待(天)" width="100" />
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 3: 门急诊与住院业务量趋势 -->
        <el-tab-pane label="门急诊与住院业务量趋势" name="volume">
          <EChartBox title="12 个月门诊人次 / 急诊人次 / 出院人次趋势监控" :option="volumeOpt" height="320px" />
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api, downloadFile } from '../../api/client';
import EChartBox from '../../components/EChartBox.vue';

const activeTab = ref('summary');
const campusCode = ref('all');
const colGroups = ref<string[]>(['budget', 'avg', 'eff']);
const data = ref<any>({ summary: {}, revenueComposition: [], monthlyTrend: [], byDept: [] });
const s = computed(() => data.value.summary || {});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/econ/overview', { params: { campusCode: campusCode.value } });
  data.value = resp.data.data;
}

function exportExcel() {
  downloadFile('/api/hospital-ops/econ/export', '全院经济运营月度汇总表.xlsx');
}

const monthlyOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['实际收入(万)', '预算目标(万)', '预算完成率%'], top: 0 },
    grid: { left: 56, right: 48, top: 34, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month) },
    yAxis: [{ type: 'value', name: '万元' }, { type: 'value', name: '%' }],
    series: [
      { name: '实际收入(万)', type: 'bar', data: t.map((x: any) => x.actualRevWan), itemStyle: { color: '#2563eb' } },
      { name: '预算目标(万)', type: 'bar', data: t.map((x: any) => x.budgetRevWan), itemStyle: { color: '#cbd5e1' } },
      { name: '预算完成率%', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.completionPct), itemStyle: { color: '#10b981' } },
    ],
  };
});

const revPieOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}万 ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { fontSize: 11 } },
  series: [{
    type: 'pie', radius: ['42%', '70%'], center: ['32%', '50%'],
    label: { show: false },
    data: (data.value.revenueComposition || []).map((x: any) => ({ name: x.name, value: x.value })),
  }],
}));

const volumeOpt = computed(() => {
  const t = data.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['门诊人次', '急诊人次', '出院人次'], top: 0 },
    grid: { left: 56, right: 48, top: 34, bottom: 26 },
    xAxis: { type: 'category', data: t.map((x: any) => x.month) },
    yAxis: [{ type: 'value', name: '门急诊人次' }, { type: 'value', name: '出院人次' }],
    series: [
      { name: '门诊人次', type: 'bar', data: t.map((x: any) => x.opVisits), itemStyle: { color: '#2563eb' } },
      { name: '急诊人次', type: 'bar', data: t.map((x: any) => x.erVisits), itemStyle: { color: '#f59e0b' } },
      { name: '出院人次', type: 'line', yAxisIndex: 1, smooth: true, data: t.map((x: any) => x.ipDischarges), itemStyle: { color: '#10b981' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.kpi-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.kpi-card { background: #fff; border: 1px solid #e2eaf4; border-radius: 10px; padding: 14px 16px; }
.kpi-card.hero-card { background: linear-gradient(135deg, #0f3b78, #0284c7); border-color: #0284c7; }
.kl { font-size: 12px; color: #64748b; }
.kv { font-size: 20px; font-weight: 800; color: #0f3b78; margin: 4px 0; }
.kv.ok { color: #16a34a; }
.ks { font-size: 11.5px; color: #64748b; }
.budget-bars-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.bb-card { background: #f8fbff; border: 1px solid #dbeafe; border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; }
.bb-row { display: flex; justify-content: space-between; font-size: 12px; color: #334155; }
.toolbar-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; gap: 8px; }
</style>
