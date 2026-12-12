<template>
  <div class="home-canvas page-container">
    <!-- Hero Section -->
    <section class="hero-panel">
      <div class="hero-copy">
        <div class="hospital-banner-row">
          <div class="hospital-emblem-pill">
            <el-icon size="16"><OfficeBuilding /></el-icon>
            <strong class="hospital-emblem-name">{{ appStore.branding.hospitalName }}</strong>
            <span v-if="appStore.branding.campusSubtitle" class="hospital-campus-tag">
              {{ appStore.branding.campusSubtitle }}
            </span>
          </div>
          <el-tooltip content="修改首页与顶栏展示的医院机构名称" placement="top">
            <el-button link type="primary" size="small" @click="router.push('/system/branding')">
              <el-icon style="margin-right: 3px"><Setting /></el-icon>配置机构名称
            </el-button>
          </el-tooltip>
        </div>

        <p class="welcome-copy">欢迎使用</p>
        <h1 id="home-title">{{ appStore.branding.systemTitle }}</h1>
        <div class="brand-chip">DRG-AI监管+运营协同 · 智慧医保</div>
        <p class="hero-description">
          让监管发现、画像定位、运营整改与结果回流形成同一条闭环链路，推动医保数据反哺临床学科建设与基金安全共治。
        </p>

        <div class="hero-actions">
          <el-button type="primary" size="large" @click="router.push('/contest/home')">
            <el-icon style="margin-right: 6px"><Cpu /></el-icon>
            进入智能体全景
          </el-button>
          <el-button size="large" type="success" plain @click="router.push('/drg-ops/cockpit')">
            <el-icon style="margin-right: 6px"><Odometer /></el-icon>
            DRG 支付运营驾驶舱
          </el-button>
          <el-button size="large" plain @click="router.push('/contest/cases')">
            <el-icon style="margin-right: 6px"><Document /></el-icon>
            查看病例工作台
          </el-button>
          <el-button size="large" text type="primary" @click="router.push('/setl-qc/audit')">
            结算清单质控 →
          </el-button>
        </div>
      </div>

      <!-- Animated Data Orbit Visual -->
      <div class="data-orbit" aria-hidden="true">
        <div class="orbit-ring orbit-ring--4"></div>
        <div class="orbit-ring orbit-ring--3"></div>
        <div class="orbit-ring orbit-ring--2"></div>
        <div class="orbit-ring orbit-ring--1"></div>

        <div class="orbit-node n1" @click="router.push('/contest/audit')">双线审核</div>
        <div class="orbit-node n2" @click="router.push('/contest/pre-grouping')">DRG预分组</div>
        <div class="orbit-node n3" @click="router.push('/contest/portrait')">病组画像</div>
        <div class="orbit-node n4" @click="router.push('/knowledge-base')">政策向量库</div>

        <div class="orbit-core">
          <el-icon size="32" color="#ffffff"><FirstAidKit /></el-icon>
          <span>智慧医保</span>
        </div>
      </div>
    </section>

    <!-- 5-Stage Closed-Loop Workflow -->
    <section class="workflow-panel" aria-label="监管运营闭环">
      <div class="workflow-head">
        <h2>监管运营五阶闭环体系</h2>
        <span>医院端智慧 AI 医保监管 · 全链路可追溯</span>
      </div>

      <div class="stages-track">
        <div class="pulse-line"></div>
        <article
          v-for="(s, idx) in stages"
          :key="s.title"
          class="workflow-card"
          :style="{
            '--stage-color': s.color,
            '--stage-soft': s.soft,
            '--stage-status-color': s.statusColor,
          }"
          @click="router.push(s.route)"
        >
          <div class="stage-top">
            <div class="stage-icon">
              <el-icon size="20"><component :is="s.icon" /></el-icon>
            </div>
            <span class="stage-badge">{{ s.badge }}</span>
          </div>
          <div class="stage-index">0{{ idx + 1 }}</div>
          <h3>{{ s.title }}</h3>
          <p>{{ s.desc }}</p>
        </article>
      </div>

      <div class="return-banner">
        <el-icon><Refresh /></el-icon>
        <span>数据回流 · 反哺下一轮监管发现</span>
        <span class="divider">|</span>
        <span>{{ appStore.branding.hospitalName }} · 智慧 AI 医保监管 · 数据驱动决策 · 全流程风险防控</span>
      </div>
    </section>

    <!-- Live Platform Quick Metrics Footer (Unified AI + DRG Payment) -->
    <section class="quick-stats">
      <div class="stat-pill" @click="router.push('/contest/cases')">
        <span class="s-label">AI 电子病历与双线审核</span>
        <strong>107 份 / 4步依据链</strong>
        <small>含 DZBL-7 等全结构化临床文书与云影像对比</small>
      </div>
      <div class="stat-pill" @click="router.push('/contest/portrait')">
        <span class="s-label">DRG 病组画像与驾驶舱</span>
        <strong>256 组 / 217.05%</strong>
        <small>4,601 例 · 14 类费用雷达 · 科室与医师绩效</small>
      </div>
      <div class="stat-pill" @click="router.push('/setl-upload/manage')">
        <span class="s-label">清单质控与局端上报</span>
        <strong>万达 6001 实时接口</strong>
        <small>病案同屏质控 · 结算清单审核归档 · 异常工单</small>
      </div>
      <div class="stat-pill" @click="router.push('/smart-audit/realtime')">
        <span class="s-label">三色智能审核与飞检自查</span>
        <strong>事前事中事后闭环</strong>
        <small>违规申诉反馈 · 白名单治理 · 8 大 AI 智能体联动</small>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import { useAppStore } from '@/stores/app';

const router = useRouter();
const appStore = useAppStore();

const stages = [
  {
    title: '监管发现',
    desc: '风险识别与线索沉淀',
    badge: '实时',
    icon: 'View',
    color: '#2167d5',
    soft: '#eaf2ff',
    statusColor: '#174f9b',
    route: '/contest/audit',
  },
  {
    title: '画像定位',
    desc: '病组画像与问题聚焦',
    badge: '可追溯',
    icon: 'Aim',
    color: '#1696b7',
    soft: '#e6f7fb',
    statusColor: '#0b6078',
    route: '/contest/portrait',
  },
  {
    title: '运营整改',
    desc: '协同干预与过程跟踪',
    badge: '可跟踪',
    icon: 'Operation',
    color: '#d9851f',
    soft: '#fff3e3',
    statusColor: '#824700',
    route: '/contest/decision',
  },
  {
    title: '整改回流',
    desc: '结果验证与数据反馈',
    badge: '可追溯',
    icon: 'Refresh',
    color: '#168979',
    soft: '#e4f5f1',
    statusColor: '#0b6257',
    route: '/contest/pre-grouping',
  },
  {
    title: '基金安全',
    desc: '持续评估与风险防控',
    badge: '闭环',
    icon: 'CircleCheck',
    color: '#174f9b',
    soft: '#e8f0fb',
    statusColor: '#174f9b',
    route: '/contest/reports',
  },
];
</script>

<style scoped>
.home-canvas {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.hero-panel {
  background: linear-gradient(125deg, #ffffff 0%, #f1f7ff 58%, #e4f0ff 100%);
  border: 1px solid #dbe8fa;
  border-radius: 16px;
  padding: 28px 36px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  box-shadow: 0 8px 28px rgba(23, 79, 155, 0.06);
  overflow: hidden;
}

.hero-copy {
  max-width: 680px;
}

.hospital-banner-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.hospital-emblem-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: 999px;
  background: #ffffff;
  border: 1px solid #bfdbfe;
  color: #0f3b78;
  font-size: 13.5px;
  box-shadow: 0 3px 10px rgba(21, 101, 192, 0.08);
}

.hospital-emblem-name {
  font-weight: 800;
  letter-spacing: 0.3px;
}

.hospital-campus-tag {
  font-size: 12px;
  font-weight: 600;
  color: #0f6f9f;
  padding-left: 8px;
  border-left: 1px solid #cbd5e1;
}

.welcome-copy {
  margin: 0 0 6px;
  font-size: 14px;
  font-weight: 600;
  color: #2167d5;
  letter-spacing: 1px;
}

#home-title {
  margin: 0 0 12px;
  font-size: 28px;
  font-weight: 800;
  color: #0f3b78;
  line-height: 1.3;
}

.brand-chip {
  display: inline-flex;
  align-items: center;
  padding: 5px 14px;
  border-radius: 999px;
  background: linear-gradient(90deg, #1d4ed8, #0284c7);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  margin-bottom: 14px;
}

.hero-description {
  margin: 0 0 22px;
  font-size: 14.5px;
  color: #475569;
  line-height: 1.7;
}

.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.data-orbit {
  width: 280px;
  height: 240px;
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.orbit-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px dashed rgba(33, 103, 213, 0.25);
}
.orbit-ring--1 { width: 112px; height: 112px; border-style: solid; border-color: rgba(33, 103, 213, 0.28); }
.orbit-ring--2 { width: 158px; height: 158px; }
.orbit-ring--3 { width: 204px; height: 204px; border-color: rgba(22, 150, 183, 0.25); }
.orbit-ring--4 { width: 246px; height: 246px; border-color: rgba(23, 79, 155, 0.14); }

.orbit-core {
  width: 82px;
  height: 82px;
  border-radius: 50%;
  background: linear-gradient(145deg, #174f9b, #38bdf8);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  gap: 2px;
  box-shadow: 0 10px 24px rgba(33, 103, 213, 0.36);
  z-index: 2;
}

.orbit-node {
  position: absolute;
  padding: 5px 10px;
  background: #ffffff;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  color: #174f9b;
  box-shadow: 0 4px 12px rgba(23, 79, 155, 0.12);
  cursor: pointer;
  z-index: 3;
  transition: transform 0.15s;
}
.orbit-node:hover {
  transform: scale(1.06);
  background: #eff6ff;
}
.n1 { top: 10px; left: 18px; }
.n2 { top: 16px; right: 8px; }
.n3 { bottom: 16px; left: 14px; }
.n4 { bottom: 10px; right: 10px; }

.workflow-panel {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 16px;
  padding: 22px 24px;
}

.workflow-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 18px;
}
.workflow-head h2 {
  margin: 0;
  font-size: 17px;
  color: #0f3b78;
}
.workflow-head span {
  font-size: 12.5px;
  color: #64748b;
}

.stages-track {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 14px;
  position: relative;
}

.pulse-line {
  position: absolute;
  top: 40px;
  left: 8%;
  right: 8%;
  height: 2px;
  background: linear-gradient(90deg, #2167d5, #1696b7, #d9851f, #168979, #174f9b);
  opacity: 0.35;
  z-index: 0;
}

.workflow-card {
  position: relative;
  z-index: 1;
  background: #ffffff;
  border: 1px solid #e5edf7;
  border-top: 3px solid var(--stage-color);
  border-radius: 12px;
  padding: 16px;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.workflow-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 10px 24px rgba(15, 59, 120, 0.1);
}

.stage-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.stage-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--stage-soft);
  color: var(--stage-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.stage-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 999px;
  background: var(--stage-soft);
  color: var(--stage-status-color);
}

.stage-index {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  letter-spacing: 0.5px;
}

.workflow-card h3 {
  margin: 4px 0 6px;
  font-size: 16px;
  color: #0f172a;
}

.workflow-card p {
  margin: 0;
  font-size: 12.5px;
  color: #64748b;
  line-height: 1.5;
}

.return-banner {
  margin-top: 16px;
  padding: 11px 16px;
  border-radius: 10px;
  background: linear-gradient(90deg, #eff6ff 0%, #ecfeff 50%, #eef2ff 100%);
  border: 1px dashed #93c5fd;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  color: #174f9b;
  font-weight: 600;
  flex-wrap: wrap;
}

.divider {
  color: #94a3b8;
  font-weight: 400;
}

.quick-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.stat-pill {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 16px 18px;
  cursor: pointer;
  transition: border-color 0.15s, transform 0.15s;
}
.stat-pill:hover {
  border-color: #60a5fa;
  transform: translateY(-2px);
}
.s-label {
  display: block;
  font-size: 12px;
  color: #64748b;
}
.stat-pill strong {
  display: block;
  margin: 6px 0 4px;
  font-size: 20px;
  color: #0f3b78;
}
.stat-pill small {
  font-size: 12px;
  color: #64748b;
}

@media (max-width: 1120px) {
  .stages-track {
    grid-template-columns: repeat(2, 1fr);
  }
  .quick-stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .data-orbit {
    display: none;
  }
}
</style>
