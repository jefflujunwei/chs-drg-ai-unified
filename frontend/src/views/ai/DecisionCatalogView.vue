<template>
  <div class="page-container">
    <div class="page-card" style="margin-bottom: 14px">
      <div class="dec-head">
        <div>
          <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">运营辅助决策 · 三大医保药械原始目录查询</h2>
          <span class="dec-sub">只读原始目录 · 非实时库存 · 非临床建议（预算单列与国谈目录政策对照）</span>
        </div>
        <el-tag type="warning" effect="plain">原始目录 · 仅供运营与医保核对</el-tag>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane :label="`创新药目录 (${counts.innovation})`" name="innovation" />
        <el-tab-pane :label="`新优医用耗材目录 (${counts.consumable})`" name="consumable" />
        <el-tab-pane :label="`国谈药品目录 (${counts.negotiated})`" name="negotiated" />
      </el-tabs>

      <!-- Filters -->
      <el-form :inline="true" :model="filters" size="default" style="margin-top: 6px">
        <el-form-item label="关键词">
          <el-input v-model="filters.keyword" placeholder="模糊检索" clearable style="width: 170px" @keyup.enter="loadList(1)" />
        </el-form-item>
        <el-form-item label="编码">
          <el-input v-model="filters.code" placeholder="目录编码" clearable style="width: 155px" />
        </el-form-item>
        <el-form-item label="名称">
          <el-input v-model="filters.name" placeholder="通用名/产品名" clearable style="width: 165px" />
        </el-form-item>
        <el-form-item label="企业">
          <el-input v-model="filters.enterprise" placeholder="生产企业/持有人" clearable style="width: 165px" />
        </el-form-item>
        <template v-if="activeTab === 'negotiated'">
          <el-form-item label="采购状态">
            <el-select v-model="filters.status" placeholder="全部" clearable style="width: 135px">
              <el-option label="挂网正常采购" value="挂网正常采购" />
              <el-option label="双通道供应" value="双通道供应" />
              <el-option label="集采接续中选" value="集采接续中选" />
              <el-option label="临采备案" value="临采备案" />
            </el-select>
          </el-form-item>
          <el-form-item label="目录原值">
            <el-input v-model="filters.catalogRaw" placeholder="如 2025年国家谈判" clearable style="width: 145px" />
          </el-form-item>
        </template>
        <el-form-item>
          <el-button type="primary" @click="loadList(1)">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>

      <!-- Table 1: Innovation Drugs -->
      <el-table v-if="activeTab === 'innovation'" :data="list" v-loading="loading" size="small" border stripe>
        <el-table-column prop="seq_no" label="序号" width="68" />
        <el-table-column prop="drug_code" label="药品代码" width="130" />
        <el-table-column prop="generic_name" label="通用名" min-width="200" show-overflow-tooltip />
        <el-table-column prop="spec_pack" label="规格包装" min-width="150" show-overflow-tooltip />
        <el-table-column prop="pack_unit" label="包装单位" width="80" />
        <el-table-column prop="manufacturer" label="生产厂家" min-width="190" show-overflow-tooltip />
        <el-table-column prop="effective_date" label="预算单列生效时间" width="130" />
        <el-table-column prop="expire_date" label="预算单列失效时间" width="130" />
        <el-table-column label="操作" width="95" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">查看详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- Table 2: Consumables -->
      <el-table v-else-if="activeTab === 'consumable'" :data="list" v-loading="loading" size="small" border stripe>
        <el-table-column prop="seq_no" label="序号" width="68" />
        <el-table-column prop="yb_code" label="医保耗材分类编码" width="195" />
        <el-table-column prop="product_name" label="产品名称" min-width="230" show-overflow-tooltip />
        <el-table-column prop="approval_no" label="批准文号" width="180" />
        <el-table-column prop="enterprise_name" label="企业名称" min-width="210" show-overflow-tooltip />
        <el-table-column label="操作" width="95" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">查看详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- Table 3: Negotiated Drugs -->
      <el-table v-else :data="list" v-loading="loading" size="small" border stripe>
        <el-table-column prop="unified_code" label="统编代码" width="145" />
        <el-table-column prop="generic_name" label="通用名" min-width="185" show-overflow-tooltip />
        <el-table-column prop="spec_pack" label="规格包装" min-width="145" show-overflow-tooltip />
        <el-table-column prop="pack_unit" label="包装单位" width="80" />
        <el-table-column prop="mah_holder" label="上市药品许可持有人" min-width="185" show-overflow-tooltip />
        <el-table-column prop="rule_basis" label="规则依据" min-width="200" show-overflow-tooltip />
        <el-table-column prop="purchase_status" label="采购状态" width="115">
          <template #default="{ row }">
            <el-tag size="small" :type="row.purchase_status === '双通道供应' ? 'warning' : 'success'">
              {{ row.purchase_status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="95" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row)">查看详情</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div style="margin-top: 14px; display: flex; justify-content: flex-end; padding-right: 64px">
        <el-pagination
          v-model:current-page="page"
          :page-size="15"
          :total="total"
          layout="total, prev, pager, next, jumper"
          background
          @current-change="loadList"
        />
      </div>
    </div>

    <!-- Detail Modal -->
    <el-dialog v-model="detailOpen" :title="detailTitle" width="600px">
      <el-alert
        title="以下为目录原始字段，不代表实时可采购或临床可用。"
        type="warning"
        :closable="false"
        show-icon
        style="margin-bottom: 14px"
      />
      <el-descriptions :column="1" border size="small" v-if="detailRow">
        <el-descriptions-item v-for="f in detailFields" :key="f.label" :label="f.label">
          {{ detailRow[f.key] || '—' }}
        </el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <el-button @click="copyDetail">复制原始字段</el-button>
        <el-button type="primary" @click="detailOpen = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import request from '@/api/request';

const activeTab = ref<'innovation' | 'consumable' | 'negotiated'>('innovation');
const counts = reactive({ innovation: 745, consumable: 677, negotiated: 761 });
const loading = ref(false);
const list = ref<any[]>([]);
const total = ref(0);
const page = ref(1);

const filters = reactive({
  keyword: '',
  code: '',
  name: '',
  enterprise: '',
  status: '',
  catalogRaw: '',
});

const detailOpen = ref(false);
const detailRow = ref<any>(null);

const detailTitle = computed(() => {
  if (activeTab.value === 'innovation') return '创新药目录详情';
  if (activeTab.value === 'consumable') return '新优医用耗材目录详情';
  return '国谈药品目录详情';
});

const detailFields = computed(() => {
  if (activeTab.value === 'innovation') {
    return [
      { label: '序号', key: 'seq_no' },
      { label: '药品代码', key: 'drug_code' },
      { label: '通用名', key: 'generic_name' },
      { label: '规格包装', key: 'spec_pack' },
      { label: '包装单位', key: 'pack_unit' },
      { label: '生产厂家', key: 'manufacturer' },
      { label: '预算单列生效时间', key: 'effective_date' },
      { label: '预算单列失效时间', key: 'expire_date' },
    ];
  }
  if (activeTab.value === 'consumable') {
    return [
      { label: '序号', key: 'seq_no' },
      { label: '医保耗材分类编码', key: 'yb_code' },
      { label: '产品名称', key: 'product_name' },
      { label: '批准文号', key: 'approval_no' },
      { label: '企业名称', key: 'enterprise_name' },
    ];
  }
  return [
    { label: '统编代码', key: 'unified_code' },
    { label: '通用名', key: 'generic_name' },
    { label: '规格包装', key: 'spec_pack' },
    { label: '包装单位', key: 'pack_unit' },
    { label: '上市药品许可持有人', key: 'mah_holder' },
    { label: '规则依据', key: 'rule_basis' },
    { label: '采购状态', key: 'purchase_status' },
    { label: '目录原值', key: 'catalog_raw' },
  ];
});

async function loadSummary() {
  const res: any = await request.get('/contest/decision/summary');
  Object.assign(counts, res.data || {});
}

async function loadList(p = 1) {
  page.value = p;
  loading.value = true;
  try {
    const res: any = await request.get(`/contest/decision/${activeTab.value}`, {
      params: { ...filters, page: p, pageSize: 15 },
    });
    list.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } finally {
    loading.value = false;
  }
}

function onTabChange() {
  loadList(1);
}

function reset() {
  filters.keyword = '';
  filters.code = '';
  filters.name = '';
  filters.enterprise = '';
  filters.status = '';
  filters.catalogRaw = '';
  loadList(1);
}

function openDetail(row: any) {
  detailRow.value = row;
  detailOpen.value = true;
}

async function copyDetail() {
  if (!detailRow.value) return;
  const text = detailFields.value.map((f) => `${f.label}: ${detailRow.value[f.key] ?? ''}`).join('\n');
  await navigator.clipboard?.writeText(text);
  ElMessage.success('已复制原始目录字段');
}

onMounted(async () => {
  await loadSummary();
  await loadList(1);
});
</script>

<style scoped>
.dec-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.dec-sub {
  font-size: 12.5px;
  color: #64748b;
}
</style>
