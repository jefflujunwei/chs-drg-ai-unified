<template>
  <div class="page-container">
    <!-- Dark Teal Hero Banner -->
    <div class="emr-hero">
      <div class="hero-left">
        <div class="hero-kicker">ELECTRONIC MEDICAL RECORD ARCHIVE</div>
        <h1>电子病历档案库 / 病历检索</h1>
        <p>{{ appStore.branding.hospitalName }} · 共归档 <strong>{{ total }}</strong> 份脱敏结构化住院病历</p>
      </div>
      <div class="hero-right">
        <el-button type="primary" @click="router.push('/contest/cases/DZBL-7')">
          快速打开典型病例 DZBL-7
        </el-button>
      </div>
    </div>

    <!-- 4-Field Search Bar -->
    <div class="page-card filter-card">
      <el-form :inline="true" :model="filters" size="default" class="filter-form">
        <el-form-item label="患者或就诊标识">
          <el-input
            v-model="filters.keyword"
            placeholder="病例号 / 住院号 / 结算号 / 医师"
            clearable
            style="width: 210px"
            @keyup.enter="searchCases"
          />
        </el-form-item>
        <el-form-item label="诊断编码或名称">
          <el-input
            v-model="filters.diag"
            placeholder="如 I63.502 / 脑梗死"
            clearable
            style="width: 190px"
            @keyup.enter="searchCases"
          />
        </el-form-item>
        <el-form-item label="科室">
          <el-select v-model="filters.dept" placeholder="全部科室" clearable style="width: 165px">
            <el-option v-for="d in deptOptions" :key="d" :label="d" :value="d" />
          </el-select>
        </el-form-item>
        <el-form-item label="医疗类别">
          <el-select v-model="filters.medType" placeholder="全部类别" clearable style="width: 165px">
            <el-option
              v-for="m in medTypeOptions"
              :key="m.med_type_code"
              :label="m.med_type_name"
              :value="m.med_type_code"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchCases">检索</el-button>
          <el-button @click="resetFilters">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 2-Column Case Card Grid -->
    <div v-loading="loading" class="case-grid">
      <article
        v-for="c in list"
        :key="c.case_id"
        class="case-card"
        @click="router.push(`/contest/cases/${c.case_id}`)"
      >
        <div class="cc-top">
          <div class="cc-patient">
            <span class="cc-id">{{ c.case_id }}</span>
            <strong>{{ c.patient_name_masked }}</strong>
            <span class="cc-meta">{{ c.gender }} · {{ c.age }}岁</span>
            <el-tag size="small" type="info" effect="plain">{{ c.med_type_name }}</el-tag>
          </div>
          <el-tag size="small" :type="c.audit_status === 'REPORT_READY' ? 'success' : 'warning'">
            {{ c.audit_status === 'REPORT_READY' ? '报告已生成' : '待审核' }}
          </el-tag>
        </div>

        <div class="cc-diag">
          <el-tag size="small" type="primary" effect="dark">{{ c.primary_diag_code }}</el-tag>
          <span class="cc-diag-name">{{ c.primary_diag_name }}</span>
          <el-tag size="small" type="success" effect="plain" style="margin-left: auto">
            DRG {{ c.drg_code }} (权重 {{ c.drg_weight }})
          </el-tag>
        </div>

        <div class="cc-info-grid">
          <div><span>科室：</span>{{ c.dept_name }}</div>
          <div><span>主管医师：</span>{{ c.attending_doctor }}</div>
          <div><span>住院天数：</span><strong>{{ c.los_days }}天</strong></div>
          <div><span>总费用：</span><strong class="fee-val">¥{{ Number(c.total_fee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong></div>
          <div><span>住院号：</span>{{ c.inp_no }}</div>
          <div><span>结算号：</span>{{ c.setl_no }}</div>
        </div>

        <div class="cc-foot" @click.stop>
          <span class="hosp-txt">{{ c.hospital_name }}</span>
          <div class="cc-actions">
            <el-button link type="primary" size="small" @click="router.push(`/contest/cases/${c.case_id}`)">
              进入病历工作台
            </el-button>
            <el-button link type="warning" size="small" @click="router.push(`/contest/cases/${c.case_id}/audit`)">
              AI审核
            </el-button>
            <el-button link type="success" size="small" @click="router.push({ path: '/contest/pre-grouping', query: { caseId: c.case_id } })">
              预分组
            </el-button>
          </div>
        </div>
      </article>
    </div>

    <!-- Pagination -->
    <div class="pager-bar">
      <el-pagination
        v-model:current-page="page"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 40]"
        layout="total, sizes, prev, pager, next, jumper"
        background
        @change="loadCases"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import request from '@/api/request';
import { useAppStore } from '@/stores/app';

const router = useRouter();
const appStore = useAppStore();
const loading = ref(false);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);
const list = ref<any[]>([]);
const deptOptions = ref<string[]>([]);
const medTypeOptions = ref<any[]>([]);

const filters = reactive({
  keyword: '',
  diag: '',
  dept: '',
  medType: '',
});

async function loadCases() {
  loading.value = true;
  try {
    const res: any = await request.get('/contest/cases', {
      params: { ...filters, page: page.value, pageSize: pageSize.value },
    });
    total.value = res.data?.total || 0;
    list.value = res.data?.list || [];
    deptOptions.value = res.data?.filterOptions?.depts || [];
    medTypeOptions.value = res.data?.filterOptions?.medTypes || [];
  } finally {
    loading.value = false;
  }
}

function searchCases() {
  page.value = 1;
  loadCases();
}

function resetFilters() {
  filters.keyword = '';
  filters.diag = '';
  filters.dept = '';
  filters.medType = '';
  page.value = 1;
  loadCases();
}

onMounted(() => loadCases());
</script>

<style scoped>
.emr-hero {
  background: linear-gradient(120deg, #0b3b49 0%, #0f5f6e 55%, #115e59 100%);
  color: #ffffff;
  border-radius: 14px;
  padding: 22px 26px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.hero-kicker {
  font-size: 11px;
  letter-spacing: 1.2px;
  color: #99f6e4;
  font-weight: 700;
}
.emr-hero h1 {
  margin: 4px 0 6px;
  font-size: 21px;
}
.emr-hero p {
  margin: 0;
  font-size: 13px;
  color: #ccfbf1;
}

.filter-card {
  margin-bottom: 16px;
  padding-bottom: 2px;
}

.case-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}

.case-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 15px 18px;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
}
.case-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 8px 22px rgba(21, 101, 192, 0.09);
  transform: translateY(-2px);
}

.cc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.cc-patient {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cc-id {
  font-family: Consolas, monospace;
  font-weight: 700;
  font-size: 13px;
  color: #0f766e;
  background: #ecfdf5;
  padding: 2px 8px;
  border-radius: 6px;
}
.cc-meta {
  font-size: 13px;
  color: #64748b;
}

.cc-diag {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f8fbff;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.cc-diag-name {
  font-weight: 600;
  font-size: 13.5px;
  color: #0f3b78;
}

.cc-info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px 12px;
  font-size: 12.5px;
  color: #334155;
  margin-bottom: 10px;
}
.cc-info-grid span {
  color: #64748b;
}
.fee-val {
  color: #d97706;
}

.cc-foot {
  padding-top: 10px;
  border-top: 1px dashed #e2eaf4;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.hosp-txt {
  font-size: 11.5px;
  color: #94a3b8;
}
.cc-actions {
  display: flex;
  gap: 4px;
}

.pager-bar {
  margin-top: 18px;
  display: flex;
  justify-content: flex-end;
  padding-right: 64px;
}

@media (max-width: 1080px) {
  .case-grid {
    grid-template-columns: 1fr;
  }
}
</style>
