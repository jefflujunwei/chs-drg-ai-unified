<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>年度重点病种预算管理 &amp; 居保同比分析</h2>
        <p>重点病种年度预算 vs 本期实际 vs 横向参考多维管控、上海扣除国谈新优药双口径、9档均次费用同比分布及居民医保同比专项分析</p>
      </div>
      <div class="page-header-actions">
        <el-radio-group v-model="campusCode" size="small" @change="loadData">
          <el-radio-button value="all">全院</el-radio-button>
          <el-radio-button value="YANGPU">杨浦院区</el-radio-button>
          <el-radio-button value="JIADING">嘉定院区</el-radio-button>
        </el-radio-group>
        <el-switch v-model="excludeNeg" active-text="扣除国谈新优药口径" size="small" @change="loadData" />
        <el-button type="warning" plain size="small" @click="exportExcel">导出重点病种报表</el-button>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card">
        <div class="kl">纳管重点病种条目</div>
        <div class="kv">{{ s.diseaseCount ?? 0 }} 项</div>
        <div class="ks">覆盖总例数 {{ s.totalCases ?? 0 }} 例</div>
      </div>
      <div class="kpi-card">
        <div class="kl">重点病种综合支付率</div>
        <div class="kv" :class="(s.payRate || 0) >= 100 ? 'ok' : 'amber'">{{ s.payRate ?? 100 }}%</div>
        <div class="ks">{{ excludeNeg ? '扣除国谈新优药口径' : '全口径医保支付标准比' }}</div>
      </div>
      <div class="kpi-card">
        <div class="kl">重点病种预计结余</div>
        <div class="kv" :class="(s.totalSurplus || 0) >= 0 ? 'ok' : 'bad'">¥{{ Math.round((s.totalSurplus || 0) / 10000).toLocaleString() }} 万</div>
        <div class="ks">总费用 ¥{{ Math.round((s.totalFee || 0) / 10000).toLocaleString() }} 万</div>
      </div>
      <div class="kpi-card warn-card">
        <div class="kl">超年度预算病种数</div>
        <div class="kv bad">{{ s.overBudgetCount ?? 0 }} 项</div>
        <div class="ks">超预算占比 {{ s.overBudgetRatio ?? 0 }}%</div>
      </div>
      <div class="kpi-card">
        <div class="kl">管控标杆来源</div>
        <div class="kv" style="font-size: 16px">预算 + 横向参考</div>
        <div class="ks">支持行内在线微调年度预算</div>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="activeTab">
        <!-- Tab 1: 年度重点病种预算 + 9档均次费用同比分布 -->
        <el-tab-pane label="年度重点病种预算与9档同比分布" name="budget">
          <div style="display: grid; grid-template-columns: 1.3fr 1fr; gap: 14px; margin-bottom: 14px">
            <EChartBox title="病种均次费用同比9档分布（杨浦院区 vs 嘉定院区）" :option="yoyBucketOpt" height="250px" />
            <el-table :data="data.yoyDistribution" border size="small" max-height="250">
              <el-table-column prop="bucket" label="均次费用同比区间（9档）" min-width="125" />
              <el-table-column prop="yangpuCount" label="杨浦院区" width="82" align="center" />
              <el-table-column prop="jiadingCount" label="嘉定院区" width="82" align="center" />
              <el-table-column prop="totalCount" label="合计" width="68" align="center" />
              <el-table-column prop="ratio" label="占比%" width="78" align="center" />
            </el-table>
          </div>

          <div class="toolbar-row">
            <div style="display: flex; gap: 8px">
              <el-input v-model="keyword" size="small" placeholder="DRG编码 / 病种名称 / 科室" style="width: 220px" clearable @keyup.enter="loadData" />
              <el-button size="small" type="primary" @click="loadData">检索</el-button>
            </div>
            <el-checkbox-group v-model="colGroups" size="small">
              <el-checkbox-button value="budget">预算与横向参考</el-checkbox-button>
              <el-checkbox-button value="struct">药/国谈/耗/检/劳务拆解</el-checkbox-button>
              <el-checkbox-button value="pay">上海双口径支付率</el-checkbox-button>
            </el-checkbox-group>
          </div>

          <el-table :data="data.list" border size="small" max-height="420">
            <el-table-column prop="campus_name" label="院区" width="86" fixed />
            <el-table-column prop="drg_code" label="DRG" width="78" fixed />
            <el-table-column prop="drg_name" label="重点病种名称" min-width="165" fixed show-overflow-tooltip />
            <el-table-column prop="dept_name" label="主力科室" width="110" />
            <el-table-column prop="case_count" label="例数" width="66" sortable />
            <el-table-column v-if="colGroups.includes('budget')" label="年度预算 vs 本期 vs 横向参考">
              <el-table-column prop="budget_avg_fee" label="预算均费" width="95" />
              <el-table-column prop="actual_avg_fee" label="本期均费" width="95" sortable />
              <el-table-column prop="benchmark_avg_fee" label="横向参考" width="95" />
              <el-table-column prop="yoy_pct" label="同比%" width="82" sortable>
                <template #default="{ row }">
                  <span :style="{ color: Number(row.yoy_pct) > 10 ? '#dc2626' : '#16a34a', fontWeight: 600 }">
                    {{ Number(row.yoy_pct) > 0 ? '+' : '' }}{{ row.yoy_pct }}%
                  </span>
                </template>
              </el-table-column>
              <el-table-column prop="over_budget_ratio" label="超预算%" width="88" sortable>
                <template #default="{ row }">
                  <el-tag v-if="Number(row.over_budget_ratio) > 0" type="danger" size="small">+{{ row.over_budget_ratio }}%</el-tag>
                  <el-tag v-else type="success" size="small">达标</el-tag>
                </template>
              </el-table-column>
            </el-table-column>
            <el-table-column v-if="colGroups.includes('struct')" label="例均费用构成拆解(元)">
              <el-table-column prop="actual_drug_fee" label="例均药费" width="88" />
              <el-table-column prop="actual_negotiated_drug_fee" label="例均国谈药" width="95" />
              <el-table-column prop="actual_consumable_fee" label="例均耗材" width="88" />
              <el-table-column prop="actual_exam_fee" label="例均检检" width="88" />
              <el-table-column prop="actual_labor_fee" label="例均劳务" width="88" />
            </el-table-column>
            <el-table-column v-if="colGroups.includes('pay')" label="双口径支付与盈亏">
              <el-table-column prop="pay_rate" label="支付率%" width="85" />
              <el-table-column prop="pay_rate_ex_neg" label="扣国谈支付率%" width="118" />
              <el-table-column label="预计结余(元)" width="110">
                <template #default="{ row }">
                  <span :style="{ color: Number(excludeNeg ? row.surplus_ex_neg : row.surplus) >= 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }">
                    {{ excludeNeg ? row.surplus_ex_neg : row.surplus }}
                  </span>
                </template>
              </el-table-column>
            </el-table-column>
            <el-table-column label="操作" width="96" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openEdit(row)">调整预算</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 2: 居保同比分析 -->
        <el-tab-pane label="居保同比专项分析" name="resident">
          <EChartBox title="城乡居民医保（居保）各科室本期例数 vs 去年同期对比" :option="residentOpt" height="270px" style="margin-bottom: 12px" />
          <el-table :data="data.residentYoy" border size="small">
            <el-table-column prop="deptCode" label="科室编码" width="95" />
            <el-table-column prop="deptName" label="科室名称" min-width="150" />
            <el-table-column prop="curCount" label="本期居保例数" width="115" sortable />
            <el-table-column prop="sharePct" label="例数占比%" width="100" />
            <el-table-column prop="prevCount" label="去年同期例数" width="115" />
            <el-table-column prop="yoyPct" label="数量同比%" width="110" sortable>
              <template #default="{ row }">
                <span :style="{ color: row.yoyPct >= 0 ? '#2563eb' : '#dc2626', fontWeight: 600 }">
                  {{ row.yoyPct > 0 ? '+' : '' }}{{ row.yoyPct }}%
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="avgFee" label="居保次均费用(元)" width="135" />
            <el-table-column prop="curSurplus" label="居保DRG结余(元)" width="135">
              <template #default="{ row }">
                <span :style="{ color: row.curSurplus >= 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }">{{ row.curSurplus }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="editDialog" title="调整年度重点病种预算目标" width="430px">
      <el-form :model="editForm" label-width="120px" size="small">
        <el-form-item label="病种">{{ editForm.drg_code }} {{ editForm.drg_name }}</el-form-item>
        <el-form-item label="年度预算均费(元)"><el-input-number v-model="editForm.budget_avg_fee" :step="500" :min="1000" style="width: 100%" /></el-form-item>
        <el-form-item label="预算例均药费(元)"><el-input-number v-model="editForm.budget_drug_fee" :step="200" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="预算例均耗材(元)"><el-input-number v-model="editForm.budget_consumable_fee" :step="200" :min="0" style="width: 100%" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog = false">取消</el-button>
        <el-button type="primary" @click="saveBudget">保存预算</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { api, downloadFile } from '../../api/client';
import EChartBox from '../../components/EChartBox.vue';

const activeTab = ref('budget');
const campusCode = ref('all');
const excludeNeg = ref(false);
const keyword = ref('');
const colGroups = ref<string[]>(['budget', 'pay']);

const data = ref<any>({ summary: {}, yoyDistribution: [], list: [], residentYoy: [] });
const s = computed(() => data.value.summary || {});

const editDialog = ref(false);
const editForm = reactive({ id: '', drg_code: '', drg_name: '', budget_avg_fee: 0, budget_drug_fee: 0, budget_consumable_fee: 0 });

async function loadData() {
  const resp = await api.get('/api/drg/p0/key-diseases', {
    params: { campusCode: campusCode.value, excludeNeg: excludeNeg.value, keyword: keyword.value },
  });
  data.value = resp.data.data;
}

function openEdit(row: any) {
  Object.assign(editForm, {
    id: row.id,
    drg_code: row.drg_code,
    drg_name: row.drg_name,
    budget_avg_fee: Number(row.budget_avg_fee),
    budget_drug_fee: Number(row.budget_drug_fee),
    budget_consumable_fee: Number(row.budget_consumable_fee),
  });
  editDialog.value = true;
}

async function saveBudget() {
  await api.put(`/api/drg/p0/key-diseases/${editForm.id}`, editForm);
  ElMessage.success('重点病种预算已更新');
  editDialog.value = false;
  await loadData();
}

function exportExcel() {
  downloadFile('/api/drg/p0/key-diseases/export', '年度重点病种预算管理.xlsx');
}

const yoyBucketOpt = computed(() => {
  const list = data.value.yoyDistribution || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['杨浦院区', '嘉定院区'], top: 0 },
    grid: { left: 42, right: 20, top: 32, bottom: 48 },
    xAxis: { type: 'category', data: list.map((x: any) => x.bucket), axisLabel: { rotate: 22, fontSize: 11, interval: 0 } },
    yAxis: { type: 'value', name: '病种数' },
    series: [
      { name: '杨浦院区', type: 'bar', stack: 'camp', data: list.map((x: any) => x.yangpuCount), itemStyle: { color: '#2563eb' } },
      { name: '嘉定院区', type: 'bar', stack: 'camp', data: list.map((x: any) => x.jiadingCount), itemStyle: { color: '#0ea5e9' } },
    ],
  };
});

const residentOpt = computed(() => {
  const list = data.value.residentYoy || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['本期居保例数', '去年同期例数'], top: 0 },
    grid: { left: 48, right: 20, top: 34, bottom: 52 },
    xAxis: { type: 'category', data: list.map((x: any) => x.deptName), axisLabel: { rotate: 22, fontSize: 11, interval: 0 } },
    yAxis: { type: 'value', name: '例数' },
    series: [
      { name: '本期居保例数', type: 'bar', data: list.map((x: any) => x.curCount), itemStyle: { color: '#0284c7' } },
      { name: '去年同期例数', type: 'bar', data: list.map((x: any) => x.prevCount), itemStyle: { color: '#cbd5e1' } },
    ],
  };
});

onMounted(loadData);
</script>

<style scoped>
.kpi-grid-5 { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin-bottom: 12px; }
.kpi-card { background: #fff; border: 1px solid #e2eaf4; border-radius: 10px; padding: 14px 16px; }
.kpi-card.warn-card { background: linear-gradient(135deg, #fff1f2, #fff7ed); border-color: #fecdd3; }
.kl { font-size: 12px; color: #64748b; }
.kv { font-size: 21px; font-weight: 800; color: #0f3b78; margin: 4px 0; }
.kv.ok { color: #16a34a; }
.kv.bad { color: #dc2626; }
.kv.amber { color: #d97706; }
.ks { font-size: 11.5px; color: #64748b; }
.toolbar-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
</style>
