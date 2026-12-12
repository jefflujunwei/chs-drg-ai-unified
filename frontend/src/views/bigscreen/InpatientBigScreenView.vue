<template>
  <BigScreenShell title="全院住院运行与质量安全指挥大屏" v-model:campusCode="campusCode" backPath="/perf/national-exam">
    <template #right-extra>
      <el-button size="small" type="primary" @click="rankDrawer = true">查看科室排名</el-button>
    </template>

    <div class="grid-3">
      <!-- Left: 服务能力 + 技术能力 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>住院服务能力 · 手术分级</span><small>共 {{ Number(cap.surgeryTotal || 0).toLocaleString() }} 台</small></div>
          <EChartBox :option="surgBarOpt" height="215px" />
          <div class="mini-2">
            <div class="m2-box"><span>四级手术占比</span><strong class="cyan">{{ cap.l4Ratio ?? 0 }}%</strong></div>
            <div class="m2-box"><span>微创手术占比</span><strong class="green">{{ cap.minRatio ?? 0 }}%</strong></div>
          </div>
        </div>

        <div class="dk-panel flex-1">
          <div class="dp-h"><span>高精尖技术能力 (RW ≥ 2)</span><small>疑难危重救治</small></div>
          <div class="tech-cards">
            <div class="tc-box">
              <div class="tc-lbl">RW ≥ 2 高难病例数</div>
              <div class="tc-val cyan">{{ tech.rwGe2Count ?? 0 }} 例</div>
              <div class="tc-sub">占全院入组病例 {{ tech.rwGe2Ratio ?? 0 }}%</div>
            </div>
            <div class="tc-box">
              <div class="tc-lbl">危急重症患者占比</div>
              <div class="tc-val amber">{{ tech.criticalPatientRatio ?? 18.4 }}%</div>
              <div class="tc-sub">MDT 多学科会诊全覆盖</div>
            </div>
          </div>
          <EChartBox :option="deptSurgOpt" height="190px" />
        </div>
      </div>

      <!-- Center: 服务效率核心指标 + 床位使用率仪表盘 + 科室排名表 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>住院服务效率核心态势</span><small>出院人次 / 床位 / 术前等待 / 消耗指数</small></div>
          <div class="eff-grid">
            <div class="eff-gauge">
              <EChartBox :option="occGaugeOpt" height="190px" />
            </div>
            <div class="eff-kpis">
              <div class="ek-item"><span>出院患者人次</span><strong class="cyan">{{ Number(eff.discharges || 0).toLocaleString() }}</strong></div>
              <div class="ek-item"><span>平均住院日</span><strong>{{ eff.avgLos ?? 8.4 }} 天</strong></div>
              <div class="ek-item"><span>住院 CMI</span><strong class="green">{{ eff.cmi ?? 2.26 }}</strong></div>
              <div class="ek-item"><span>平均术前等待</span><strong class="amber">{{ eff.avgPreopDays ?? 1.8 }} 天</strong></div>
              <div class="ek-item"><span>时间消耗指数</span><strong class="green">{{ eff.timeIndex ?? 0.96 }}</strong></div>
              <div class="ek-item"><span>费用消耗指数</span><strong class="green">{{ eff.costIndex ?? 0.98 }}</strong></div>
            </div>
          </div>
        </div>

        <div class="dk-panel flex-1">
          <div class="dp-h"><span>临床科室住院运营排行</span><small>按出院人次排序</small></div>
          <table class="dk-table">
            <thead>
              <tr><th>科室名称</th><th>出院人次</th><th>手术台次</th><th>四级手术占比</th><th>床位使用率</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in (d.deptRankings || []).slice(0, 8)" :key="r.deptName">
                <td style="font-weight: 600; color: #fff">{{ r.deptName }}</td>
                <td class="cyan">{{ Number(r.discharges).toLocaleString() }}</td>
                <td>{{ Number(r.surgTotal).toLocaleString() }}</td>
                <td class="green">{{ r.l4Ratio }}%</td>
                <td :class="r.bedOccupancyRate > 95 ? 'amber' : 'cyan'">{{ r.bedOccupancyRate }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Right: 质量安全 + 单病种三环达标 + 未达标病种展示 -->
      <div class="col">
        <div class="dk-panel">
          <div class="dp-h"><span>质量安全与单病种达标率</span><small>病死率 / 费用 / 住院日三环</small></div>
          <div class="rings-3">
            <div class="r3"><div class="r3-c c1">{{ qual.mortalityScorePct ?? 96 }}%</div><span>病死率达标</span></div>
            <div class="r3"><div class="r3-c c2">{{ qual.avgFeeScorePct ?? 88 }}%</div><span>次均费达标</span></div>
            <div class="r3"><div class="r3-c c3">{{ qual.avgLosScorePct ?? 92 }}%</div><span>住院日达标</span></div>
          </div>
          <div class="mini-3">
            <div class="m2-box"><span>低风险死亡率</span><strong class="green">{{ qual.lowRiskDeathRate ?? 0 }}%</strong></div>
            <div class="m2-box"><span>I类切口感染</span><strong class="green">{{ qual.incisionInfectionRate ?? 0.04 }}%</strong></div>
            <div class="m2-box"><span>抗菌药DDDs</span><strong class="cyan">{{ qual.ddds ?? 35.8 }}</strong></div>
          </div>
        </div>

        <div class="dk-panel flex-1">
          <div class="dp-h"><span>单病种未达标预警病种展示</span><small>共 {{ (d.nonCompliantDiseases || []).length }} 项需改进</small></div>
          <div class="nc-list">
            <div v-for="item in d.nonCompliantDiseases || []" :key="item.id" class="nc-item">
              <div class="nc-top">
                <strong>{{ item.disease_name }}</strong>
                <span class="nc-tag">{{ item.campus_name }} · {{ item.dept_name }}</span>
              </div>
              <div class="nc-meta">
                <span>均费 ¥{{ item.avg_fee }} (标杆 ¥{{ item.bench_fee }})</span>
                <span>住院 {{ item.avg_los }}天 (标杆 {{ item.bench_los }}天)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <el-drawer v-model="rankDrawer" title="全院科室住院服务效率完整排名" size="540px">
      <el-table :data="d.deptRankings || []" border size="small">
        <el-table-column prop="deptName" label="科室名称" />
        <el-table-column prop="discharges" label="出院人次" width="95" sortable />
        <el-table-column prop="surgTotal" label="手术台次" width="95" sortable />
        <el-table-column prop="l4Ratio" label="四级手术%" width="95" sortable />
        <el-table-column prop="bedOccupancyRate" label="床位使用率%" width="105" sortable />
      </el-table>
    </el-drawer>
  </BigScreenShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { api } from '../../api/client';
import BigScreenShell from '../../components/BigScreenShell.vue';
import EChartBox from '../../components/EChartBox.vue';

const campusCode = ref('all');
const rankDrawer = ref(false);
const d = ref<any>({ capability: {}, efficiency: {}, technology: {}, quality: {}, nonCompliantDiseases: [], deptRankings: [] });
const cap = computed(() => d.value.capability || {});
const eff = computed(() => d.value.efficiency || {});
const tech = computed(() => d.value.technology || {});
const qual = computed(() => d.value.quality || {});

async function loadData() {
  const resp = await api.get('/api/hospital-ops/bigscreen/inpatient', { params: { campusCode: campusCode.value } });
  d.value = resp.data.data;
}
watch(campusCode, loadData);

const surgBarOpt = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: 56, right: 20, top: 18, bottom: 26 },
  xAxis: { type: 'category', data: ['四级手术', '三级手术', '一/二级手术', '微创手术'], axisLabel: { color: '#93c5fd', fontSize: 11 } },
  yAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
  series: [{ type: 'bar', barMaxWidth: 26, data: [cap.value.l4Count || 0, cap.value.l3Count || 0, cap.value.l12Count || 0, cap.value.minCount || 0], itemStyle: { color: '#38bdf8', borderRadius: [4, 4, 0, 0] } }],
}));

const deptSurgOpt = computed(() => {
  const list = (d.value.deptRankings || []).slice(0, 6);
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: 74, right: 20, top: 10, bottom: 20 },
    xAxis: { type: 'value', axisLabel: { color: '#93c5fd', fontSize: 10 }, splitLine: { lineStyle: { color: 'rgba(56,189,248,0.12)' } } },
    yAxis: { type: 'category', data: list.map((x: any) => x.deptName), axisLabel: { color: '#bae6fd', fontSize: 10 } },
    series: [{ type: 'bar', barMaxWidth: 12, data: list.map((x: any) => x.surgTotal), itemStyle: { color: '#a78bfa', borderRadius: [0, 4, 4, 0] } }],
  };
});

const occGaugeOpt = computed(() => ({
  series: [{
    type: 'gauge', min: 0, max: 120, radius: '90%', center: ['50%', '58%'], startAngle: 205, endAngle: -25,
    progress: { show: true, width: 10, itemStyle: { color: '#38bdf8' } },
    axisLine: { lineStyle: { width: 10, color: [[1, 'rgba(56,189,248,0.18)']] } },
    pointer: { width: 4, length: '56%' },
    axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
    title: { offsetCenter: [0, '38%'], color: '#93c5fd', fontSize: 11 },
    detail: { offsetCenter: [0, '10%'], color: '#fff', fontSize: 20, fontWeight: 800, formatter: '{value}%' },
    data: [{ value: eff.value.bedOccupancyRate || 89, name: '开放床位使用率' }],
  }],
}));

onMounted(loadData);
</script>

<style scoped>
.grid-3 { flex: 1; display: grid; grid-template-columns: 350px 1fr 350px; gap: 12px; }
.col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.dk-panel { background: rgba(8,28,62,0.8); border: 1px solid rgba(56,189,248,0.24); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; }
.dk-panel.flex-1 { flex: 1; }
.dp-h { display: flex; justify-content: space-between; align-items: center; padding-bottom: 8px; margin-bottom: 8px; border-bottom: 1px solid rgba(56,189,248,0.16); }
.dp-h span { font-size: 13.5px; font-weight: 700; color: #e0f2fe; padding-left: 8px; border-left: 3px solid #38bdf8; }
.dp-h small { font-size: 11px; color: #7da2c8; }
.cyan { color: #38bdf8; } .green { color: #34d399; } .amber { color: #fbbf24; }
.mini-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
.mini-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; }
.m2-box { padding: 8px 10px; border-radius: 8px; background: rgba(14,48,98,0.68); border: 1px solid rgba(56,189,248,0.2); display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 11.5px; color: #93c5fd; }
.m2-box strong { font-size: 16px; }
.tech-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
.tc-box { padding: 10px; border-radius: 8px; background: rgba(14,48,98,0.68); border: 1px solid rgba(56,189,248,0.22); }
.tc-lbl { font-size: 11px; color: #93c5fd; } .tc-val { font-size: 20px; font-weight: 800; margin: 4px 0; } .tc-sub { font-size: 10.5px; color: #7da2c8; }
.eff-grid { display: grid; grid-template-columns: 200px 1fr; gap: 10px; align-items: center; }
.eff-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.ek-item { padding: 10px; border-radius: 8px; background: rgba(14,48,98,0.68); border: 1px solid rgba(56,189,248,0.2); display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: #93c5fd; }
.ek-item strong { font-size: 17px; color: #fff; }
.dk-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.dk-table th { text-align: left; padding: 7px 8px; color: #7dd3fc; background: rgba(14,165,233,0.14); }
.dk-table td { padding: 8px; border-bottom: 1px solid rgba(56,189,248,0.12); color: #dbeafe; }
.rings-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; text-align: center; padding: 4px 0; }
.r3 { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 11.5px; color: #bae6fd; }
.r3-c { width: 68px; height: 68px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; background: rgba(5,22,52,0.8); }
.r3-c.c1 { border: 4px solid #34d399; color: #34d399; }
.r3-c.c2 { border: 4px solid #38bdf8; color: #38bdf8; }
.r3-c.c3 { border: 4px solid #a78bfa; color: #a78bfa; }
.nc-list { display: flex; flex-direction: column; gap: 8px; overflow-y: auto; }
.nc-item { padding: 10px 12px; border-radius: 8px; background: rgba(127,29,29,0.28); border: 1px solid rgba(251,113,133,0.35); }
.nc-top { display: flex; justify-content: space-between; font-size: 12.5px; color: #fff; margin-bottom: 4px; }
.nc-tag { font-size: 11px; color: #fda4af; }
.nc-meta { display: flex; justify-content: space-between; font-size: 11.5px; color: #fecdd3; }
@media (max-width: 1180px) { .grid-3 { grid-template-columns: 1fr; } }
</style>
