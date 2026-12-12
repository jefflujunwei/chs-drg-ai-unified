<template>
  <div class="cloud-img-panel">
    <!-- Filter & Exam Selector Bar -->
    <div class="ci-toolbar">
      <el-radio-group v-model="scopeFilter" size="small">
        <el-radio-button value="ALL">全部检查 ({{ exams.length }})</el-radio-button>
        <el-radio-button value="当前资料">当前资料 ({{ currentCount }})</el-radio-button>
        <el-radio-button value="历史资料">历史资料 ({{ histCount }})</el-radio-button>
      </el-radio-group>
      <div class="ci-search">
        <el-input
          v-model="keyword"
          size="small"
          placeholder="搜索检查部位或类型（如 头颅 / CTA / 胸部）"
          clearable
          style="width: 240px"
        />
        <el-switch v-model="compareMode" active-text="双屏历史对比" inactive-text="单屏阅片" />
      </div>
    </div>

    <!-- Exam Table -->
    <el-table :data="filteredExams" size="small" border stripe max-height="195" class="ci-table">
      <el-table-column prop="exam_time" label="检查时间" width="160" />
      <el-table-column label="类型 / 部位" min-width="200">
        <template #default="{ row }">
          <el-tag size="small" effect="dark" :type="row.scope_type === '当前资料' ? 'primary' : 'info'" style="margin-right:6px">
            {{ row.modality }}
          </el-tag>
          <span>{{ row.body_part }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="report_summary" label="报告摘要" min-width="260" show-overflow-tooltip />
      <el-table-column label="操作" width="165" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="selectPrimary(row)">查看影像</el-button>
          <el-button link type="success" size="small" @click="selectCompare(row)">设为对照</el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- Bottom Split DICOM Viewer + Report -->
    <div class="ci-workspace" v-if="activeExam">
      <!-- Left Interactive DICOM Viewport(s) -->
      <div class="dicom-zone">
        <div class="dicom-controls">
          <div class="ctrl-group">
            <el-button-group size="small">
              <el-button @click="zoom = Math.max(60, zoom - 15)">−</el-button>
              <el-button disabled>{{ zoom }}%</el-button>
              <el-button @click="zoom = Math.min(200, zoom + 15)">+</el-button>
            </el-button-group>
            <el-radio-group v-model="windowPreset" size="small">
              <el-radio-button value="brain">脑窗</el-radio-button>
              <el-radio-button value="lung">肺窗</el-radio-button>
              <el-radio-button value="soft">软组织窗</el-radio-button>
              <el-radio-button value="bone">骨窗</el-radio-button>
            </el-radio-group>
          </div>
          <div class="ctrl-group">
            <el-select v-model="activeSeries" size="small" style="width: 175px">
              <el-option v-for="s in activeExam.series" :key="s" :label="s" :value="s" />
            </el-select>
            <el-button size="small" :type="markMode ? 'warning' : 'default'" @click="markMode = !markMode">
              {{ markMode ? '点击画布标记中' : '标记' }}
            </el-button>
            <el-button size="small" @click="resetView">重置</el-button>
          </div>
        </div>

        <div class="canvas-grid" :class="{ dual: compareMode && compareExam }">
          <div class="viewport-box">
            <div class="vp-overlay-tl">
              <div>{{ activeExam.patient_masked }} · {{ activeExam.case_id }} · {{ activeExam.modality }}</div>
              <div class="vp-trunc">{{ activeExam.body_part }}</div>
            </div>
            <div class="vp-overlay-br">
              <div>{{ activeExam.exam_time }}</div>
              <div>窗位: {{ presetLabel }} · 层面 {{ sliceIndex }}/12</div>
            </div>
            <canvas
              ref="primaryCanvas"
              width="420"
              height="330"
              class="dicom-canvas"
              @click="onCanvasClick"
            ></canvas>
          </div>

          <div class="viewport-box" v-if="compareMode && compareExam">
            <div class="vp-overlay-tl">
              <div>[历史对照] {{ compareExam.case_id }} · {{ compareExam.modality }}</div>
              <div class="vp-trunc">{{ compareExam.body_part }}</div>
            </div>
            <div class="vp-overlay-br">
              <div>{{ compareExam.exam_time }}</div>
              <div>层面 {{ sliceIndex }}/12</div>
            </div>
            <canvas ref="compareCanvas" width="420" height="330" class="dicom-canvas"></canvas>
          </div>
        </div>

        <div class="slice-bar">
          <span>层面浏览 ({{ sliceIndex }} / 12)</span>
          <el-slider v-model="sliceIndex" :min="1" :max="12" style="flex: 1" />
        </div>
      </div>

      <!-- Right Report & Access Log -->
      <div class="report-zone">
        <el-tabs v-model="rightTab">
          <el-tab-pane label="检查报告" name="report">
            <div class="rpt-kv">
              <div><span>检查项目：</span><strong>{{ activeExam.exam_item }}</strong></div>
              <div><span>检查日期：</span>{{ activeExam.exam_time }}</div>
              <div><span>报告编号：</span><code>{{ activeExam.report_no }}</code></div>
            </div>
            <div class="rpt-block">
              <h5>影像所见</h5>
              <p>{{ activeExam.findings }}</p>
            </div>
            <div class="rpt-block impression">
              <h5>检查印象</h5>
              <p>{{ activeExam.impression }}</p>
            </div>
          </el-tab-pane>

          <el-tab-pane :label="`历史对照 (${exams.length - 1})`" name="history">
            <div
              v-for="e in exams.filter((x) => x.exam_id !== activeExam.exam_id)"
              :key="e.exam_id"
              class="hist-item"
              @click="selectCompare(e)"
            >
              <div class="hi-top">
                <strong>{{ e.body_part }}</strong>
                <el-tag size="small">{{ e.modality }}</el-tag>
              </div>
              <div class="hi-time">{{ e.exam_time }}</div>
              <div class="hi-sum">{{ e.report_summary }}</div>
            </div>
          </el-tab-pane>

          <el-tab-pane :label="`调阅日志 (${logs.length})`" name="logs">
            <div v-for="l in logs" :key="l.id" class="log-item">
              <div class="li-top">
                <span>{{ l.operator }}</span>
                <small>{{ l.created_at }}</small>
              </div>
              <div class="li-act">{{ l.action }}</div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import request from '@/api/request';

const props = defineProps<{
  caseId?: string;
}>();

const exams = ref<any[]>([]);
const logs = ref<any[]>([]);
const scopeFilter = ref('ALL');
const keyword = ref('');
const compareMode = ref(true);
const activeExam = ref<any>(null);
const compareExam = ref<any>(null);
const activeSeries = ref('');
const rightTab = ref('report');

const zoom = ref(100);
const windowPreset = ref<'brain' | 'lung' | 'soft' | 'bone'>('brain');
const sliceIndex = ref(6);
const markMode = ref(false);
const markers = ref<Array<{ x: number; y: number }>>([{ x: 175, y: 142 }]);

const primaryCanvas = ref<HTMLCanvasElement | null>(null);
const compareCanvas = ref<HTMLCanvasElement | null>(null);

const presetLabel = computed(() => ({ brain: '脑窗', lung: '肺窗', soft: '软组织窗', bone: '骨窗' }[windowPreset.value]));
const currentCount = computed(() => exams.value.filter((e) => e.scope_type === '当前资料').length);
const histCount = computed(() => exams.value.filter((e) => e.scope_type !== '当前资料').length);

const filteredExams = computed(() =>
  exams.value.filter((e) => {
    if (scopeFilter.value !== 'ALL' && e.scope_type !== scopeFilter.value) return false;
    if (keyword.value.trim()) {
      const k = keyword.value.trim().toLowerCase();
      return (
        e.body_part.toLowerCase().includes(k) ||
        e.modality.toLowerCase().includes(k) ||
        e.report_summary.toLowerCase().includes(k)
      );
    }
    return true;
  })
);

function drawSimulatedScan(canvas: HTMLCanvasElement | null, variant: number, drawMarkers: boolean) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  const scale = zoom.value / 100;
  ctx.scale(scale, scale);

  const contrast = windowPreset.value === 'bone' ? 1.35 : windowPreset.value === 'lung' ? 0.72 : 1.0;
  const sliceScale = 0.85 + Math.sin((sliceIndex.value / 12) * Math.PI) * 0.22;

  if (variant === 4) {
    // Chest CT cross section
    ctx.strokeStyle = `rgba(210, 220, 235, ${0.8 * contrast})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(0, 5, 138 * sliceScale, 102 * sliceScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Lungs
    ctx.fillStyle = windowPreset.value === 'lung' ? '#1b2838' : '#0b1018';
    ctx.beginPath();
    ctx.ellipse(-52 * sliceScale, 0, 48 * sliceScale, 66 * sliceScale, -0.1, 0, Math.PI * 2);
    ctx.ellipse(52 * sliceScale, 0, 48 * sliceScale, 66 * sliceScale, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Mediastinum & spine
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.ellipse(0, -10, 26, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    // Infiltrate patch in lower lobe
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.beginPath();
    ctx.ellipse(56 * sliceScale, 32, 24, 18, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Cranial CT / CTA / MRI axial slice
    const skullW = 108 * sliceScale;
    const skullH = 128 * sliceScale;

    // Outer skull ring
    ctx.strokeStyle = windowPreset.value === 'bone' ? '#ffffff' : '#d6e0f0';
    ctx.lineWidth = windowPreset.value === 'bone' ? 12 : 9;
    ctx.beginPath();
    ctx.ellipse(0, 0, skullW, skullH, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Brain parenchyma
    const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, skullH);
    grad.addColorStop(0, variant === 5 ? '#475569' : '#64748b');
    grad.addColorStop(0.75, variant === 5 ? '#334155' : '#475569');
    grad.addColorStop(1, '#1e293b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, skullW - 5, skullH - 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Midline falx + lateral ventricles (butterfly)
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -skullH + 8);
    ctx.lineTo(0, skullH - 8);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(-16, -8, 12, 28, 0.28, 0, Math.PI * 2);
    ctx.ellipse(16, -8, 12, 28, -0.28, 0, Math.PI * 2);
    ctx.fill();

    // Pathology features by variant
    if (variant === 1) {
      // Post-op infarct low-density + bright stent & subtle SAH hyperdensity
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-42, -16, 26, 20, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-34, -22);
      ctx.lineTo(-16, -12);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 240, 180, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-58, -36, 14, 0.4, 2.2);
      ctx.stroke();
    } else if (variant === 2) {
      // CTA vessel tree with left MCA occlusion
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 35);
      ctx.lineTo(0, -10);
      ctx.lineTo(52, -32);
      ctx.moveTo(0, -10);
      ctx.lineTo(-22, -18); // abrupt cutoff
      ctx.stroke();
    }
  }

  ctx.restore();

  // Ruler scale right edge
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w - 16, 65);
  ctx.lineTo(w - 16, h - 65);
  ctx.stroke();

  if (drawMarkers) {
    markers.value.forEach((m, idx) => {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.font = '11px Consolas';
      ctx.fillText(`ROI-${idx + 1}`, m.x + 16, m.y - 6);
    });
  }
}

function redraw() {
  nextTick(() => {
    if (activeExam.value) {
      drawSimulatedScan(primaryCanvas.value, activeExam.value.seed_variant || 1, true);
    }
    if (compareMode.value && compareExam.value) {
      drawSimulatedScan(compareCanvas.value, compareExam.value.seed_variant || 2, false);
    }
  });
}

function onCanvasClick(ev: MouseEvent) {
  if (!markMode.value || !primaryCanvas.value) return;
  const rect = primaryCanvas.value.getBoundingClientRect();
  const x = ((ev.clientX - rect.left) / rect.width) * primaryCanvas.value.width;
  const y = ((ev.clientY - rect.top) / rect.height) * primaryCanvas.value.height;
  markers.value.push({ x, y });
  redraw();
}

function resetView() {
  zoom.value = 100;
  windowPreset.value = 'brain';
  sliceIndex.value = 6;
  markers.value = [{ x: 175, y: 142 }];
  redraw();
}

async function selectPrimary(row: any) {
  activeExam.value = row;
  activeSeries.value = row.series?.[0] || '';
  const res: any = await request.post('/contest/images/access-log', {
    examId: row.exam_id,
    caseId: row.case_id,
    action: `阅片查看 ${row.modality} · ${row.body_part}`,
  });
  logs.value = res.data || logs.value;
  redraw();
}

function selectCompare(row: any) {
  compareExam.value = row;
  compareMode.value = true;
  redraw();
}

async function loadExams() {
  const res: any = await request.get('/contest/images', {
    params: { caseId: props.caseId || '' },
  });
  exams.value = res.data?.exams || [];
  logs.value = res.data?.logs || [];
  if (exams.value.length > 0) {
    activeExam.value = exams.value[0];
    activeSeries.value = exams.value[0].series?.[0] || '';
    compareExam.value = exams.value[1] || exams.value[0];
    redraw();
  }
}

watch([zoom, windowPreset, sliceIndex, compareMode], () => redraw());
watch(() => props.caseId, () => loadExams());

onMounted(() => loadExams());
</script>

<style scoped>
.cloud-img-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ci-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.ci-search {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ci-workspace {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 14px;
}

.dicom-zone {
  background: #0b1220;
  border-radius: 12px;
  padding: 12px;
  color: #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dicom-controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.ctrl-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.canvas-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
.canvas-grid.dual {
  grid-template-columns: 1fr 1fr;
}

.viewport-box {
  position: relative;
  background: #02040a;
  border: 1px solid #1e293b;
  border-radius: 8px;
  overflow: hidden;
}

.dicom-canvas {
  width: 100%;
  height: 290px;
  display: block;
  cursor: crosshair;
}

.vp-overlay-tl,
.vp-overlay-br {
  position: absolute;
  font-size: 11px;
  line-height: 1.4;
  color: #93c5fd;
  pointer-events: none;
  text-shadow: 0 1px 3px #000;
  background: rgba(2, 6, 23, 0.45);
  padding: 2px 6px;
  border-radius: 4px;
}
.vp-overlay-tl { top: 8px; left: 8px; max-width: calc(100% - 16px); }
.vp-overlay-br { bottom: 8px; right: 8px; text-align: right; color: #cbd5e1; }
.vp-trunc {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.slice-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #cbd5e1;
  padding: 0 4px;
}

.report-zone {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 12px 16px;
}

.rpt-kv {
  font-size: 12.5px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-bottom: 10px;
  border-bottom: 1px solid #edf2f7;
  margin-bottom: 10px;
}
.rpt-kv span { color: #64748b; }

.rpt-block {
  margin-bottom: 12px;
}
.rpt-block h5 {
  margin: 0 0 5px;
  font-size: 13px;
  color: #0f3b78;
}
.rpt-block p {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: #334155;
}
.rpt-block.impression {
  background: #f0f7ff;
  border-left: 3px solid #2563eb;
  padding: 10px 12px;
  border-radius: 0 8px 8px 0;
}

.hist-item,
.log-item {
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 8px;
  font-size: 12.5px;
}
.hist-item { cursor: pointer; }
.hist-item:hover { border-color: #60a5fa; background: #f8fbff; }
.hi-top, .li-top {
  display: flex;
  justify-content: space-between;
  margin-bottom: 3px;
}
.hi-time { font-size: 11.5px; color: #64748b; margin-bottom: 3px; }
.hi-sum, .li-act { color: #475569; }
</style>
