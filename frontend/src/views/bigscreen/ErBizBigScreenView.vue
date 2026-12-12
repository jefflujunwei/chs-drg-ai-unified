<template>
  <BigScreenShell title="急诊业务实时救治与绿色通道大屏" v-model:campusCode="campusCode" backPath="/econ-ops/overview">
    <div class="grid-3">
      <!-- Left: 急诊床位概况 + 近7天周转率 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>急诊实时床位概况</span><small>总床位 {{ beds.total }} · 空床 {{ beds.free }}</small></div>
          <div class="bed-rings">
            <div class="br-item">
              <div class="br-ring c1">{{ beds.occRate }}%</div>
              <b>总床位占用</b>
              <small>{{ beds.occupied }} / {{ beds.total }}</small>
            </div>
            <div class="br-item">
              <div class="br-ring c2">{{ beds.rescueRate }}%</div>
              <b>抢救区占用</b>
              <small>{{ beds.rescueOcc }} / {{ beds.rescueTotal }}</small>
            </div>
            <div class="br-item">
              <div class="br-ring c3">{{ beds.obsRate }}%</div>
              <b>留观区占用</b>
              <small>{{ beds.obsOcc }} / {{ beds.obsTotal }}</small>
            </div>
          </div>
        </div>
        <div class="dk-panel flex-1">
          <div class="dp-h"><span>抢救区 / 留观区近 7 天床位周转率</span><small>次 / 床 / 日</small></div>
          <EChartBox :option="turnoverOpt" height="230px" />
        </div>
      </div>

      <!-- Center: 120 & I-V级分诊栏 + 创伤/胸痛/卒中三大绿色通道 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>今日急诊分诊实时动态 (I–V 级)</span><small>累计分诊 {{ d.triageTotal }} 人 · 120 急救 {{ d.ambulance120 }} 车次</small></div>
          <div class="triage-5">
            <div v-for="t in d.triageLevels || []" :key="t.level" class="tr-card" :style="{ '--tc': t.color }">
              <div class="tr-lv">{{ t.level }}</div>
              <div class="tr-cnt">{{ t.count }} <span>人</span></div>
              <div class="tr-meta">占比 {{ t.ratio }}%</div>
              <div class="tr-meta">候诊 {{ t.waiting }}人 · 约{{ t.waitMin }}分</div>
            </div>
          </div>
        </div>

        <div class="dk-panel flex-1">
          <div class="dp-h"><span>急诊三大生命绿色通道实时监测</span><small>创伤 · 胸痛 · 卒中 D2B/救治达标率</small></div>
          <div class="green-3">
            <div v-for="g in d.greenChannels || []" :key="g.name" class="gc-card">
              <div class="gc-name">{{ g.name }}</div>
              <div class="gc-val">{{ g.count }} <span>例</span></div>
              <div class="gc-ring">{{ g.targetPct }}%</div>
              <div class="gc-sub">达标率 · 平均救治 {{ g.avgDoorMin }} 分钟</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Right: 患者出科去向统计 + 近7日急诊人次 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>急诊患者出科去向统计</span><small>收治 / 离院 / 转诊分布</small></div>
          <EChartBox :option="outcomeOpt" height="215px" />
        </div>
        <div class="dk-panel flex-1">
          <div class="dp-h"><span>近 7 日急诊接诊人次趋势</span><small>实时接诊监测</small></div>
          <EChartBox :option="visitsOpt" height="215px" />
        </div>
      </div>
    </div>
  </BigScreenShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '../../api/client';
import BigScreenShell from '../../components/BigScreenShell.vue';
import EChartBox from '../../components/EChartBox.vue';

const campusCode = ref('all');
const d = ref<any>({ beds: {}, turnover7d: [], triageTotal: 0, ambulance120: 0, triageLevels: [], greenChannels: [], outcomes: [], visits7d: [] });
const beds = computed(() => d.value.beds || {});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/bigscreen/er-biz', { params: { campusCode: campusCode.value } });
  d.value = resp.data.data;
}
watch(campusCode, loadData);

const turnoverOpt = computed(() => {
  const list = d.value.turnover7d || [];
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['抢救区周转', '留观区周转'], textStyle: { color: '#93c5fd', fontSize: 11 }, top: 0 },
    grid: { left: 38, right: 16, top: 30, bottom: 24 },
    xAxis: { type: 'category', data: list.map((x: any) => x.day), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    series: [
      { name: '抢救区周转', type: 'line', smooth: true, data: list.map((x: any) => x.rescue), itemStyle: { color: '#fb7185' } },
      { name: '留观区周转', type: 'line', smooth: true, data: list.map((x: any) => x.obs), itemStyle: { color: '#38bdf8' } },
    ],
  };
});

const outcomeOpt = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}: {c}人 ({d}%)' },
  legend: { orient: 'vertical', right: 4, top: 'center', textStyle: { color: '#bae6fd', fontSize: 11 } },
  color: ['#38bdf8', '#34d399', '#a78bfa', '#fbbf24', '#ef4444'],
  series: [{ type: 'pie', radius: ['42%', '70%'], center: ['30%', '50%'], label: { show: false }, data: d.value.outcomes || [] }],
}));

const visitsOpt = computed(() => {
  const list = d.value.visits7d || [];
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 42, right: 16, top: 18, bottom: 24 },
    xAxis: { type: 'category', data: list.map((x: any) => x.day), axisLabel: { color: '#93c5fd', fontSize: 10 } },
    yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    series: [{ type: 'bar', barMaxWidth: 20, data: list.map((x: any) => x.count), itemStyle: { color: '#0ea5e9', borderRadius: [4, 4, 0, 0] } }],
  };
});

onMounted(loadData);
</script>

<style scoped>
.grid-3 { flex: 1; display: grid; grid-template-columns: 340px 1fr 340px; gap: 12px; }
.col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dk-panel { background: rgba(8,28,62,0.8); border: 1px solid rgba(56,189,248,0.24); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
.dk-panel.flex-1 { flex: 1; }
.dp-h { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(56,189,248,0.16); }
.dp-h span { font-size: 13.5px; font-weight: 700; color: #e0f2fe; padding-left: 8px; border-left: 3px solid #38bdf8; }
.dp-h small { font-size: 11px; color: #7da2c8; }
.bed-rings { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center; padding: 10px 0; }
.br-item { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 12px; color: #e0f2fe; }
.br-item small { font-size: 11px; color: #7da2c8; }
.br-ring { width: 72px; height: 72px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 15px; background: rgba(5,22,52,0.8); }
.br-ring.c1 { border: 4px solid #38bdf8; color: #38bdf8; }
.br-ring.c2 { border: 4px solid #fb7185; color: #fb7185; }
.br-ring.c3 { border: 4px solid #fbbf24; color: #fbbf24; }
.triage-5 { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; padding: 6px 0; }
.tr-card { padding: 10px 8px; border-radius: 10px; background: rgba(14,48,98,0.72); border-top: 3px solid var(--tc); border-left: 1px solid rgba(56,189,248,0.2); border-right: 1px solid rgba(56,189,248,0.2); border-bottom: 1px solid rgba(56,189,248,0.2); text-align: center; }
.tr-lv { font-size: 12px; font-weight: 700; color: var(--tc); }
.tr-cnt { font-size: 22px; font-weight: 800; color: #fff; margin: 6px 0 4px; }
.tr-cnt span { font-size: 11px; color: #93c5fd; font-weight: 400; }
.tr-meta { font-size: 10.5px; color: #93c5fd; line-height: 1.5; }
.green-3 { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; align-items: center; padding: 8px 0; }
.gc-card { padding: 18px 12px; border-radius: 12px; background: linear-gradient(180deg, rgba(15,65,98,0.72), rgba(7,35,64,0.86)); border: 1px solid rgba(52,211,153,0.4); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.gc-name { font-size: 14px; font-weight: 700; color: #6ee7b7; }
.gc-val { font-size: 26px; font-weight: 800; color: #fff; }
.gc-val span { font-size: 12px; color: #93c5fd; font-weight: 400; }
.gc-ring { padding: 4px 14px; border-radius: 999px; background: rgba(16,185,129,0.22); border: 1px solid #34d399; color: #34d399; font-weight: 800; font-size: 14px; }
.gc-sub { font-size: 11.5px; color: #bae6fd; }
@media (max-width: 1180px) { .grid-3, .triage-5, .green-3 { grid-template-columns: 1fr; } }
</style>
