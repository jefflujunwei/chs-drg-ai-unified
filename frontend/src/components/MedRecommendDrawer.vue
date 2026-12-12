<template>
  <el-drawer
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    size="560px"
    title="诊疗决策参考（推荐药耗目录匹配）"
    append-to-body
  >
    <div v-loading="loading" class="med-wrap" v-if="data">
      <div class="med-banner">
        <div class="mb-top">
          <el-tag type="success" effect="dark" size="small">大模型已参与</el-tag>
          <span>当前主诊断：<strong>{{ data.primaryDiagName }} ({{ data.primaryDiagCode }})</strong> · 匹配大类 <code>{{ data.icdMajor }}</code></span>
        </div>
        <div class="mb-meta">{{ data.moduleMeta }}</div>
      </div>

      <el-alert
        :title="data.disclaimer"
        type="warning"
        :closable="false"
        show-icon
        style="margin: 12px 0"
      />

      <el-tabs v-model="tab">
        <el-tab-pane :label="`诊断用药参考 (${data.drugs?.length || 0})`" name="drugs">
          <div v-for="d in data.drugs" :key="d.rank" class="rec-card">
            <div class="rc-rank">{{ d.rank }}</div>
            <div class="rc-body">
              <div class="rc-head">
                <strong>{{ d.genericName }}</strong>
                <el-tag size="small" type="primary">{{ d.catalogTag }}</el-tag>
              </div>
              <div class="rc-grid">
                <div><span>目录编码：</span><code>{{ d.catalogCode }}</code></div>
                <div><span>规格：</span>{{ d.spec }}</div>
                <div><span>生产 / 持有人：</span>{{ d.holder }}</div>
                <div><span>限定支付规则：</span>{{ d.ruleBasis }}</div>
              </div>
              <div class="rc-hits">
                <el-tag size="small" effect="plain">{{ d.similarCaseHits }} 同类诊断病例</el-tag>
                <el-tag size="small" effect="plain" type="success">{{ d.feeHits }} 条费用命中</el-tag>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane :label="`诊断耗材参考 (${data.consumables?.length || 0})`" name="consumables">
          <div v-for="c in data.consumables" :key="c.rank" class="rec-card">
            <div class="rc-rank teal">{{ c.rank }}</div>
            <div class="rc-body">
              <div class="rc-head">
                <strong>{{ c.productName }}</strong>
                <el-tag size="small" type="success">{{ c.catalogTag }}</el-tag>
              </div>
              <div class="rc-grid">
                <div><span>目录编码：</span><code>{{ c.catalogCode }}</code></div>
                <div><span>批准文号：</span>{{ c.approvalNo }}</div>
                <div><span>企业名称：</span>{{ c.enterpriseName }}</div>
              </div>
              <div class="rc-hits">
                <el-tag size="small" effect="plain">{{ c.similarCaseHits }} 同类手术病例参考</el-tag>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import request from '@/api/request';

const props = defineProps<{
  modelValue: boolean;
  caseId: string;
}>();

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>();

const loading = ref(false);
const tab = ref('drugs');
const data = ref<any>(null);

watch(
  () => props.modelValue,
  async (open) => {
    if (open && props.caseId) {
      loading.value = true;
      try {
        const res: any = await request.get(`/contest/cases/${props.caseId}/medication-recommendations`);
        data.value = res.data;
      } finally {
        loading.value = false;
      }
    }
  }
);
</script>

<style scoped>
.med-banner {
  background: #f0f7ff;
  border: 1px solid #cfe3fb;
  border-radius: 10px;
  padding: 12px 14px;
}
.mb-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
}
.mb-meta {
  font-size: 11.5px;
  color: #64748b;
  margin-top: 6px;
}
.rec-card {
  display: flex;
  gap: 12px;
  border: 1px solid #e5edf7;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
  background: #ffffff;
}
.rc-rank {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #2563eb;
  color: #ffffff;
  font-weight: 800;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.rc-rank.teal {
  background: #0f766e;
}
.rc-body {
  flex: 1;
  min-width: 0;
}
.rc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.rc-grid {
  font-size: 12.5px;
  color: #334155;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.rc-grid span {
  color: #64748b;
}
.rc-hits {
  margin-top: 8px;
  display: flex;
  gap: 6px;
}
</style>
