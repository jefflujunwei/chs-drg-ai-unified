<template>
  <el-drawer
    :model-value="modelValue"
    @update:model-value="$emit('update:modelValue', $event)"
    size="600px"
    class="no-pad-drawer"
    :with-header="false"
    append-to-body
  >
    <div class="audit-drawer" v-if="audit">
      <div class="ad-head">
        <div>
          <div class="ad-title">病例双线审核 · {{ audit.caseId }}</div>
          <div class="ad-sub">
            同一快照，双线独立完成 · Batch #{{ audit.batchNo }} · 快照 <code>{{ audit.snapshotHash }}</code> · 规则版本 {{ audit.ruleVersion }}
          </div>
        </div>
        <el-button text style="color:#fff" @click="$emit('update:modelValue', false)">
          <el-icon size="18"><Close /></el-icon>
        </el-button>
      </div>

      <!-- Overall status & dual track summary cards -->
      <div class="ad-summary">
        <div class="overall-bar">
          <el-tag type="warning" effect="dark">{{ audit.overallStatus }}</el-tag>
          <span class="time-text">审核时间：{{ audit.createdAt }}</span>
        </div>

        <div class="track-grid">
          <div
            class="track-card"
            :class="{ active: activeTab === 'compliance' }"
            @click="activeTab = 'compliance'"
          >
            <div class="tc-top">
              <strong>医保合规审核</strong>
              <el-tag size="small" type="warning">关注 {{ audit.compliance.flaggedCount }} 项</el-tag>
            </div>
            <div class="tc-sub">
              {{ audit.compliance.status }} · 检查 {{ audit.compliance.checkedCount }} 项
            </div>
            <div class="tc-foot">合规风险系数：{{ audit.compliance.riskScore }}</div>
          </div>

          <div
            class="track-card"
            :class="{ active: activeTab === 'clinical' }"
            @click="activeTab = 'clinical'"
          >
            <div class="tc-top">
              <strong>临床合理性审核</strong>
              <el-tag size="small" type="danger">最高严重度 {{ audit.clinical.maxSeverity }}</el-tag>
            </div>
            <div class="tc-sub">
              {{ audit.clinical.status }} · 检查 {{ audit.clinical.checkedCount }} 项 · 关注 {{ audit.clinical.flaggedCount }} 项
            </div>
            <div class="tc-foot">含模型辅助临床合理性疑点</div>
          </div>
        </div>
      </div>

      <!-- Tab Body -->
      <div class="ad-body">
        <el-tabs v-model="activeTab">
          <el-tab-pane :label="`医保合规审核 (${audit.compliance.checkedCount})`" name="compliance">
            <div class="sec-label">规则检查（规则版本 {{ audit.ruleVersion }}）</div>
            <div v-for="r in audit.compliance.rules" :key="r.id" class="rule-item">
              <div class="ri-head">
                <strong>{{ r.title }}</strong>
                <el-tag
                  size="small"
                  :type="r.status === '通过检查' ? 'success' : 'warning'"
                >
                  {{ r.status }}
                </el-tag>
              </div>
              <p class="ri-desc">{{ r.summary }}</p>
              <div class="ri-digest">摘要哈希：<code>{{ r.digest }}</code></div>
              <div class="chips-wrap" v-if="r.evidenceChips?.length">
                <el-tag
                  v-for="(chip, ci) in r.evidenceChips"
                  :key="ci"
                  size="small"
                  effect="plain"
                  class="ev-chip"
                  @click="$emit('locate', chip)"
                >
                  {{ chip.label }}
                </el-tag>
              </div>
            </div>
          </el-tab-pane>

          <el-tab-pane :label="`临床合理性审核 (${audit.clinical.flaggedCount} 疑点)`" name="clinical">
            <div class="sec-label">模型辅助疑点（须人工复核确认）</div>
            <div v-for="a in audit.clinical.anomalies" :key="a.id" class="anom-item">
              <div class="ri-head">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong>{{ a.title }}</strong>
                  <el-tag size="small" effect="plain" type="info">{{ a.sourceTag }}</el-tag>
                </div>
                <el-tag
                  size="small"
                  :type="a.severity === '高严重度' ? 'danger' : a.severity === '中严重度' ? 'warning' : 'info'"
                >
                  {{ a.severity }}
                </el-tag>
              </div>
              <p class="ri-desc">{{ a.reasoning }}</p>
              <div class="ri-tip"><strong>复核建议：</strong>{{ a.suggestion }}</div>
              <div class="chips-wrap" v-if="a.evidenceChips?.length">
                <el-tag
                  v-for="(chip, ci) in a.evidenceChips"
                  :key="ci"
                  size="small"
                  effect="plain"
                  class="ev-chip"
                  @click="$emit('locate', chip)"
                >
                  {{ chip.label }}
                </el-tag>
              </div>
            </div>

            <div class="sec-label" style="margin-top: 16px">临床文书规则检查（{{ audit.clinical.rules.length }} 项）</div>
            <div v-for="r in audit.clinical.rules" :key="r.id" class="rule-item">
              <div class="ri-head">
                <strong>{{ r.title }}</strong>
                <el-tag size="small" type="success">{{ r.status }}</el-tag>
              </div>
              <p class="ri-desc">{{ r.summary }}</p>
              <div class="ri-digest">摘要哈希：<code>{{ r.digest }}</code></div>
            </div>
          </el-tab-pane>
        </el-tabs>

        <!-- 4-Step Auditable Evidence Chain -->
        <div class="chain-box">
          <div class="chain-title">可审计依据链（4 步固化留痕）</div>
          <div class="chain-steps">
            <div v-for="st in audit.evidenceChain" :key="st.step" class="chain-step">
              <div class="cs-num">{{ st.step }}</div>
              <div>
                <strong>{{ st.title }}</strong>
                <div class="cs-detail">{{ st.detail }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
  modelValue: boolean;
  audit: any;
}>();

defineEmits<{
  (e: 'update:modelValue', v: boolean): void;
  (e: 'locate', chip: any): void;
}>();

const activeTab = ref('compliance');
</script>

<style scoped>
.audit-drawer {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  overflow-x: hidden;
}

.ad-head {
  padding: 16px 20px;
  background: linear-gradient(120deg, #0f3b78 0%, #1d4ed8 100%);
  color: #ffffff;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.ad-title {
  font-size: 16px;
  font-weight: 700;
}

.ad-sub {
  font-size: 12px;
  opacity: 0.88;
  margin-top: 4px;
}
.ad-sub code {
  background: rgba(255, 255, 255, 0.18);
  padding: 1px 5px;
  border-radius: 4px;
}

.ad-summary {
  padding: 14px 18px;
  background: #f8fbff;
  border-bottom: 1px solid #e2eaf4;
}

.overall-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.time-text {
  font-size: 12px;
  color: #64748b;
}

.track-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.track-card {
  background: #ffffff;
  border: 1px solid #dce6f2;
  border-radius: 10px;
  padding: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.track-card.active {
  border-color: #2563eb;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.14);
}
.tc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.tc-sub {
  font-size: 12px;
  color: #475569;
}
.tc-foot {
  font-size: 11.5px;
  color: #64748b;
  margin-top: 4px;
}

.ad-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 20px 24px;
}

.sec-label {
  font-size: 12.5px;
  font-weight: 700;
  color: #475569;
  margin-bottom: 10px;
}

.rule-item,
.anom-item {
  background: #ffffff;
  border: 1px solid #e5edf7;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.anom-item {
  border-left: 3px solid #f59e0b;
}

.ri-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.ri-desc {
  margin: 0 0 6px;
  font-size: 13px;
  color: #334155;
  line-height: 1.6;
}

.ri-tip {
  font-size: 12.5px;
  color: #0f3b78;
  background: #f0f7ff;
  padding: 7px 10px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.ri-digest {
  font-size: 11.5px;
  color: #64748b;
  margin-bottom: 6px;
}

.chips-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.ev-chip {
  cursor: pointer;
}
.ev-chip:hover {
  background: #eff6ff;
  border-color: #3b82f6;
}

.chain-box {
  margin-top: 18px;
  padding: 14px 16px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
}

.chain-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f3b78;
  margin-bottom: 10px;
}

.chain-steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.chain-step {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.cs-num {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #2563eb;
  color: #ffffff;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cs-detail {
  font-size: 12px;
  color: #64748b;
  margin-top: 2px;
}
</style>
