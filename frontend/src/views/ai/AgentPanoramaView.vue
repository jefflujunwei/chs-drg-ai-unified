<template>
  <section class="agent-panorama">
    <!-- Top Command Bar -->
    <div class="panorama-topbar">
      <div class="tb-left">
        <div class="tb-pill">AGENT COMMAND CENTER</div>
        <h1>智能体指挥中枢</h1>
        <span class="tb-sub">{{ agents.length }} 个能力模块已接入统一运行时（{{ enabledCount }} 已启用）</span>
      </div>
      <div class="tb-actions">
        <el-button size="small" :type="orbitPaused ? 'warning' : 'info'" plain @click="orbitPaused = !orbitPaused">
          {{ orbitPaused ? '恢复轨道' : '暂停轨道' }}
        </el-button>
        <el-button size="small" plain @click="router.push('/contest/agents')">配置管理</el-button>
        <el-button size="small" plain @click="router.push('/contest/cases')">病例工作台</el-button>
        <el-button size="small" type="primary" :loading="loading" @click="loadAgents">刷新</el-button>
      </div>
    </div>

    <!-- Main Orbital Space Canvas -->
    <div class="orbital-stage">
      <!-- Corner decorative ticks -->
      <span class="tick tl"></span>
      <span class="tick tr"></span>
      <span class="tick bl"></span>
      <span class="tick br"></span>

      <!-- 4 Hospital Role Nodes -->
      <div class="panorama-role role-tl role-gold" @click="router.push('/contest/portrait')">
        <span class="role-dot"></span>
        <div>
          <strong>院长</strong>
          <small>全院运营 · 基金安全</small>
        </div>
      </div>
      <div class="panorama-role role-tr role-cyan" @click="router.push('/contest/cases')">
        <span class="role-dot"></span>
        <div>
          <strong>临床科室</strong>
          <small>预分组 · 路径协同</small>
        </div>
      </div>
      <div class="panorama-role role-bl role-violet" @click="router.push('/contest/audit')">
        <span class="role-dot"></span>
        <div>
          <strong>医保办</strong>
          <small>双线审核 · 政策合规</small>
        </div>
      </div>
      <div class="panorama-role role-br role-blue" @click="router.push('/contest/agents')">
        <span class="role-dot"></span>
        <div>
          <strong>信息科</strong>
          <small>运行时治理 · 向量库</small>
        </div>
      </div>

      <!-- SVG Orbit Rings & Connection Lines -->
      <svg class="network-svg" viewBox="0 0 1000 580" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="panCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45" />
            <stop offset="60%" stop-color="#1d4ed8" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#06122c" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="500" cy="290" r="245" fill="url(#panCoreGlow)" />
        <ellipse cx="500" cy="290" rx="345" ry="215" fill="none" stroke="rgba(56,189,248,0.22)" stroke-dasharray="6 6" />
        <ellipse cx="500" cy="290" rx="220" ry="136" fill="none" stroke="rgba(96,165,250,0.28)" />
        <line x1="125" y1="68" x2="500" y2="290" stroke="rgba(251,191,36,0.24)" stroke-dasharray="4 4" />
        <line x1="875" y1="68" x2="500" y2="290" stroke="rgba(34,211,238,0.24)" stroke-dasharray="4 4" />
        <line x1="125" y1="512" x2="500" y2="290" stroke="rgba(167,139,250,0.24)" stroke-dasharray="4 4" />
        <line x1="875" y1="512" x2="500" y2="290" stroke="rgba(96,165,250,0.24)" stroke-dasharray="4 4" />
      </svg>

      <!-- Central AI Hub Node -->
      <div class="hub-core" @click="router.push('/contest/chat/hub')">
        <div class="hub-tag">AGENT RUNTIME</div>
        <div class="hub-title">智能中枢</div>
        <div class="hub-desc">目标理解 · 能力路由 · 协同执行</div>
        <button class="hub-cta">进入协同对话 →</button>
      </div>

      <!-- 8 Orbital Agent Cards -->
      <div
        v-for="(agent, idx) in agents"
        :key="agent.agentCode"
        class="agent-orbit-card"
        :class="{ disabled: !agent.enabled, paused: orbitPaused }"
        :style="nodePositionStyle(idx, agents.length)"
        @click="openAgent(agent)"
      >
        <div class="ac-head">
          <span class="ac-name">{{ agent.agentName }}</span>
          <span class="ac-status" :class="agent.enabled ? 'on' : 'off'">
            {{ agent.enabled ? '已启用' : '未启用' }}
          </span>
        </div>
        <div class="ac-domain">{{ agent.domainName }}</div>
        <div class="ac-caps">
          {{ (agent.capabilities || []).slice(0, 2).join(' · ') }}
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';

const router = useRouter();
const agents = ref<any[]>([]);
const loading = ref(false);
const orbitPaused = ref(false);
const phaseDeg = ref(0);
let timer: number | null = null;

const enabledCount = computed(() => agents.value.filter((a) => a.enabled).length);

function nodePositionStyle(idx: number, total: number) {
  const angleRad = (((idx * (360 / Math.max(1, total))) - 90 + phaseDeg.value) * Math.PI) / 180;
  const rx = 35; // percent from center
  const ry = 37;
  const left = 50 + rx * Math.cos(angleRad);
  const top = 50 + ry * Math.sin(angleRad);
  return {
    left: `${left.toFixed(2)}%`,
    top: `${top.toFixed(2)}%`,
  };
}

function openAgent(agent: any) {
  if (!agent.enabled) {
    ElMessage.info(`「${agent.agentName}」当前为未启用状态，可在 Agent配置 中启用后使用`);
    router.push(`/contest/agents/${agent.agentCode}/configure`);
    return;
  }
  router.push(`/contest/chat/${agent.agentCode}`);
}

async function loadAgents() {
  loading.value = true;
  try {
    const res: any = await request.get('/contest/agents');
    agents.value = res.data?.list || [];
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  loadAgents();
  timer = window.setInterval(() => {
    if (!orbitPaused.value) {
      phaseDeg.value = (phaseDeg.value + 0.18) % 360;
    }
  }, 60);
});

onBeforeUnmount(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<style scoped>
.agent-panorama {
  min-height: calc(100vh - 90px);
  background: radial-gradient(circle at 50% 42%, #0e2859 0%, #071530 62%, #040b1d 100%);
  color: #e2e8f0;
  padding: 18px 24px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panorama-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  background: rgba(12, 32, 68, 0.72);
  border: 1px solid rgba(56, 189, 248, 0.22);
  border-radius: 12px;
  padding: 12px 18px;
}

.tb-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.tb-pill {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #7dd3fc;
}

.panorama-topbar h1 {
  margin: 0;
  font-size: 19px;
  color: #ffffff;
}

.tb-sub {
  font-size: 12.5px;
  color: #93c5fd;
}

.tb-actions {
  display: flex;
  gap: 8px;
}

.orbital-stage {
  flex: 1;
  min-height: 590px;
  position: relative;
  border-radius: 16px;
  border: 1px solid rgba(56, 189, 248, 0.2);
  background: radial-gradient(circle at 50% 50%, rgba(29, 78, 216, 0.16), rgba(4, 11, 29, 0.65));
  overflow: hidden;
}

.tick {
  position: absolute;
  width: 18px;
  height: 18px;
  border-color: rgba(56, 189, 248, 0.6);
  border-style: solid;
}
.tick.tl { top: 12px; left: 12px; border-width: 2px 0 0 2px; }
.tick.tr { top: 12px; right: 12px; border-width: 2px 2px 0 0; }
.tick.bl { bottom: 12px; left: 12px; border-width: 0 0 2px 2px; }
.tick.br { bottom: 12px; right: 12px; border-width: 0 2px 2px 0; }

.network-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.panorama-role {
  position: absolute;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(10, 25, 56, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.3);
  cursor: pointer;
  transition: transform 0.16s, border-color 0.16s;
}
.panorama-role:hover {
  transform: scale(1.04);
}
.panorama-role strong {
  display: block;
  font-size: 14px;
  color: #ffffff;
}
.panorama-role small {
  font-size: 11px;
  color: #cbd5e1;
}
.role-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.role-tl { top: 24px; left: 26px; border-color: rgba(251, 191, 36, 0.55); box-shadow: 0 0 18px rgba(251, 191, 36, 0.2); }
.role-gold .role-dot { background: #fbbf24; box-shadow: 0 0 10px #fbbf24; }
.role-tr { top: 24px; right: 26px; border-color: rgba(34, 211, 238, 0.55); box-shadow: 0 0 18px rgba(34, 211, 238, 0.2); }
.role-cyan .role-dot { background: #22d3ee; box-shadow: 0 0 10px #22d3ee; }
.role-bl { bottom: 24px; left: 26px; border-color: rgba(167, 139, 250, 0.55); box-shadow: 0 0 18px rgba(167, 139, 250, 0.2); }
.role-violet .role-dot { background: #a78bfa; box-shadow: 0 0 10px #a78bfa; }
.role-br { bottom: 24px; right: 26px; border-color: rgba(96, 165, 250, 0.55); box-shadow: 0 0 18px rgba(96, 165, 250, 0.2); }
.role-blue .role-dot { background: #60a5fa; box-shadow: 0 0 10px #60a5fa; }

.hub-core {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 206px;
  height: 206px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #1d4ed8 0%, #0f2c68 62%, #07193f 100%);
  border: 2px solid rgba(56, 189, 248, 0.72);
  box-shadow: 0 0 42px rgba(56, 189, 248, 0.35), inset 0 0 24px rgba(56, 189, 248, 0.25);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 16px;
  cursor: pointer;
  z-index: 6;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.hub-core:hover {
  transform: translate(-50%, -50%) scale(1.05);
  box-shadow: 0 0 54px rgba(56, 189, 248, 0.55);
}

.hub-tag {
  font-size: 10px;
  letter-spacing: 1.4px;
  color: #7dd3fc;
  font-weight: 700;
}

.hub-title {
  font-size: 24px;
  font-weight: 800;
  color: #ffffff;
  margin: 4px 0;
}

.hub-desc {
  font-size: 11px;
  color: #cbd5e1;
  margin-bottom: 12px;
}

.hub-cta {
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.agent-orbit-card {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 176px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(11, 29, 64, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.42);
  box-shadow: 0 8px 24px rgba(2, 10, 28, 0.55);
  cursor: pointer;
  z-index: 7;
  transition: border-color 0.15s, background 0.15s;
}

.agent-orbit-card:hover {
  background: rgba(20, 52, 108, 0.96);
  border-color: #7dd3fc;
}

.agent-orbit-card.disabled {
  opacity: 0.62;
  border-style: dashed;
  border-color: rgba(148, 163, 184, 0.45);
}

.ac-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ac-name {
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
}

.ac-status {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  font-weight: 600;
}
.ac-status.on {
  background: rgba(16, 185, 129, 0.2);
  color: #6ee7b7;
  border: 1px solid rgba(16, 185, 129, 0.45);
}
.ac-status.off {
  background: rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
}

.ac-domain {
  font-size: 11px;
  color: #93c5fd;
  margin: 4px 0 3px;
}

.ac-caps {
  font-size: 11px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
