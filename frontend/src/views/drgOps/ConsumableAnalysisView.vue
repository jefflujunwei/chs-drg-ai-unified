<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>DRG 医用耗材精细化控费分析（C01–C06 六大类）</h2>
        <p>覆盖全院耗材总览、科室/诊疗组病种 C01–C06 六大类均次费同比透视，以及 TOP 耗材与“去年未使用新增耗材”专项筛查</p>
      </div>
      <div class="page-header-actions">
        <el-radio-group v-model="campusCode" size="small" @change="reloadAll">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-select v-model="deptCode" size="small" style="width: 140px" @change="reloadAll">
          <el-option label="全部科室" value="all" />
          <el-option v-for="d in depts" :key="d.code" :label="d.name" :value="d.code" />
        </el-select>
        <el-button type="warning" plain size="small" @click="exportExcel">导出耗材分析 Excel</el-button>
      </div>
    </div>

    <!-- KPI Strip -->
    <div class="kpi-grid-5">
      <div class="kpi-card">
        <div class="kl">耗材总消耗金额</div>
        <div class="kv">¥{{ Math.round((s.totalAmount || 0) / 10000).toLocaleString() }} 万</div>
        <div class="ks">同比 {{ (s.yoyPct || 0) >= 0 ? '+' : '' }}{{ s.yoyPct ?? 0 }}%</div>
      </div>
      <div class="kpi-card">
        <div class="kl">例均耗材费用</div>
        <div class="kv">¥{{ Number(s.avgPerCase || 0).toLocaleString() }}</div>
        <div class="ks">覆盖 {{ s.distinctItems ?? 0 }} 种在用耗材</div>
      </div>
      <div class="kpi-card">
        <div class="kl">累计使用数量</div>
        <div class="kv">{{ Number(s.totalQty || 0).toLocaleString() }} 件</div>
        <div class="ks">全院/分院区汇总</div>
      </div>
      <div class="kpi-card warn-card">
        <div class="kl">本年新增耗材（去年未使用）</div>
        <div class="kv bad">{{ s.newItemCount ?? 0 }} 种</div>
        <div class="ks">金额 ¥{{ Math.round((s.newItemAmount || 0) / 10000).toLocaleString() }} 万（占 {{ s.newItemRatio ?? 0 }}%）</div>
      </div>
      <div class="kpi-card">
        <div class="kl">重点监控大类</div>
        <div class="kv amber">C01 / C02 / C03</div>
        <div class="ks">手术器械 · 植入物 · 介入耗材</div>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="activeTab">
        <!-- Tab 1: 全院耗材六大类总览 -->
        <el-tab-pane label="全院耗材分析 (C01-C06六大类)" name="overview">
          <div style="display: grid; grid-template-columns: 1fr 1.2fr; gap: 14px; margin-bottom: 14px">
            <EChartBox title="C01–C06 六大类医用耗材金额结构占比" :option="catPieOpt" height="260px" />
            <EChartBox title="六大类耗材本期 vs 去年同期金额对比(万元)" :option="catBarOpt" height="260px" />
          </div>
          <el-table :data="overview.byCategory" border size="small">
            <el-table-column prop="catCode" label="大类编码" width="90" />
            <el-table-column prop="catName" label="医用耗材分类名称" min-width="220" />
            <el-table-column prop="itemCount" label="在用品规数" width="100" />
            <el-table-column prop="newItemCount" label="本年新增品规" width="110">
              <template #default="{ row }">
                <el-tag v-if="row.newItemCount > 0" type="danger" size="small">+{{ row.newItemCount }} 新增</el-tag>
                <span v-else>0</span>
              </template>
            </el-table-column>
            <el-table-column prop="totalAmount" label="总耗材费用(元)" width="130" sortable />
            <el-table-column prop="ratio" label="金额占比%" width="95" />
            <el-table-column prop="avgPerCase" label="例均耗材费(元)" width="125" sortable />
            <el-table-column prop="yoyPct" label="费用同比%" width="105" sortable>
              <template #default="{ row }">
                <span :style="{ color: row.yoyPct > 15 ? '#dc2626' : '#16a34a', fontWeight: 600 }">
                  {{ row.yoyPct > 0 ? '+' : '' }}{{ row.yoyPct }}%
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="avgQtyPerCase" label="次均数量" width="95" />
            <el-table-column prop="qtyYoyPct" label="数量同比%" width="105" />
          </el-table>
        </el-tab-pane>

        <!-- Tab 2: 科室/诊疗组病种耗材分析报表 -->
        <el-tab-pane label="科室/诊疗组病种耗材报表" name="matrix">
          <div class="toolbar-row">
            <span style="font-size: 12.5px; color: #475569">按「科室 × 诊疗组 × DRG病种」穿透 C01–C06 六类耗材均次费用与标杆偏差</span>
            <el-checkbox-group v-model="matrixCols" size="small">
              <el-checkbox-button value="bench">标杆对比</el-checkbox-button>
              <el-checkbox-button value="c13">C01-C03 高值类</el-checkbox-button>
              <el-checkbox-button value="c46">C04-C06 生物/常规类</el-checkbox-button>
            </el-checkbox-group>
          </div>
          <el-table :data="overview.drgConsumableMatrix" border size="small" max-height="440">
            <el-table-column prop="deptName" label="科室" width="125" fixed />
            <el-table-column prop="medGroupName" label="诊疗组" width="135" fixed show-overflow-tooltip />
            <el-table-column prop="drgCode" label="DRG" width="76" fixed />
            <el-table-column prop="drgName" label="病种名称" min-width="155" show-overflow-tooltip />
            <el-table-column prop="caseCount" label="例数" width="68" sortable />
            <el-table-column v-if="matrixCols.includes('bench')" label="均次耗材与标杆对比">
              <el-table-column prop="avgConsumableFee" label="均次耗材(元)" width="110" sortable />
              <el-table-column prop="stdBenchmark" label="横向标杆(元)" width="108" />
              <el-table-column prop="diffFromBenchmark" label="差额(元)" width="96" sortable>
                <template #default="{ row }">
                  <span :style="{ color: row.diffFromBenchmark > 0 ? '#dc2626' : '#16a34a', fontWeight: 600 }">
                    {{ row.diffFromBenchmark > 0 ? '+' : '' }}{{ row.diffFromBenchmark }}
                  </span>
                </template>
              </el-table-column>
              <el-table-column prop="yoyPct" label="同比%" width="85" />
            </el-table-column>
            <el-table-column v-if="matrixCols.includes('c13')" label="C01-C03 高值手术/植入/介入 (均次元)">
              <el-table-column prop="C01Avg" label="C01手术器械" width="102" />
              <el-table-column prop="C02Avg" label="C02植入材料" width="102" />
              <el-table-column prop="C03Avg" label="C03介入器械" width="102" />
            </el-table-column>
            <el-table-column v-if="matrixCols.includes('c46')" label="C04-C06 生物/口腔/一次性 (均次元)">
              <el-table-column prop="C04Avg" label="C04高分子生物" width="108" />
              <el-table-column prop="C05Avg" label="C05口腔专科" width="100" />
              <el-table-column prop="C06Avg" label="C06其他一次性" width="108" />
            </el-table-column>
            <el-table-column label="控费预警" width="94" fixed="right">
              <template #default="{ row }">
                <el-tag :type="row.warning === '偏高预警' ? 'danger' : 'success'" size="small">{{ row.warning }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 3: 耗材项目明细分析 (TOP排行 + 去年未使用耗材筛查) -->
        <el-tab-pane label="耗材项目明细分析 (TOP排行 / 新增耗材)" name="items">
          <div class="toolbar-row">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
              <span style="font-size: 12px; color: #475569; font-weight: 600">去年没有使用过的耗材：</span>
              <el-radio-group v-model="newFilter" size="small" @change="loadItems">
                <el-radio-button value="all">不剔除（全部）</el-radio-button>
                <el-radio-button value="exclude_new">剔除新增耗材</el-radio-button>
                <el-radio-button value="only_new">仅看本年新增</el-radio-button>
              </el-radio-group>
              <el-select v-model="catCode" size="small" style="width: 175px" @change="loadItems">
                <el-option label="全部 C01-C06 分类" value="all" />
                <el-option v-for="c in overview.byCategory" :key="c.catCode" :label="c.catName" :value="c.catCode" />
              </el-select>
              <el-input v-model="keyword" size="small" placeholder="耗材名称 / 编码 / DRG" style="width: 190px" clearable @keyup.enter="loadItems" />
              <el-button size="small" type="primary" @click="loadItems">查询</el-button>
            </div>
            <el-tag type="info" size="small">共命中 {{ itemsTotal }} 条明细</el-tag>
          </div>
          <el-table :data="itemsList" border size="small" max-height="440">
            <el-table-column prop="rank" label="排名" width="60" align="center" fixed />
            <el-table-column prop="item_code" label="耗材编码" width="115" fixed />
            <el-table-column prop="item_name" label="耗材项目名称" min-width="230" fixed show-overflow-tooltip>
              <template #default="{ row }">
                <span>{{ row.item_name }}</span>
                <el-tag v-if="Number(row.is_new_this_year) === 1" type="danger" size="small" style="margin-left: 6px">本年新增</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="cat_name" label="六大类分类" width="170" show-overflow-tooltip />
            <el-table-column prop="grade" label="级别" width="90" />
            <el-table-column prop="campus_name" label="院区" width="90" />
            <el-table-column prop="dept_name" label="主用科室" width="115" />
            <el-table-column prop="drg_code" label="关联DRG" width="85" />
            <el-table-column prop="unit_price" label="单价(元)" width="92" sortable />
            <el-table-column prop="total_qty" label="总数量" width="82" sortable />
            <el-table-column prop="total_amount" label="总耗材费(元)" width="118" sortable />
            <el-table-column prop="avg_per_case" label="例均费用(元)" width="110" sortable />
            <el-table-column label="金额同比%" width="100">
              <template #default="{ row }">
                <el-tag v-if="row.amtYoy === null" type="danger" size="small">新引入</el-tag>
                <span v-else :style="{ color: row.amtYoy > 15 ? '#dc2626' : '#16a34a', fontWeight: 600 }">
                  {{ row.amtYoy > 0 ? '+' : '' }}{{ row.amtYoy }}%
                </span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api, downloadFile } from '../../api/client';
import { useAuthStore } from '../../stores/auth';
import EChartBox from '../../components/EChartBox.vue';

const auth = useAuthStore();
const depts = computed(() => auth.orgData?.depts || []);
const activeTab = ref('overview');
const campusCode = ref('all');
const deptCode = ref('all');
const catCode = ref('all');
const newFilter = ref('all');
const keyword = ref('');
const matrixCols = ref<string[]>(['bench', 'c13']);

const overview = ref<any>({ summary: {}, byCategory: [], drgConsumableMatrix: [] });
const itemsList = ref<any[]>([]);
const itemsTotal = ref(0);
const s = computed(() => overview.value.summary || {});

async function loadOverview() {
  const resp = await api.get('/api/drg/p0/consumables/overview', {
    params: { campusCode: campusCode.value, deptCode: deptCode.value },
  });
  overview.value = resp.data.data;
}

async function loadItems() {
  const resp = await api.get('/api/drg/p0/consumables/items', {
    params: { campusCode: campusCode.value, deptCode: deptCode.value, catCode: catCode.value, newFilter: newFilter.value, keyword: keyword.value },
  });
  itemsList.value = resp.data.data.list;
  itemsTotal.value = resp.data.data.total;
}

async function reloadAll() {
  await Promise.all([loadOverview(), loadItems()]);
}

function exportExcel() {
  downloadFile(`/api/drg/p0/consumables/export?newFilter=${newFilter.value}`, 'DRG耗材精细化分析.xlsx');
}

const catPieOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { fontSize: 11 } },
  series: [{
    type: 'pie', radius: ['42%', '70%'], center: ['30%', '50%'],
    label: { show: false },
    data: (overview.value.byCategory || []).map((c: any) => ({ name: c.catName, value: c.totalAmount })),
  }],
}));

const catBarOpt = computed(() => {
  const list = overview.value.byCategory || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['本期金额(万)', '去年同期(万)'], top: 0 },
    grid: { left: 48, right: 20, top: 32, bottom: 32 },
    xAxis: { type: 'category', data: list.map((c: any) => c.catCode) },
    yAxis: { type: 'value', name: '万元' },
    series: [
      { name: '本期金额(万)', type: 'bar', data: list.map((c: any) => Math.round(c.totalAmount / 100) / 100), itemStyle: { color: '#2563eb' } },
      { name: '去年同期(万)', type: 'bar', data: list.map((c: any) => Math.round(c.prevAmount / 100) / 100), itemStyle: { color: '#94a3b8' } },
    ],
  };
});

onMounted(async () => {
  if (!auth.orgData) await auth.loadOrgData();
  await reloadAll();
});
</script>

<style scoped>
.kpi-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.kpi-card { background: #fff; border: 1px solid #e2eaf4; border-radius: 10px; padding: 14px 16px; }
.kpi-card.warn-card { background: linear-gradient(135deg, #fff1f2, #fff7ed); border-color: #fecdd3; }
.kl { font-size: 12px; color: #64748b; }
.kv { font-size: 21px; font-weight: 800; color: #0f3b78; margin: 4px 0; }
.kv.bad { color: #dc2626; }
.kv.amber { color: #d97706; }
.ks { font-size: 11.5px; color: #64748b; }
.toolbar-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
</style>
