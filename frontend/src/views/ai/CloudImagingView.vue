<template>
  <div class="page-container">
    <div class="img-hero">
      <div>
        <div class="ih-tag">CLOUD MEDICAL IMAGING COMPARISON</div>
        <h1>云影像比较中心（多期 DICOM 智能阅片与审核佐证）</h1>
        <p>完整接入头颅 CT / CTA / MRI 及胸部 HRCT 历史影像对照、窗宽窗位切换、ROI 病灶标记与审计调阅日志。</p>
      </div>
      <div class="ih-controls">
        <el-select v-model="selectedCase" style="width: 220px" placeholder="按病例筛选">
          <el-option label="全部已归档影像病例" value="" />
          <el-option label="DZBL-7 · 华**（神经内科脑梗死）" value="DZBL-7" />
          <el-option label="DZBL-12 · 郭**（重症肺炎）" value="DZBL-12" />
        </el-select>
        <el-button type="primary" @click="router.push('/contest/cases/DZBL-7')">关联病历工作台</el-button>
      </div>
    </div>

    <div class="page-card">
      <CloudImagingViewer :case-id="selectedCase" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import CloudImagingViewer from '@/components/CloudImagingViewer.vue';

const router = useRouter();
const selectedCase = ref('DZBL-7');
</script>

<style scoped>
.img-hero {
  background: linear-gradient(120deg, #0f172a 0%, #1e3a5f 60%, #155e75 100%);
  color: #ffffff;
  border-radius: 14px;
  padding: 20px 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 16px;
}
.ih-tag {
  font-size: 11px;
  letter-spacing: 1.2px;
  color: #7dd3fc;
  font-weight: 700;
}
.img-hero h1 {
  margin: 4px 0 6px;
  font-size: 20px;
}
.img-hero p {
  margin: 0;
  font-size: 13px;
  color: #cbd5e1;
}
.ih-controls {
  display: flex;
  gap: 10px;
  align-items: center;
}
</style>
