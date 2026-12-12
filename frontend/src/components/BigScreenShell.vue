<template>
  <div class="bs-shell" ref="rootRef">
    <header class="bs-top">
      <div class="bst-left">
        <div class="bst-pills">
          <button
            v-for="c in campusList"
            :key="c.code"
            class="bst-pill"
            :class="{ active: campusCode === c.code }"
            @click="$emit('update:campusCode', c.code)"
          >
            {{ c.label }}
          </button>
        </div>
        <slot name="left-extra"></slot>
        <span class="bst-clock">{{ clockStr }}</span>
      </div>

      <div class="bst-center">
        <div class="bst-hosp">{{ appStore.branding.hospitalShortName || appStore.branding.hospitalName }}</div>
        <h1>{{ title }}</h1>
      </div>

      <div class="bst-right">
        <slot name="right-extra"></slot>
        <el-dropdown trigger="click" @command="(p: string) => router.push(p)">
          <el-button size="small" class="bst-btn">
            切换大屏 <el-icon style="margin-left: 3px"><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="/bigscreen/drg-command">DRG 智能运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/perf-screen">绩效管理指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/inpatient-screen">住院运行指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/econ-screen">经济运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/er-ops-screen">急诊运营指挥大屏</el-dropdown-item>
              <el-dropdown-item command="/bigscreen/er-biz-screen">急诊业务实时大屏</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button size="small" class="bst-btn" @click="toggleFullscreen">
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </el-button>
        <el-button size="small" class="bst-btn" @click="router.push('/portal')">门户</el-button>
        <el-button size="small" class="bst-btn" @click="router.push(backPath)">工作台</el-button>
      </div>
    </header>

    <div class="bs-body">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAppStore } from '../stores/app';

withDefaults(
  defineProps<{
    title: string;
    campusCode: string;
    backPath?: string;
  }>(),
  { backPath: '/index' }
);

defineEmits<{ (e: 'update:campusCode', val: string): void }>();

const router = useRouter();
const appStore = useAppStore();
const rootRef = ref<HTMLElement | null>(null);
const isFullscreen = ref(false);
const clockStr = ref('');

const campusList = [
  { code: 'all', label: '全院' },
  { code: 'YANGPU', label: '杨浦院区' },
  { code: 'JIADING', label: '嘉定院区' },
];

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    rootRef.value?.requestFullscreen?.().catch(() => {});
    isFullscreen.value = true;
  } else {
    document.exitFullscreen?.().catch(() => {});
    isFullscreen.value = false;
  }
}

let timer: any = null;
function tick() {
  const d = new Date();
  clockStr.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

onMounted(async () => {
  tick();
  timer = setInterval(tick, 1000);
  await appStore.fetchBranding();
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});
</script>

<style scoped>
.bs-shell {
  min-height: 100vh;
  background: radial-gradient(circle at 50% 0%, #0d3266 0%, #051633 55%, #020b1f 100%);
  color: #e2f1ff;
  display: flex;
  flex-direction: column;
  padding: 12px 16px 14px;
  box-sizing: border-box;
  gap: 10px;
}

.bs-top {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  padding: 8px 16px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(14, 52, 108, 0.75), rgba(11, 72, 138, 0.88), rgba(14, 52, 108, 0.75));
  border: 1px solid rgba(56, 189, 248, 0.35);
  box-shadow: 0 0 24px rgba(14, 165, 233, 0.16);
}

.bst-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bst-pills {
  display: flex;
  gap: 5px;
}

.bst-pill {
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.3);
  background: rgba(15, 41, 82, 0.65);
  color: #bae6fd;
  font-size: 12px;
  cursor: pointer;
}
.bst-pill.active,
.bst-pill:hover {
  background: linear-gradient(135deg, #0284c7, #2563eb);
  border-color: #38bdf8;
  color: #fff;
  font-weight: 700;
}

.bst-clock {
  font-size: 11.5px;
  color: #7dd3fc;
  font-family: Consolas, monospace;
}

.bst-center {
  text-align: center;
}

.bst-hosp {
  font-size: 11px;
  color: #7dd3fc;
  letter-spacing: 0.8px;
}

.bst-center h1 {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 1.4px;
  background: linear-gradient(90deg, #fff, #7dd3fc);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

.bst-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
}

.bst-btn {
  background: rgba(15, 41, 82, 0.76);
  border-color: rgba(125, 211, 252, 0.32);
  color: #e0f2fe;
}
.bst-btn:hover {
  background: rgba(56, 189, 248, 0.24);
  color: #fff;
}

.bs-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

/* Global transparent override for EChartBox inside dark big screens */
.bs-body :deep(.echart-card) {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
}
</style>
