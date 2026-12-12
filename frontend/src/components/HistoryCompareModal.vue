<template>
  <el-dialog
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    title="历史就医 / 就诊记录对比"
    width="1040px"
    top="4vh"
    append-to-body
  >
    <div v-if="currentCase" class="compare-wrap">
      <div class="cmp-selectors">
        <div class="sel-col">
          <span class="sel-lbl">左侧就诊（当前住院）</span>
          <el-input
            :model-value="`当前就诊 · ${currentCase.admitTime} · ${currentCase.deptName} · ${currentCase.inpNo}`"
            readonly
          />
        </div>
        <div class="sel-col">
          <span class="sel-lbl">右侧就诊（历史记录）</span>
          <el-select v-model="selectedHistId" style="width: 100%">
            <el-option
              v-for="h in historyVisits"
              :key="h.visitId"
              :label="`${h.visitTime} · ${h.deptName} · ${h.visitId}`"
              :value="h.visitId"
            />
          </el-select>
        </div>
      </div>

      <div class="cmp-grid" v-if="activeHistory">
        <!-- Basic Info -->
        <div class="cmp-sec">
          <h4>基本信息</h4>
          <el-descriptions :column="1" size="small" border>
            <el-descriptions-item label="就诊科室">{{ currentCase.deptName }}（{{ currentCase.medTypeName }}）</el-descriptions-item>
            <el-descriptions-item label="就诊时间">{{ currentCase.admitTime }} ~ {{ currentCase.dischargeTime }}</el-descriptions-item>
            <el-descriptions-item label="主治医师">{{ currentCase.attendingDoctor }}</el-descriptions-item>
            <el-descriptions-item label="业务编号">{{ currentCase.visitBizNo }} / 住院号 {{ currentCase.inpNo }}</el-descriptions-item>
          </el-descriptions>
        </div>
        <div class="cmp-sec">
          <h4>基本信息（历史对照）</h4>
          <el-descriptions :column="1" size="small" border>
            <el-descriptions-item label="就诊科室">{{ activeHistory.deptName }}（{{ activeHistory.medType }}）</el-descriptions-item>
            <el-descriptions-item label="就诊时间">{{ activeHistory.visitTime }}</el-descriptions-item>
            <el-descriptions-item label="接诊医师">{{ activeHistory.doctor }}</el-descriptions-item>
            <el-descriptions-item label="就诊编号">{{ activeHistory.visitId }}</el-descriptions-item>
          </el-descriptions>
        </div>

        <!-- Settlement -->
        <div class="cmp-sec">
          <h4>结算信息</h4>
          <div class="fee-row">
            <span>总费用：<strong>¥{{ Number(currentCase.totalFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong></span>
            <span>基金支付：¥{{ Number(currentCase.fundPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
            <span>现金支付：¥{{ Number(currentCase.cashPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
          </div>
        </div>
        <div class="cmp-sec">
          <h4>结算信息（历史对照）</h4>
          <div class="fee-row">
            <span>总费用：<strong>¥{{ Number(activeHistory.totalFee).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</strong></span>
            <span>基金支付：¥{{ Number(activeHistory.fundPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
            <span>现金支付：¥{{ Number(activeHistory.cashPay).toLocaleString('zh-CN', { minimumFractionDigits: 2 }) }}</span>
          </div>
        </div>

        <!-- Diagnoses -->
        <div class="cmp-sec">
          <h4>诊断信息（{{ currentCase.diagnoses?.length || 0 }}项）</h4>
          <div v-for="d in (currentCase.diagnoses || []).slice(0, 6)" :key="d.code" class="line-item">
            <el-tag size="small" :type="d.type === '主诊断' ? 'primary' : 'info'">{{ d.code }}</el-tag>
            <span>{{ d.name }}</span>
          </div>
        </div>
        <div class="cmp-sec">
          <h4>诊断信息（历史对照）</h4>
          <div v-for="d in activeHistory.diagnoses" :key="d.code" class="line-item">
            <el-tag size="small" type="success">{{ d.code }}</el-tag>
            <span>{{ d.name }}</span>
          </div>
        </div>

        <!-- Procedures & Fee Categories -->
        <div class="cmp-sec">
          <h4>手术操作与核心费用构成</h4>
          <div v-for="p in (currentCase.procedures || []).slice(0, 4)" :key="p.code" class="line-item">
            <code>{{ p.code }}</code> <span>{{ p.name }}</span>
          </div>
        </div>
        <div class="cmp-sec">
          <h4>历史检查操作与费用构成</h4>
          <div v-for="p in activeHistory.procedures" :key="p.code" class="line-item">
            <code>{{ p.code }}</code> <span>{{ p.name }}</span>
          </div>
          <div v-for="f in activeHistory.feeCategories" :key="f.category" class="line-item">
            <span>{{ f.category }}</span>
            <strong style="margin-left:auto">¥{{ Number(f.amount).toFixed(2) }}</strong>
          </div>
        </div>
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

const props = defineProps<{
  modelValue: boolean;
  currentCase: any;
  initialVisitId?: string;
}>();

defineEmits<{ (e: 'update:modelValue', v: boolean): void }>();

const historyVisits = computed<any[]>(() => props.currentCase?.historyVisits || []);
const selectedHistId = ref('');

watch(
  () => [props.modelValue, props.initialVisitId],
  () => {
    if (props.initialVisitId) {
      selectedHistId.value = props.initialVisitId;
    } else if (historyVisits.value.length > 0) {
      selectedHistId.value = historyVisits.value[0].visitId;
    }
  },
  { immediate: true }
);

const activeHistory = computed(
  () => historyVisits.value.find((h) => h.visitId === selectedHistId.value) || historyVisits.value[0]
);
</script>

<style scoped>
.cmp-selectors {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 16px;
}
.sel-lbl {
  display: block;
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  margin-bottom: 6px;
}
.cmp-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.cmp-sec {
  border: 1px solid #e5edf7;
  border-radius: 10px;
  padding: 12px 14px;
  background: #fafcff;
}
.cmp-sec h4 {
  margin: 0 0 8px;
  font-size: 13.5px;
  color: #0f3b78;
}
.fee-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}
.line-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 12.5px;
  border-bottom: 1px dashed #e2e8f0;
}
.line-item:last-child {
  border-bottom: none;
}
</style>
