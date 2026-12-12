<template>
  <div class="page-wrap">
    <!-- Sticky Campus & Policy Filter Header -->
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>DRG 全成本核算与分组器管理</h2>
        <p>医院 10 大全成本要素收益测算、DRG 收入端 × 成本端双维四象限矩阵、以及 MDC / ADRG / DRG / ICD 分组器目录与在线测试引擎</p>
      </div>
      <div class="page-header-actions">
        <el-radio-group v-model="campusCode" size="small" @change="loadCost">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-select v-model="insutype" size="small" style="width: 112px" @change="loadCost">
          <el-option label="全险种" value="all" />
          <el-option label="职工医保" value="310" />
          <el-option label="居民医保" value="390" />
        </el-select>
        <el-switch v-model="includeSubsidy" active-text="含财政基本拨款" size="small" @change="loadCost" />
        <el-button type="warning" plain size="small" @click="exportCost">导出成本明细</el-button>
      </div>
    </div>

    <!-- Summary KPI Cards -->
    <div class="kpi-grid-5">
      <div class="kpi-card">
        <div class="kl">成本收益率</div>
        <div class="kv" :class="(s.costProfitRate || 0) >= 0 ? 'ok' : 'bad'">{{ s.costProfitRate ?? 0 }}%</div>
        <div class="ks">全成本净收益 ¥{{ Math.round((s.totalCostProfit || 0) / 10000).toLocaleString() }} 万</div>
      </div>
      <div class="kpi-card">
        <div class="kl">DRG 病种收入</div>
        <div class="kv">¥{{ Math.round((s.totalDrgIncome || 0) / 10000).toLocaleString() }} 万</div>
        <div class="ks">医保结算盈亏 ¥{{ Math.round((s.totalIncomeSurplus || 0) / 10000).toLocaleString() }} 万</div>
      </div>
      <div class="kpi-card">
        <div class="kl">医院全成本合计</div>
        <div class="kv amber">¥{{ Math.round((s.totalFullCost || 0) / 10000).toLocaleString() }} 万</div>
        <div class="ks">例均全成本 ¥{{ Number(s.costPerCase || 0).toLocaleString() }}</div>
      </div>
      <div class="kpi-card">
        <div class="kl">每权重全成本</div>
        <div class="kv">¥{{ Number(s.costPerRw || 0).toLocaleString() }}</div>
        <div class="ks">总例数 {{ s.totalCases ?? 0 }} · CMI {{ s.cmi ?? 0 }}</div>
      </div>
      <div class="kpi-card warn-card">
        <div class="kl">隐性亏本 / 双亏病组</div>
        <div class="kv bad">{{ s.hiddenLossDrgCount ?? 0 }} / {{ s.dualLossDrgCount ?? 0 }} 组</div>
        <div class="ks">识别“医保盈但成本亏”风险</div>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="activeTab">
        <!-- Tab 1: 全院成本收益测算与构成 -->
        <el-tab-pane label="全院/科室成本收益测算" name="overview">
          <div style="display: grid; grid-template-columns: 1.25fr 1fr; gap: 14px; margin-bottom: 14px">
            <EChartBox title="月度 DRG 收入 vs 全成本及成本收益率趋势" :option="monthlyOpt" height="275px" />
            <EChartBox title="医院 10 大全成本要素构成占比（人力/耗材/药/折旧/风险基金）" :option="structureOpt" height="275px" />
          </div>
          <div class="toolbar-row">
            <el-radio-group v-model="aggDim" size="small">
              <el-radio-button value="dept">按科室汇总</el-radio-button>
              <el-radio-button value="medGroup">按诊疗组汇总</el-radio-button>
              <el-radio-button value="drg">按 DRG 病组汇总</el-radio-button>
            </el-radio-group>
            <el-checkbox-group v-model="colGroups" size="small">
              <el-checkbox-button value="income">医保收入端</el-checkbox-button>
              <el-checkbox-button value="direct">直接成本(人力/药/耗材)</el-checkbox-button>
              <el-checkbox-button value="indirect">间接成本(折旧/摊销/风险)</el-checkbox-button>
            </el-checkbox-group>
          </div>
          <el-table :data="activeAggRows" border size="small" max-height="420">
            <el-table-column prop="code" label="编码" width="90" fixed />
            <el-table-column prop="name" label="名称" min-width="155" fixed show-overflow-tooltip />
            <el-table-column prop="caseCount" label="病例数" width="76" sortable />
            <el-table-column prop="cmi" label="CMI" width="72" sortable />
            <el-table-column v-if="colGroups.includes('income')" label="医保收入端">
              <el-table-column prop="drgIncome" label="DRG收入(元)" width="112" sortable />
              <el-table-column prop="incomeSurplus" label="医保结算盈亏" width="110" sortable>
                <template #default="{ row }">
                  <span :style="{ color: row.incomeSurplus >= 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }">{{ row.incomeSurplus }}</span>
                </template>
              </el-table-column>
            </el-table-column>
            <el-table-column v-if="colGroups.includes('direct')" label="医院直接成本要素">
              <el-table-column prop="personnelCost" label="人员经费" width="100" />
              <el-table-column prop="drugCost" label="常规药品" width="98" />
              <el-table-column prop="singleListDrugCost" label="单列/国谈药" width="102" />
              <el-table-column prop="chargeableConsCost" label="可收费耗材" width="102" />
              <el-table-column prop="nonChargeableConsCost" label="不可收费耗材" width="108" />
            </el-table-column>
            <el-table-column v-if="colGroups.includes('indirect')" label="间接成本与折旧">
              <el-table-column prop="depreciationCost" label="固资折旧" width="96" />
              <el-table-column prop="intangibleAmortCost" label="无形摊销" width="92" />
              <el-table-column prop="riskFundCost" label="风险基金" width="92" />
              <el-table-column prop="fiscalSubsidy" label="财政补助" width="92" />
            </el-table-column>
            <el-table-column prop="totalFullCost" label="全成本合计" width="112" sortable />
            <el-table-column prop="costProfit" label="全成本盈亏" width="110" sortable fixed="right">
              <template #default="{ row }">
                <span :style="{ color: row.costProfit >= 0 ? '#16a34a' : '#dc2626', fontWeight: 700 }">{{ row.costProfit }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="costProfitRate" label="收益率%" width="88" fixed="right" />
          </el-table>
        </el-tab-pane>

        <!-- Tab 2: DRG 收入端 × 成本端双维四象限 -->
        <el-tab-pane label="收入端 × 成本端双维四象限" name="quadrant">
          <div class="toolbar-row">
            <el-radio-group v-model="quadDim" size="small">
              <el-radio-button value="drg">DRG 病组双维象限</el-radio-button>
              <el-radio-button value="dept">科室双维象限</el-radio-button>
            </el-radio-group>
            <el-tag type="warning" effect="light">X轴：医保收入端盈亏(万元) | Y轴：医院全成本端盈亏(万元) · 支持滚轮/滑块缩放</el-tag>
          </div>
          <EChartBox title="DRG 收入端及全成本端双维盈亏四象限矩阵（含 dataZoom 缩放）" :option="quadrantOpt" height="360px" style="margin-bottom: 12px" />
          <el-table :data="quadRows" border size="small">
            <el-table-column prop="code" label="编码" width="95" />
            <el-table-column prop="name" label="名称" min-width="180" />
            <el-table-column prop="caseCount" label="病例数" width="80" />
            <el-table-column prop="incomeSurplusWan" label="医保收入端盈亏(万)" width="145" sortable />
            <el-table-column prop="costProfitWan" label="医院成本端盈亏(万)" width="145" sortable />
            <el-table-column prop="costProfitRate" label="成本收益率%" width="110" />
            <el-table-column label="双维象限定位" min-width="200">
              <template #default="{ row }">
                <el-tag
                  size="small"
                  :type="row.quadrant.includes('双盈') ? 'success' : row.quadrant.includes('隐性') ? 'warning' : row.quadrant.includes('控本') ? 'primary' : 'danger'"
                >
                  {{ row.quadrant }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 3: DRG 分组器目录后台维护 -->
        <el-tab-pane label="DRG 分组器目录维护 (MDC/ADRG/DRG/ICD)" name="catalog">
          <div class="toolbar-row">
            <el-radio-group v-model="catTab" size="small" @change="loadCatalog">
              <el-radio-button value="drg">DRG 分组目录</el-radio-button>
              <el-radio-button value="mdc">MDC 主诊大类</el-radio-button>
              <el-radio-button value="adrg">ADRG 核心组</el-radio-button>
              <el-radio-button value="icd10">ICD-10 诊断库</el-radio-button>
              <el-radio-button value="icd9">ICD-9 手术操作库</el-radio-button>
            </el-radio-group>
            <div style="display: flex; gap: 8px">
              <el-input v-model="catQ" size="small" placeholder="编码 / 名称检索" style="width: 210px" clearable @keyup.enter="loadCatalog" />
              <el-button size="small" type="primary" @click="loadCatalog">检索</el-button>
              <el-button v-if="catTab === 'drg'" size="small" type="success" @click="drgDialog = true">+ 新增/维护 DRG</el-button>
            </div>
          </div>
          <el-table :data="catalogRows" border size="small" max-height="440">
            <template v-if="catTab === 'drg'">
              <el-table-column prop="drg_code" label="DRG编码" width="100" />
              <el-table-column prop="drg_name" label="DRG名称" min-width="220" />
              <el-table-column prop="mdc_code" label="MDC" width="90" />
              <el-table-column prop="adrg_code" label="ADRG" width="90" />
              <el-table-column prop="group_type" label="组别" width="95" />
              <el-table-column prop="rw" label="权重RW" width="90" sortable />
              <el-table-column prop="std_fee" label="支付标准(元)" width="115" sortable />
              <el-table-column prop="std_days" label="标准住院日" width="95" />
              <el-table-column prop="cc_type" label="CC/MCC" width="90" />
            </template>
            <template v-else-if="catTab === 'mdc'">
              <el-table-column prop="mdc_code" label="MDC编码" width="110" />
              <el-table-column prop="mdc_name" label="MDC名称" min-width="240" />
              <el-table-column prop="drgCount" label="下辖DRG数" width="110" />
              <el-table-column prop="avgRw" label="平均RW" width="110" />
              <el-table-column prop="avgStdFee" label="平均支付标准(元)" width="145" />
            </template>
            <template v-else-if="catTab === 'adrg'">
              <el-table-column prop="adrg_code" label="ADRG编码" width="110" />
              <el-table-column prop="mdc_code" label="所属MDC" width="100" />
              <el-table-column prop="mdc_name" label="MDC名称" min-width="220" />
              <el-table-column prop="group_type" label="类型" width="100" />
              <el-table-column prop="drgCount" label="细分DRG数" width="105" />
              <el-table-column label="RW区间" width="130">
                <template #default="{ row }">{{ row.minRw }} ~ {{ row.maxRw }}</template>
              </el-table-column>
            </template>
            <template v-else-if="catTab === 'icd10'">
              <el-table-column prop="code" label="ICD-10编码" width="120" />
              <el-table-column prop="name" label="诊断名称" min-width="240" />
              <el-table-column prop="cc_level" label="CC/MCC标志" width="110" />
              <el-table-column prop="mdc_code" label="MDC提示" width="100" />
              <el-table-column prop="adrg_hint" label="ADRG提示" width="100" />
            </template>
            <template v-else>
              <el-table-column prop="code" label="ICD-9编码" width="120" />
              <el-table-column prop="name" label="手术操作名称" min-width="260" />
              <el-table-column prop="surgery_level" label="手术分级" width="100" />
              <el-table-column prop="mdc_code" label="MDC提示" width="100" />
              <el-table-column prop="adrg_hint" label="ADRG提示" width="100" />
            </template>
          </el-table>
        </el-tab-pane>

        <!-- Tab 4: DRG 分组处理引擎测试器 -->
        <el-tab-pane label="DRG 分组处理引擎在线测试" name="engine">
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px">
            <div class="sub-box">
              <h4 style="margin-top: 0">病例入组测试参数（对标正式平台分组测试器）</h4>
              <el-form :model="testForm" label-width="115px" size="small">
                <el-form-item label="主要诊断编码" required>
                  <el-input v-model="testForm.mainDiagCode" placeholder="如 C22.000 / K80.000 / I21.400" />
                </el-form-item>
                <el-form-item label="其他诊断编码">
                  <el-input v-model="testForm.otherDiagCodes" placeholder="逗号分隔，如 K72.900, E11.900" />
                </el-form-item>
                <el-form-item label="主要手术编码">
                  <el-input v-model="testForm.mainOperCode" placeholder="如 50.2200 / 51.2300（内科留空）" />
                </el-form-item>
                <el-form-item label="其他手术编码">
                  <el-input v-model="testForm.otherOperCodes" placeholder="可选，如 00.3901" />
                </el-form-item>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">
                  <el-form-item label="实际住院天数"><el-input-number v-model="testForm.actIptDays" :min="1" :max="120" style="width: 100%" /></el-form-item>
                  <el-form-item label="住院总费用(元)"><el-input-number v-model="testForm.totalFee" :min="500" :step="1000" style="width: 100%" /></el-form-item>
                  <el-form-item label="患者年龄"><el-input-number v-model="testForm.age" :min="0" :max="110" style="width: 100%" /></el-form-item>
                  <el-form-item label="离院方式">
                    <el-select v-model="testForm.dscgWay" style="width: 100%">
                      <el-option label="1-医嘱离院" value="1" />
                      <el-option label="2-医嘱转院" value="2" />
                      <el-option label="5-死亡" value="5" />
                    </el-select>
                  </el-form-item>
                </div>
                <el-form-item>
                  <el-button type="primary" :loading="testing" @click="runGrouperTest">提交分组测算</el-button>
                  <el-button plain @click="fillTestPreset('liver')">示例：肝癌切除+MCC</el-button>
                  <el-button plain @click="fillTestPreset('longstay')">示例：超60天不适用</el-button>
                </el-form-item>
              </el-form>
            </div>

            <div class="sub-box">
              <h4 style="margin-top: 0">分组引擎实时判定结果</h4>
              <el-empty v-if="!testRes" description="填写诊断与手术编码后点击「提交分组测算」" :image-size="70" />
              <div v-else>
                <el-alert v-if="testRes.inapplicableAlert" :title="testRes.inapplicableAlert" type="warning" show-icon :closable="false" style="margin-bottom: 10px" />
                <el-descriptions :column="2" border size="small">
                  <el-descriptions-item label="命中 DRG 编码">
                    <el-tag type="primary" effect="dark">{{ testRes.drgCode || '未入组' }}</el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="DRG 分组名称">{{ testRes.drgName }}</el-descriptions-item>
                  <el-descriptions-item label="MDC / ADRG">{{ testRes.mdcCode }} / {{ testRes.adrgCode }}</el-descriptions-item>
                  <el-descriptions-item label="CC/MCC 级别">
                    <el-tag size="small" :type="testRes.ccLevel === 'MCC' ? 'danger' : testRes.ccLevel === 'CC' ? 'warning' : 'info'">{{ testRes.ccLevel }}</el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="权重 RW"><strong>{{ testRes.rw }}</strong></el-descriptions-item>
                  <el-descriptions-item label="DRG 支付标准">¥{{ Number(testRes.drgPayAmt).toLocaleString() }}</el-descriptions-item>
                  <el-descriptions-item label="病例倍率类型">{{ testRes.caseType }} (倍率 {{ testRes.feeRatio }})</el-descriptions-item>
                  <el-descriptions-item label="预计医保盈亏">
                    <strong :style="{ color: testRes.surplusAmt >= 0 ? '#16a34a' : '#dc2626' }">¥{{ Number(testRes.surplusAmt).toLocaleString() }}</strong>
                  </el-descriptions-item>
                </el-descriptions>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="drgDialog" title="新增 / 维护 DRG 分组目录" width="480px">
      <el-form :model="drgForm" label-width="100px" size="small">
        <el-form-item label="DRG 编码" required><el-input v-model="drgForm.drg_code" placeholder="如 HB19" /></el-form-item>
        <el-form-item label="DRG 名称" required><el-input v-model="drgForm.drg_name" placeholder="分组名称" /></el-form-item>
        <el-form-item label="所属 MDC"><el-input v-model="drgForm.mdc_code" /></el-form-item>
        <el-form-item label="核心 ADRG"><el-input v-model="drgForm.adrg_code" /></el-form-item>
        <el-form-item label="权重 RW"><el-input-number v-model="drgForm.rw" :step="0.1" :min="0.1" /></el-form-item>
        <el-form-item label="支付标准(元)"><el-input-number v-model="drgForm.std_fee" :step="1000" :min="1000" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="drgDialog = false">取消</el-button>
        <el-button type="primary" @click="saveDrg">保存目录</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { api, downloadFile } from '../../api/client';
import EChartBox from '../../components/EChartBox.vue';

const activeTab = ref('overview');
const campusCode = ref('all');
const insutype = ref('all');
const includeSubsidy = ref(false);
const aggDim = ref<'dept' | 'medGroup' | 'drg'>('dept');
const colGroups = ref<string[]>(['income', 'direct']);
const quadDim = ref<'drg' | 'dept'>('drg');

const costData = ref<any>({ summary: {}, costStructure: [], monthlyTrend: [], byDept: [], byMedGroup: [], byDrg: [] });
const s = computed(() => costData.value.summary || {});

const activeAggRows = computed(() => {
  if (aggDim.value === 'medGroup') return costData.value.byMedGroup || [];
  if (aggDim.value === 'drg') return costData.value.byDrg || [];
  return costData.value.byDept || [];
});
const quadRows = computed(() => (quadDim.value === 'dept' ? costData.value.byDept || [] : costData.value.byDrg || []));

const catTab = ref('drg');
const catQ = ref('');
const catalogRows = ref<any[]>([]);
const drgDialog = ref(false);
const drgForm = reactive({ drg_code: '', drg_name: '', mdc_code: 'MDCH', adrg_code: 'HB1', rw: 2.1, std_fee: 28000 });

const testForm = reactive({ mainDiagCode: 'C22.000', otherDiagCodes: 'K72.900', mainOperCode: '50.2200', otherOperCodes: '00.3901', actIptDays: 11, totalFee: 49500, age: 62, dscgWay: '1' });
const testing = ref(false);
const testRes = ref<any>(null);

async function loadCost() {
  const resp = await api.get('/api/drg/p0/cost/overview', {
    params: { campusCode: campusCode.value, insutype: insutype.value, includeSubsidy: includeSubsidy.value },
  });
  costData.value = resp.data.data;
}

async function loadCatalog() {
  const resp = await api.get('/api/drg/p0/grouper/catalog', { params: { tab: catTab.value, q: catQ.value } });
  catalogRows.value = resp.data.data;
}

async function saveDrg() {
  await api.post('/api/drg/p0/grouper/drg', drgForm);
  ElMessage.success('DRG 目录已保存');
  drgDialog.value = false;
  await loadCatalog();
}

async function runGrouperTest() {
  testing.value = true;
  try {
    const resp = await api.post('/api/drg/p0/grouper/test', testForm);
    testRes.value = resp.data.data;
  } finally {
    testing.value = false;
  }
}

function fillTestPreset(kind: 'liver' | 'longstay') {
  if (kind === 'liver') {
    Object.assign(testForm, { mainDiagCode: 'C22.000', otherDiagCodes: 'K72.900', mainOperCode: '50.2200', otherOperCodes: '00.3901', actIptDays: 11, totalFee: 49500, age: 62, dscgWay: '1' });
  } else {
    Object.assign(testForm, { mainDiagCode: 'A41.900', otherDiagCodes: 'J96.000', mainOperCode: '96.7200', otherOperCodes: '', actIptDays: 68, totalFee: 172000, age: 74, dscgWay: '1' });
  }
  runGrouperTest();
}

function exportCost() {
  downloadFile('/api/drg/p0/cost/export', 'DRG全成本核算明细表.xlsx');
}

const monthlyOpt = computed(() => {
  const m = costData.value.monthlyTrend || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['DRG收入(万)', '全成本(万)', '成本收益率%'], top: 0 },
    grid: { left: 52, right: 48, top: 34, bottom: 26 },
    xAxis: { type: 'category', data: m.map((x: any) => x.month.slice(5) + '月') },
    yAxis: [
      { type: 'value', name: '万元' },
      { type: 'value', name: '%' },
    ],
    series: [
      { name: 'DRG收入(万)', type: 'bar', data: m.map((x: any) => Math.round(x.drgIncome / 100) / 100), itemStyle: { color: '#2563eb' } },
      { name: '全成本(万)', type: 'bar', data: m.map((x: any) => Math.round(x.fullCost / 100) / 100), itemStyle: { color: '#f59e0b' } },
      { name: '成本收益率%', type: 'line', yAxisIndex: 1, smooth: true, data: m.map((x: any) => x.costProfitRate), itemStyle: { color: '#10b981' } },
    ],
  };
});

const structureOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: ¥{c} ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { fontSize: 11 } },
  series: [{
    type: 'pie', radius: ['42%', '70%'], center: ['32%', '50%'],
    label: { show: false },
    data: (costData.value.costStructure || []).slice(0, 7).map((x: any) => ({ name: x.name, value: x.amount })),
  }],
}));

const quadrantOpt = computed(() => {
  const pts = quadRows.value.map((r: any) => ({
    name: `${r.code} ${r.name}`,
    value: [r.incomeSurplusWan, r.costProfitWan, r.caseCount, r.quadrant],
    itemStyle: {
      color: r.quadrant.includes('双盈') ? '#16a34a' : r.quadrant.includes('隐性') ? '#f59e0b' : r.quadrant.includes('控本') ? '#2563eb' : '#ef4444',
    },
  }));
  return {
    tooltip: {
      formatter: (p: any) => `<b>${p.data.name}</b><br/>医保收入端盈亏：${p.data.value[0]} 万<br/>医院成本端盈亏：${p.data.value[1]} 万<br/>病例数：${p.data.value[2]}<br/>定位：${p.data.value[3]}`,
    },
    grid: { left: 62, right: 32, top: 28, bottom: 52 },
    dataZoom: [{ type: 'slider', xAxisIndex: 0, height: 16, bottom: 6 }, { type: 'inside' }],
    xAxis: { type: 'value', name: '医保收入端盈亏(万)', splitLine: { lineStyle: { type: 'dashed' } } },
    yAxis: { type: 'value', name: '医院成本端盈亏(万)', splitLine: { lineStyle: { type: 'dashed' } } },
    series: [{
      type: 'scatter',
      symbolSize: (v: any) => Math.max(12, Math.min(34, Math.sqrt(v[2] || 10) * 3.2)),
      label: { show: true, position: 'top', formatter: (p: any) => p.data.name.split(' ')[0], fontSize: 11 },
      markLine: { silent: true, lineStyle: { color: '#64748b', type: 'dashed' }, data: [{ xAxis: 0 }, { yAxis: 0 }] },
      data: pts,
    }],
  };
});

onMounted(async () => {
  await Promise.all([loadCost(), loadCatalog()]);
  await runGrouperTest();
});
</script>

<style scoped>
.kpi-grid-5 {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.kpi-card {
  background: #fff;
  border: 1px solid #e2eaf4;
  border-radius: 10px;
  padding: 14px 16px;
}
.kpi-card.warn-card {
  background: linear-gradient(135deg, #fff7ed, #fef2f2);
  border-color: #fed7aa;
}
.kl { font-size: 12px; color: #64748b; }
.kv { font-size: 22px; font-weight: 800; color: #0f3b78; margin: 4px 0; }
.kv.ok { color: #16a34a; }
.kv.bad { color: #dc2626; }
.kv.amber { color: #d97706; }
.ks { font-size: 11.5px; color: #64748b; }
.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.sub-box {
  background: #f8fbff;
  border: 1px solid #dbeafe;
  border-radius: 10px;
  padding: 16px;
}
</style>
