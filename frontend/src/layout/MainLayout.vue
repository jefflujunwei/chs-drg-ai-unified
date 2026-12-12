<template>
  <div
    class="shell-root"
    :class="{
      'is-collapsed': appStore.sidebarMode === 'collapsed',
      'is-hidden': appStore.sidebarMode === 'hidden',
      'is-dragging': isDragging,
    }"
    :style="{ '--sidebar-w': `${appStore.effectiveSidebarPx}px` }"
  >
    <!-- Resizable / Collapsible / Hideable Left Sidebar -->
    <aside v-show="appStore.sidebarMode !== 'hidden'" class="shell-sidebar">
      <div class="brand-bar" @click="router.push('/index')">
        <div class="brand-logo">
          <svg viewBox="0 0 36 36" width="28" height="28" fill="none">
            <rect width="36" height="36" rx="9" fill="url(#uBrandGrad)" />
            <path d="M18 8v20M8 18h20" stroke="#fff" stroke-width="3.2" stroke-linecap="round" />
            <circle cx="18" cy="18" r="5" fill="#38bdf8" stroke="#fff" stroke-width="2" />
            <defs>
              <linearGradient id="uBrandGrad" x1="0" y1="0" x2="36" y2="36">
                <stop stop-color="#0f6f9f" />
                <stop offset="1" stop-color="#2563eb" />
              </linearGradient>
            </defs>
          </svg>
        </div>
        <div v-if="appStore.sidebarMode === 'expanded'" class="brand-text">
          <span class="brand-title">{{ appStore.branding.sidebarTitle }}</span>
          <span class="brand-sub" :title="appStore.branding.hospitalName">
            {{ appStore.branding.sidebarSubTitle || appStore.branding.hospitalShortName }}
          </span>
        </div>
      </div>

      <el-scrollbar class="sidebar-scroll">
        <el-menu
          :default-active="activeMenu"
          :default-openeds="defaultOpenGroups"
          :collapse="appStore.sidebarMode === 'collapsed'"
          :collapse-transition="false"
          router
          class="shell-menu"
        >
          <el-sub-menu v-for="dir in menuTree" :key="dir.id" :index="dir.id">
            <template #title>
              <el-icon><component :is="dir.icon || 'Menu'" /></el-icon>
              <span>{{ dir.name }}</span>
            </template>
            <el-menu-item v-for="child in dir.children" :key="child.id" :index="child.path">
              <el-icon><component :is="child.icon || 'Document'" /></el-icon>
              <template #title>{{ child.name }}</template>
            </el-menu-item>
          </el-sub-menu>
        </el-menu>
      </el-scrollbar>

      <!-- Bottom Quick Mode Footer -->
      <div class="sidebar-footer" v-if="appStore.sidebarMode === 'expanded'">
        <span class="sf-hint">拖拽右边缘调节宽度 ({{ appStore.sidebarWidth }}px)</span>
        <el-tooltip content="完全隐藏侧栏（全宽视图）" placement="top">
          <el-button link size="small" @click="appStore.toggleSidebarHidden">
            <el-icon><DArrowLeft /></el-icon>
          </el-button>
        </el-tooltip>
      </div>

      <!-- Interactive Drag-to-Resize Handle -->
      <div
        class="resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="拖拽调节左侧菜单栏宽度（双击恢复默认）"
        title="拖拽调节左侧菜单宽度（拖至最左自动折叠，双击恢复默认）"
        @mousedown="startResize"
        @dblclick="appStore.resetSidebarWidth"
      >
        <span class="resize-grip"></span>
      </div>
    </aside>

    <!-- Right Main Workspace -->
    <div class="shell-main">
      <!-- Unified Top Header -->
      <header class="shell-header">
        <div class="header-left">
          <el-tooltip :content="appStore.sidebarMode === 'expanded' ? '折叠为图标栏' : '展开侧边栏'" placement="bottom">
            <el-button text class="collapse-btn" @click="appStore.toggleSidebar">
              <el-icon size="18">
                <Expand v-if="appStore.sidebarMode !== 'expanded'" />
                <Fold v-else />
              </el-icon>
            </el-button>
          </el-tooltip>

          <el-tooltip :content="appStore.sidebarMode === 'hidden' ? '显示左侧菜单栏' : '隐藏左侧菜单栏（宽屏模式）'" placement="bottom">
            <el-button
              text
              class="collapse-btn"
              :type="appStore.sidebarMode === 'hidden' ? 'primary' : ''"
              @click="appStore.toggleSidebarHidden"
            >
              <el-icon size="16">
                <DArrowRight v-if="appStore.sidebarMode === 'hidden'" />
                <DArrowLeft v-else />
              </el-icon>
            </el-button>
          </el-tooltip>

          <el-breadcrumb separator="/" class="header-crumb">
            <el-breadcrumb-item :to="{ path: '/index' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.meta.module">{{ route.meta.module }}</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.path !== '/index'">{{ currentBreadcrumb }}</el-breadcrumb-item>
          </el-breadcrumb>

          <!-- Top-Level Business Domain Focus Switcher -->
          <div class="domain-switcher" aria-label="业务域聚焦切换">
            <button
              v-for="dom in domainTabs"
              :key="dom.key"
              type="button"
              class="dom-pill"
              :class="{ active: appStore.activeDomain === dom.key }"
              @click="switchDomain(dom.key, dom.defaultPath)"
            >
              {{ dom.label }}
            </button>
          </div>
        </div>

        <div class="header-right">
          <!-- Configurable Hospital Emblem Pill -->
          <el-tooltip :content="`${appStore.branding.hospitalName}（点击配置机构名称）`" placement="bottom">
            <div class="header-hosp-pill" @click="router.push('/system/branding')">
              <el-icon><OfficeBuilding /></el-icon>
              <span>{{ appStore.branding.hospitalShortName || appStore.branding.hospitalName }}</span>
            </div>
          </el-tooltip>

          <div class="ai-header-triggers">
            <el-tooltip content="切换至统一应用门户墙（16大应用与大屏）" placement="bottom">
              <el-button size="small" plain class="portal-pill" @click="router.push('/portal')">
                <el-icon style="margin-right: 3px"><Grid /></el-icon> 门户
              </el-button>
            </el-tooltip>
            <el-dropdown trigger="click" @command="(p: string) => router.push(p)">
              <el-button size="small" plain class="screen-pill">
                <el-icon style="margin-right: 3px"><DataBoard /></el-icon> 大屏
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
            <el-button size="small" type="primary" round class="ai-pill nurse" @click="appStore.nurseDrawerOpen = true">
              <span class="pill-dot">护</span> 小护
            </el-button>
            <el-button size="small" type="success" round class="ai-pill group" @click="appStore.grouperDrawerOpen = true">
              <span class="pill-dot">组</span> 分组
            </el-button>
          </div>

          <el-dropdown trigger="click" @command="handleUserCmd">
            <div class="user-trigger">
              <svg class="user-avatar" viewBox="0 0 36 36" width="30" height="30">
                <circle cx="18" cy="18" r="18" fill="#E6F2FF" />
                <circle cx="18" cy="14" r="6" fill="#0F6F9F" />
                <path d="M7 31c1.6-6 6-9 11-9s9.4 3 11 9" fill="#2563EB" />
              </svg>
              <span class="user-name">{{ authStore.user?.realName || 'AI监管' }}</span>
              <el-icon><ArrowDown /></el-icon>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item disabled>
                  {{ authStore.user?.username }}（{{ authStore.user?.roleName || authStore.user?.roleCode }}）
                </el-dropdown-item>
                <el-dropdown-item command="portal" divided>统一应用门户墙</el-dropdown-item>
                <el-dropdown-item command="bigscreen">DRG 智能运营指挥大屏</el-dropdown-item>
                <el-dropdown-item command="branding">机构与品牌配置</el-dropdown-item>
                <el-dropdown-item command="home">监管运营闭环首页</el-dropdown-item>
                <el-dropdown-item command="cockpit">DRG 支付运营驾驶舱</el-dropdown-item>
                <el-dropdown-item command="panorama">AI 智能体指挥中枢</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- Multi-Tab Tags-View Bar with Converge Actions -->
      <nav class="tags-bar" aria-label="已打开页面标签">
        <div class="tags-scroll">
          <div
            v-for="tab in appStore.visitedTabs"
            :key="tab.path"
            class="tag-item"
            :class="{ active: route.path === tab.path }"
            @click="router.push(tab.path)"
          >
            <span class="tag-dot" v-if="route.path === tab.path"></span>
            <span>{{ tab.title }}</span>
            <el-icon v-if="!tab.affix" class="tag-close" @click.stop="handleCloseTab(tab.path)">
              <Close />
            </el-icon>
          </div>
        </div>
        <el-dropdown v-if="appStore.visitedTabs.length > 1" trigger="click" @command="handleTagCmd">
          <el-button link size="small" class="tags-more-btn">
            页签管理 <el-icon><ArrowDown /></el-icon>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="others">关闭其他标签</el-dropdown-item>
              <el-dropdown-item command="all">关闭全部标签</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </nav>

      <!-- Active View -->
      <main class="shell-content">
        <router-view />
      </main>
    </div>

    <!-- Global AI Assistants -->
    <FloatingAssistants />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useAppStore } from '../stores/app';
import FloatingAssistants from '../components/FloatingAssistants.vue';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const appStore = useAppStore();

const isDragging = ref(false);
const activeMenu = computed(() => String(route.meta.activeMenu || route.path));

const domainTabs: Array<{ key: 'all' | 'ai' | 'drg' | 'qc' | 'audit' | 'hosp'; label: string; defaultPath?: string }> = [
  { key: 'all', label: '全部' },
  { key: 'ai', label: 'AI监管', defaultPath: '/index' },
  { key: 'drg', label: 'DRG', defaultPath: '/drg-ops/cockpit' },
  { key: 'qc', label: '质控', defaultPath: '/setl-qc/audit' },
  { key: 'audit', label: '审核', defaultPath: '/smart-audit/realtime' },
  { key: 'hosp', label: '绩效经济', defaultPath: '/perf/national-exam' },
];

const domainDirMap: Record<string, string[]> = {
  ai: ['M0'],
  drg: ['M1'],
  qc: ['M2', 'M3', 'M4'],
  audit: ['M5'],
  hosp: ['M7'],
};

function switchDomain(key: 'all' | 'ai' | 'drg' | 'qc' | 'audit' | 'hosp', defaultPath?: string) {
  appStore.setActiveDomain(key);
  if (defaultPath && route.path !== defaultPath) {
    router.push(defaultPath);
  }
}

const currentBreadcrumb = computed(() => {
  const base = String(route.meta.title || '');
  if (route.params.caseId) return `${base} / ${route.params.caseId}`;
  if (route.params.agentCode) return `${base} / ${route.params.agentCode}`;
  return base;
});

const menuTree = computed(() => {
  const menus = authStore.menus || [];
  let dirs = menus.filter((m) => m.menu_type === 'dir').sort((a, b) => a.sort_order - b.sort_order);
  const dom = appStore.activeDomain;
  if (dom !== 'all' && domainDirMap[dom]) {
    const allowed = new Set([...domainDirMap[dom], 'M6']);
    const filtered = dirs.filter((d) => allowed.has(d.id));
    if (filtered.length > 0) dirs = filtered;
  }
  return dirs
    .map((d) => ({
      ...d,
      children: menus.filter((m) => m.parent_id === d.id).sort((a, b) => a.sort_order - b.sort_order),
    }))
    .filter((d) => d.children.length > 0);
});

const defaultOpenGroups = computed(() => {
  if (appStore.activeDomain !== 'all' && domainDirMap[appStore.activeDomain]) {
    return domainDirMap[appStore.activeDomain];
  }
  const active = activeMenu.value;
  const matched = menuTree.value.find((d) => d.children.some((c) => c.path === active));
  return matched ? [matched.id] : ['M0', 'M1'];
});

function startResize(ev: MouseEvent) {
  ev.preventDefault();
  isDragging.value = true;
  document.body.style.cursor = 'col-resize';
  document.body.style.userSelect = 'none';

  const onMove = (moveEv: MouseEvent) => {
    const x = moveEv.clientX;
    if (x < 128) {
      appStore.sidebarMode = 'collapsed';
      localStorage.setItem('drg_sidebar_mode', 'collapsed');
    } else {
      appStore.setSidebarWidth(x);
    }
  };

  const onUp = () => {
    isDragging.value = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
    window.dispatchEvent(new Event('resize'));
  };

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function handleCloseTab(path: string) {
  const next = appStore.closeTab(path);
  if (route.path === path && next) {
    router.push(next);
  }
}

function handleTagCmd(cmd: string) {
  if (cmd === 'others') {
    appStore.closeOtherTabs(route.path);
  } else if (cmd === 'all') {
    const target = appStore.closeAllTabs();
    if (route.path !== target) router.push(target);
  }
}

function handleUserCmd(cmd: string) {
  if (cmd === 'portal') router.push('/portal');
  else if (cmd === 'bigscreen') router.push('/bigscreen/drg-command');
  else if (cmd === 'branding') router.push('/system/branding');
  else if (cmd === 'home') router.push('/index');
  else if (cmd === 'cockpit') router.push('/drg-ops/cockpit');
  else if (cmd === 'panorama') router.push('/contest/home');
  else if (cmd === 'logout') {
    authStore.logout();
    router.push('/login');
  }
}

function onResize() {
  appStore.syncResponsiveSidebar();
}

onMounted(async () => {
  appStore.syncResponsiveSidebar();
  window.addEventListener('resize', onResize);
  await appStore.fetchBranding();
  if (authStore.token) {
    try {
      await authStore.fetchMe();
    } catch {
      // handled by interceptor
    }
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<style scoped>
.shell-root {
  display: flex;
  width: 100%;
  min-height: 100vh;
}

.shell-sidebar {
  width: var(--sidebar-w, 228px);
  flex-shrink: 0;
  background: #ffffff;
  border-right: 1px solid #e2eaf4;
  display: flex;
  flex-direction: column;
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 40;
  transition: width 0.18s ease;
  box-shadow: 2px 0 12px rgba(15, 59, 120, 0.05);
}

.shell-root.is-dragging .shell-sidebar,
.shell-root.is-dragging .shell-main {
  transition: none !important;
}

.resize-handle {
  position: absolute;
  top: 0;
  right: -4px;
  bottom: 0;
  width: 8px;
  cursor: col-resize;
  z-index: 45;
  display: flex;
  align-items: center;
  justify-content: center;
}

.resize-grip {
  width: 3px;
  height: 44px;
  border-radius: 3px;
  background: transparent;
  transition: background 0.15s, height 0.15s;
}

.resize-handle:hover .resize-grip,
.shell-root.is-dragging .resize-grip {
  background: #2563eb;
  height: 84px;
}

.brand-bar {
  height: 54px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 13px;
  border-bottom: 1px solid #edf2f8;
  cursor: pointer;
  background: linear-gradient(180deg, #f3f9ff 0%, #ffffff 100%);
  overflow: hidden;
  white-space: nowrap;
}

.brand-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.22;
}

.brand-title {
  font-size: 13.5px;
  font-weight: 800;
  color: #0f3b78;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-sub {
  font-size: 10.5px;
  color: #0f6f9f;
  margin-top: 2px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sidebar-scroll {
  flex: 1;
}

.shell-menu {
  border-right: none;
  padding: 6px 0 12px;
  --el-menu-text-color: #1e3a5f;
  --el-menu-hover-text-color: #1565c0;
  --el-menu-hover-bg-color: #eef5ff;
  --el-menu-active-color: #ffffff;
}

:deep(.shell-menu .el-sub-menu__title) {
  height: 40px;
  line-height: 40px;
  font-size: 13px;
  font-weight: 700;
  color: #0f3b78;
}

:deep(.shell-menu .el-menu-item) {
  height: 36px;
  line-height: 36px;
  margin: 2px 6px;
  border-radius: 8px;
  font-size: 12.5px;
}

:deep(.shell-menu .el-menu-item.is-active) {
  background: linear-gradient(90deg, #0f6f9f 0%, #2563eb 100%);
  color: #ffffff !important;
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.25);
}

.sidebar-footer {
  height: 34px;
  padding: 0 12px;
  border-top: 1px solid #edf2f8;
  background: #f8fbff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #64748b;
  white-space: nowrap;
  overflow: hidden;
}

.sf-hint {
  overflow: hidden;
  text-overflow: ellipsis;
}

.shell-main {
  flex: 1;
  margin-left: var(--sidebar-w, 228px);
  min-width: 0;
  display: flex;
  flex-direction: column;
  transition: margin-left 0.18s ease;
}

.shell-header {
  height: 54px;
  background: #ffffff;
  border-bottom: 1px solid #e7eef7;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  position: sticky;
  top: 0;
  z-index: 30;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}

.header-crumb {
  white-space: nowrap;
  display: none;
}
@media (min-width: 1460px) {
  .header-crumb {
    display: inline-flex;
    margin-right: 6px;
  }
}

.domain-switcher {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: #f1f6fd;
  border: 1px solid #dbe7f6;
  padding: 2px;
  border-radius: 999px;
  flex-shrink: 0;
}

.dom-pill {
  border: none;
  background: transparent;
  color: #334155;
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 7px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
}
.dom-pill:hover {
  color: #1d4ed8;
}
.dom-pill.active {
  background: linear-gradient(90deg, #0f6f9f, #2563eb);
  color: #ffffff;
  box-shadow: 0 2px 6px rgba(37, 99, 235, 0.25);
}

.portal-pill {
  border-color: #93c5fd;
  color: #0f3b78;
  font-weight: 600;
  padding: 0 9px;
}
.screen-pill {
  border-color: #818cf8;
  color: #3730a3;
  font-weight: 600;
  padding: 0 9px;
}

.collapse-btn {
  padding: 6px;
  color: #0f3b78;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.header-hosp-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #0f3b78;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  max-width: 158px;
  transition: background 0.15s, border-color 0.15s;
}
.header-hosp-pill span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.header-hosp-pill:hover {
  background: #dbeafe;
  border-color: #60a5fa;
}

.ai-header-triggers {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ai-pill {
  font-weight: 600;
  border: none;
}
.ai-pill.hub {
  background: linear-gradient(90deg, #0f3b78, #1d4ed8);
}
.ai-pill.nurse {
  background: linear-gradient(90deg, #0f6f9f, #0ea5e9);
}
.ai-pill.group {
  background: linear-gradient(90deg, #0f766e, #10b981);
}
.pill-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.24);
  margin-right: 4px;
  font-size: 11px;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 7px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 20px;
}
.user-trigger:hover {
  background: #f1f6fd;
}

.user-avatar {
  border-radius: 50%;
  border: 1px solid #cfe3fb;
}

.user-name {
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
}

.tags-bar {
  height: 36px;
  background: #ffffff;
  border-bottom: 1px solid #e7eef7;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  position: sticky;
  top: 54px;
  z-index: 25;
}

.tags-scroll {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  flex: 1;
  min-width: 0;
}

.tags-more-btn {
  flex-shrink: 0;
  font-size: 12px;
  color: #475569;
}

.tag-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 4px;
  border: 1px solid #dce6f2;
  background: #f8fbff;
  color: #475569;
  cursor: pointer;
  white-space: nowrap;
}
.tag-item:hover {
  border-color: #93c5fd;
  color: #1565c0;
}
.tag-item.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
.tag-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ffffff;
}
.tag-close {
  font-size: 11px;
  border-radius: 50%;
  padding: 1px;
}
.tag-close:hover {
  background: rgba(0, 0, 0, 0.16);
}

.shell-content {
  flex: 1;
  min-width: 0;
}
</style>
