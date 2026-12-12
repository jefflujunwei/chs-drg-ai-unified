<template>
  <div class="portal-root">
    <div class="portal-bg-grid"></div>
    <div class="portal-orb orb-1"></div>
    <div class="portal-orb orb-2"></div>

    <!-- Top Navigation Bar -->
    <header class="portal-header">
      <div class="ph-left">
        <div class="ph-logo">
          <svg viewBox="0 0 36 36" width="32" height="32" fill="none">
            <rect width="36" height="36" rx="10" fill="url(#pGrad)" />
            <path d="M18 8v20M8 18h20" stroke="#fff" stroke-width="3.2" stroke-linecap="round" />
            <circle cx="18" cy="18" r="5" fill="#38bdf8" stroke="#fff" stroke-width="2" />
            <defs>
              <linearGradient id="pGrad" x1="0" y1="0" x2="36" y2="36">
                <stop stop-color="#0ea5e9" />
                <stop offset="1" stop-color="#2563eb" />
              </linearGradient>
            </defs>
          </svg>
        </div>
        <div>
          <div class="ph-hosp">{{ appStore.branding.hospitalName }}</div>
          <div class="ph-sub">
            {{ appStore.branding.campusSubtitle || '多院区协同' }} · CHS-DRG 支付管理与全院精细化运营 AI 协同一体化平台 V3.0
          </div>
        </div>
      </div>

      <div class="ph-right">
        <el-button class="glass-btn" size="small" @click="goTo('/index', 'all')">
          <el-icon style="margin-right: 4px"><HomeFilled /></el-icon> 进入工作台首页
        </el-button>
        <el-button class="glass-btn" size="small" @click="goTo('/system/branding', 'all')">
          <el-icon style="margin-right: 4px"><Setting /></el-icon> 机构配置
        </el-button>
        <div class="ph-user">
          <span>{{ authStore.user?.realName || 'AI监管' }}</span>
          <el-button link style="color: #93c5fd; margin-left: 8px" @click="handleLogout">退出</el-button>
        </div>
      </div>
    </header>

    <!-- Main Centered Portal Hub -->
    <main class="portal-main">
      <div class="portal-title-wrap">
        <div class="pt-badge">UNIFIED HEALTHCARE SECURITY &amp; AI GOVERNANCE PORTAL</div>
        <h1 class="pt-heading">{{ appStore.branding.systemTitle || 'CHS-DRG 支付管理与 AI 智能监管一体化平台' }}</h1>
        <p class="pt-desc">
          统一单点登录 · 独立 MySQL 8.4 数据库 · 覆盖 DRG 运营、全成本核算、耗材控费、双质控上报、三色智能审核与多智能体协同
        </p>

        <!-- Live Telemetry Strip from MySQL -->
        <div class="live-strip">
          <div class="ls-item">
            <span class="ls-lbl">全院 DRG 病例</span>
            <strong class="ls-val">{{ metrics.totalCases }} 例</strong>
          </div>
          <div class="ls-divider"></div>
          <div class="ls-item">
            <span class="ls-lbl">DRG 综合支付率</span>
            <strong class="ls-val cyan">{{ metrics.payRate }}%</strong>
          </div>
          <div class="ls-divider"></div>
          <div class="ls-item">
            <span class="ls-lbl">全院 CMI</span>
            <strong class="ls-val">{{ metrics.cmi }}</strong>
          </div>
          <div class="ls-divider"></div>
          <div class="ls-item">
            <span class="ls-lbl">覆盖 DRG 病组</span>
            <strong class="ls-val">{{ metrics.distinctDrgs }} 组</strong>
          </div>
          <div class="ls-divider"></div>
          <div class="ls-item">
            <span class="ls-lbl">AI 监管智能体</span>
            <strong class="ls-val green">8 引擎在线</strong>
          </div>
        </div>
      </div>

      <!-- Band 1: Core Business Subsystems (8 Cards, 4x2) -->
      <section class="portal-band">
        <div class="band-head">
          <span class="band-dot core"></span>
          <h2>核心业务系统矩阵（8 大子系统）</h2>
          <span class="band-tip">覆盖 DRG 支付闭环、全成本与耗材控费、AI 智能监管、国考综合绩效与全院经济运营</span>
        </div>
        <div class="cards-grid cols-4">
          <div
            v-for="card in coreApps"
            :key="card.id"
            class="portal-card compact"
            :style="{ '--card-accent': card.accent, '--card-grad': card.grad }"
            @click="goTo(card.path, card.domain)"
          >
            <div class="pc-icon-box sm">
              <el-icon size="22"><component :is="card.icon" /></el-icon>
            </div>
            <div class="pc-body">
              <div class="pc-title-row">
                <h3>{{ card.title }}</h3>
                <span class="pc-tag">{{ card.tag }}</span>
              </div>
              <p>{{ card.desc }}</p>
            </div>
          </div>
        </div>
      </section>

      <!-- Band 2: Executive Big Screens & Clinical Boards (8 Cards, 4x2) -->
      <section class="portal-band">
        <div class="band-head">
          <span class="band-dot screen"></span>
          <h2>六大高管指挥大屏 &amp; 专科实时看板</h2>
          <span class="band-tip">全屏深蓝科技风投屏展示、五官科临床交班电子白板与年度重点病种预算管控</span>
        </div>
        <div class="cards-grid cols-4">
          <div
            v-for="card in screenApps"
            :key="card.id"
            class="portal-card compact"
            :style="{ '--card-accent': card.accent, '--card-grad': card.grad }"
            @click="goTo(card.path, card.domain)"
          >
            <div class="pc-icon-box sm">
              <el-icon size="22"><component :is="card.icon" /></el-icon>
            </div>
            <div class="pc-body">
              <div class="pc-title-row">
                <h3>{{ card.title }}</h3>
                <span class="pc-tag">{{ card.tag }}</span>
              </div>
              <p>{{ card.desc }}</p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="portal-footer">
      {{ appStore.branding.footerContent }}
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useAppStore } from '../stores/app';
import { api } from '../api/client';

const router = useRouter();
const authStore = useAuthStore();
const appStore = useAppStore();

const metrics = reactive({
  totalCases: 180,
  payRate: 98.4,
  cmi: 2.26,
  distinctDrgs: 24,
});

const coreApps = [
  {
    id: 'ai',
    title: 'AI 智能监管与运营协同',
    tag: '8大智能体',
    icon: 'Cpu',
    path: '/index',
    domain: 'ai',
    accent: '#38bdf8',
    grad: 'linear-gradient(135deg, #0284c7, #2563eb)',
    desc: '监管运营闭环首页、双线AI审核、DRG 2.0 预分组沙盘、病组画像、云影像与向量知识库',
  },
  {
    id: 'drg-ops',
    title: 'DRG 精细化运营分析',
    tag: '上海双口径',
    icon: 'DataAnalysis',
    path: '/drg-ops/cockpit',
    domain: 'drg',
    accent: '#2dd4bf',
    grad: 'linear-gradient(135deg, #0d9488, #0284c7)',
    desc: '全院驾驶舱、含/扣国谈新优药双口径、院/科/组/病种穿透、在院监测与三本全口径台账',
  },
  {
    id: 'drg-cost',
    title: 'DRG 全成本核算与分组器',
    tag: '双维四象限',
    icon: 'Coin',
    path: '/drg-ops/cost-accounting',
    domain: 'drg',
    accent: '#a78bfa',
    grad: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    desc: '10项医院全成本要素测算、收入×成本双维四象限矩阵、MDC/ADRG/DRG 目录维护与分组引擎',
  },
  {
    id: 'drg-cons',
    title: 'DRG 耗材精细化控费',
    tag: 'C01-C06',
    icon: 'Box',
    path: '/drg-ops/consumables',
    domain: 'drg',
    accent: '#fbbf24',
    grad: 'linear-gradient(135deg, #d97706, #ea580c)',
    desc: '全院/科室/病种六大类医用耗材均次费与同比透视、TOP排行与“去年未使用新增耗材”专项筛查',
  },
  {
    id: 'qc-upload',
    title: '双质控与医保结算清单上报',
    tag: '95项软测闭环',
    icon: 'Tickets',
    path: '/setl-qc/audit',
    domain: 'qc',
    accent: '#34d399',
    grad: 'linear-gradient(135deg, #059669, #0891b2)',
    desc: '病案首页实时质控、同屏双文书核查、清单多级审核归档、采集配置与多院区局端 4101A 上报',
  },
  {
    id: 'smart-audit',
    title: '医保智能审核与飞检自查',
    tag: '红黄绿拦截',
    icon: 'Stamp',
    path: '/smart-audit/realtime',
    domain: 'audit',
    accent: '#fb7185',
    grad: 'linear-gradient(135deg, #e11d48, #9333ea)',
    desc: 'HIS/EMR 实时三色拦截、万达6001嵌入、在院预警、违规申诉与六大领域飞检自查库',
  },
  {
    id: 'national-perf',
    title: '综合绩效管理（国考）',
    tag: '国考+单病种',
    icon: 'Trophy',
    path: '/perf/national-exam',
    domain: 'hosp',
    accent: '#c084fc',
    grad: 'linear-gradient(135deg, #7c3aed, #2563eb)',
    desc: '公立医院国考总分预测、24项核心指标填报审核、国家10大重点单病种质量监测与DRG绩效',
  },
  {
    id: 'econ-ops',
    title: '全院经济运营管理',
    tag: '预算+科主任',
    icon: 'Money',
    path: '/econ-ops/overview',
    domain: 'hosp',
    accent: '#38bdf8',
    grad: 'linear-gradient(135deg, #0284c7, #0d9488)',
    desc: '全院/分院区门急住收入预算完成进度、DRG/非DRG双轨对比、科主任汇总与床位手术效率',
  },
];

const screenApps = [
  {
    id: 'screen-drg',
    title: 'DRG 智能运营指挥大屏',
    tag: 'AI+BI大屏',
    icon: 'DataBoard',
    path: '/bigscreen/drg-command',
    domain: 'all',
    accent: '#38bdf8',
    grad: 'linear-gradient(135deg, #0369a1, #1d4ed8)',
    desc: 'DRG 7维深蓝指挥大屏，叠加 AI 实时异常归因与一键唤起小护诊断',
  },
  {
    id: 'screen-perf',
    title: '绩效管理指挥大屏',
    tag: '国考大屏',
    icon: 'Trophy',
    path: '/bigscreen/perf-screen',
    domain: 'all',
    accent: '#a78bfa',
    grad: 'linear-gradient(135deg, #6d28d9, #4f46e5)',
    desc: '国考核心KPI、手术分级、RW结构、医疗质量5红线与10大单病种控制',
  },
  {
    id: 'screen-inpatient',
    title: '住院运行指挥大屏',
    tag: '住院大屏',
    icon: 'Monitor',
    path: '/bigscreen/inpatient-screen',
    domain: 'all',
    accent: '#34d399',
    grad: 'linear-gradient(135deg, #047857, #0284c7)',
    desc: '手术服务能力、床位使用率仪表盘、RW≥2高难病例与单病种未达标预警',
  },
  {
    id: 'screen-econ',
    title: '经济运营指挥大屏',
    tag: '经济大屏',
    icon: 'Money',
    path: '/bigscreen/econ-screen',
    domain: 'all',
    accent: '#2dd4bf',
    grad: 'linear-gradient(135deg, #0f766e, #0369a1)',
    desc: '门急住总收入与预算比、三院区CMI、12项次均费用拆解与科室预算排名',
  },
  {
    id: 'screen-er-ops',
    title: '急诊运营指挥大屏',
    tag: '急诊预算',
    icon: 'DataLine',
    path: '/bigscreen/er-ops-screen',
    domain: 'all',
    accent: '#fbbf24',
    grad: 'linear-gradient(135deg, #b45309, #2563eb)',
    desc: '急诊收入与人次年度/月度预算执行趋势、急诊核心费用同环比监测',
  },
  {
    id: 'screen-er-biz',
    title: '急诊业务实时大屏',
    tag: '绿色通道',
    icon: 'FirstAidKit',
    path: '/bigscreen/er-biz-screen',
    domain: 'all',
    accent: '#fb7185',
    grad: 'linear-gradient(135deg, #be123c, #7c3aed)',
    desc: '急诊床位/抢救/留观占用率、I-V级分诊动态与创伤/胸痛/卒中绿色通道',
  },
  {
    id: 'ent-handover',
    title: '五官科临床交班白板',
    tag: '专科看板',
    icon: 'Notebook',
    path: '/clinical/ent-handover',
    domain: 'hosp',
    accent: '#60a5fa',
    grad: 'linear-gradient(135deg, #1d4ed8, #0ea5e9)',
    desc: 'ENT耳/鼻/咽喉头颈三组双栏电子交班白板，危重标记与交班要点实时落库',
  },
  {
    id: 'key-dis',
    title: '年度重点病种预算管理',
    tag: '9档同比',
    icon: 'TrendCharts',
    path: '/drg-ops/key-diseases',
    domain: 'drg',
    accent: '#818cf8',
    grad: 'linear-gradient(135deg, #3730a3, #0284c7)',
    desc: '年度预算 vs 横向参考、扣除国谈新优药双口径、9档均费分布与居保同比',
  },
];

function goTo(path: string, domain: string) {
  appStore.setActiveDomain(domain as any);
  router.push(path);
}

function handleLogout() {
  authStore.logout();
  router.push('/login');
}

onMounted(async () => {
  await appStore.fetchBranding();
  try {
    const resp = await api.get('/api/drg/analytics/cockpit', { params: { year: '2026' } });
    const ov = resp.data?.data?.overview;
    if (ov) {
      metrics.totalCases = ov.totalCases ?? 180;
      metrics.payRate = ov.payRate ?? 98.4;
      metrics.cmi = ov.cmi ?? 2.26;
      metrics.distinctDrgs = ov.distinctDrgs ?? 24;
    }
  } catch {
    // keep defaults
  }
});
</script>

<style scoped>
.portal-root {
  min-height: 100vh;
  position: relative;
  overflow-x: hidden;
  display: flex;
  flex-direction: column;
  background: radial-gradient(ellipse at 18% 12%, #0c3b75 0%, #071e42 48%, #041129 100%);
  color: #f0f7ff;
  font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif;
}

.portal-bg-grid {
  position: fixed;
  inset: 0;
  background-image:
    linear-gradient(rgba(56, 189, 248, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.06) 1px, transparent 1px);
  background-size: 46px 46px;
  pointer-events: none;
}

.portal-orb {
  position: fixed;
  border-radius: 50%;
  filter: blur(80px);
  pointer-events: none;
  opacity: 0.32;
}
.orb-1 {
  width: 460px;
  height: 460px;
  top: -120px;
  left: -80px;
  background: #0284c7;
}
.orb-2 {
  width: 420px;
  height: 420px;
  right: -100px;
  bottom: -120px;
  background: #4f46e5;
}

.portal-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  border-bottom: 1px solid rgba(148, 197, 255, 0.14);
  background: rgba(5, 22, 52, 0.55);
  backdrop-filter: blur(12px);
}

.ph-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ph-hosp {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 0.3px;
}

.ph-sub {
  font-size: 12px;
  color: #93c5fd;
  margin-top: 2px;
}

.ph-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.glass-btn {
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(125, 211, 252, 0.35);
  color: #e0f2fe;
}
.glass-btn:hover {
  background: rgba(56, 189, 248, 0.28);
  color: #fff;
}

.ph-user {
  padding-left: 12px;
  border-left: 1px solid rgba(148, 197, 255, 0.22);
  font-size: 13px;
  color: #e2e8f0;
}

.portal-main {
  position: relative;
  z-index: 2;
  flex: 1;
  width: 100%;
  max-width: 1320px;
  margin: 0 auto;
  padding: 28px 28px 34px;
  box-sizing: border-box;
}

.portal-title-wrap {
  text-align: center;
  margin-bottom: 28px;
}

.pt-badge {
  display: inline-block;
  font-size: 11px;
  letter-spacing: 2px;
  color: #7dd3fc;
  padding: 4px 14px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: rgba(14, 165, 233, 0.12);
  margin-bottom: 10px;
}

.pt-heading {
  margin: 0;
  font-size: clamp(24px, 2.4vw, 34px);
  font-weight: 800;
  background: linear-gradient(90deg, #ffffff 0%, #bae6fd 60%, #7dd3fc 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  letter-spacing: 0.6px;
}

.pt-desc {
  margin: 8px 0 18px;
  font-size: 13.5px;
  color: #94a3b8;
}

.live-strip {
  display: inline-flex;
  align-items: center;
  gap: 20px;
  padding: 10px 24px;
  border-radius: 14px;
  background: rgba(15, 41, 82, 0.72);
  border: 1px solid rgba(56, 189, 248, 0.28);
  backdrop-filter: blur(10px);
  flex-wrap: wrap;
  justify-content: center;
}

.ls-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.ls-lbl {
  font-size: 11px;
  color: #93c5fd;
}

.ls-val {
  font-size: 16px;
  font-weight: 700;
  color: #ffffff;
}
.ls-val.cyan {
  color: #38bdf8;
}
.ls-val.green {
  color: #34d399;
}

.ls-divider {
  width: 1px;
  height: 26px;
  background: rgba(148, 197, 255, 0.2);
}

.portal-band {
  margin-bottom: 24px;
}

.band-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.band-dot {
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
.band-dot.core {
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
}
.band-dot.screen {
  background: #a78bfa;
  box-shadow: 0 0 10px #a78bfa;
}

.band-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #e0f2fe;
}

.band-tip {
  font-size: 12px;
  color: #7da2c8;
}

.cards-grid {
  display: grid;
  gap: 16px;
}
.cards-grid.cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.cards-grid.cols-4 {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}

.portal-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 20px 18px;
  border-radius: 16px;
  background: rgba(13, 36, 76, 0.72);
  border: 1px solid rgba(148, 197, 255, 0.18);
  cursor: pointer;
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
  overflow: hidden;
}

.portal-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--card-grad);
  opacity: 0.85;
}

.portal-card:hover {
  transform: translateY(-4px);
  border-color: var(--card-accent);
  background: rgba(18, 49, 102, 0.88);
  box-shadow: 0 14px 32px rgba(2, 12, 34, 0.55);
}

.portal-card.compact {
  padding: 16px 15px;
}

.pc-icon-box {
  width: 50px;
  height: 50px;
  border-radius: 13px;
  background: var(--card-grad);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.25);
}
.pc-icon-box.sm {
  width: 42px;
  height: 42px;
  border-radius: 11px;
}

.pc-body {
  flex: 1;
  min-width: 0;
}

.pc-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.pc-title-row h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: #ffffff;
}

.portal-card.compact .pc-title-row h3 {
  font-size: 14.5px;
}

.pc-tag {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 999px;
  color: var(--card-accent);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  white-space: nowrap;
}

.pc-body p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: #a8c4e0;
}

.pc-arrow {
  color: #648bb8;
  align-self: center;
  transition: transform 0.18s ease, color 0.18s ease;
}
.portal-card:hover .pc-arrow {
  transform: translateX(4px);
  color: var(--card-accent);
}

.portal-footer {
  position: relative;
  z-index: 2;
  text-align: center;
  padding: 14px 20px;
  font-size: 12px;
  color: #6486ad;
  border-top: 1px solid rgba(148, 197, 255, 0.1);
}

@media (max-width: 1100px) {
  .cards-grid.cols-3,
  .cards-grid.cols-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 680px) {
  .cards-grid.cols-3,
  .cards-grid.cols-4 {
    grid-template-columns: 1fr;
  }
}
</style>
