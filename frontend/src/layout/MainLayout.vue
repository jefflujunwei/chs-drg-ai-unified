<template>
  <div class="shell-root" :class="{ 'is-collapsed': appStore.sidebarCollapsed }">
    <!-- Unified Light-Blue Grouped Sidebar -->
    <aside class="shell-sidebar">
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
        <div v-if="!appStore.sidebarCollapsed" class="brand-text">
          <span class="brand-title">CHS-DRG · AI协同</span>
          <span class="brand-sub">支付管理与智能监管一体化</span>
        </div>
      </div>

      <el-scrollbar class="sidebar-scroll">
        <el-menu
          :default-active="activeMenu"
          :default-openeds="defaultOpenGroups"
          :collapse="appStore.sidebarCollapsed"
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
    </aside>

    <!-- Right Main Workspace -->
    <div class="shell-main">
      <!-- Unified Top Header -->
      <header class="shell-header">
        <div class="header-left">
          <el-button text class="collapse-btn" @click="appStore.toggleSidebar">
            <el-icon size="18">
              <Expand v-if="appStore.sidebarCollapsed" />
              <Fold v-else />
            </el-icon>
          </el-button>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/index' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.meta.module">{{ route.meta.module }}</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.path !== '/index'">{{ currentBreadcrumb }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <div class="header-right">
          <div class="ai-header-triggers">
            <el-button size="small" type="primary" round class="ai-pill hub" @click="router.push('/contest/home')">
              <el-icon style="margin-right:4px"><Cpu /></el-icon> 智能中枢
            </el-button>
            <el-button size="small" type="primary" round class="ai-pill nurse" @click="appStore.nurseDrawerOpen = true">
              <span class="pill-dot">护</span> 小护助手
            </el-button>
            <el-button size="small" type="success" round class="ai-pill group" @click="appStore.grouperDrawerOpen = true">
              <span class="pill-dot">组</span> 分组助手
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
                <el-dropdown-item command="home" divided>监管运营闭环首页</el-dropdown-item>
                <el-dropdown-item command="cockpit">DRG 支付运营驾驶舱</el-dropdown-item>
                <el-dropdown-item command="panorama">AI 智能体指挥中枢</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- Multi-Tab Tags-View Bar -->
      <nav class="tags-bar" aria-label="已打开页面标签">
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
      </nav>

      <!-- Active View -->
      <main class="shell-content">
        <router-view />
      </main>
    </div>

    <!-- Global AI Assistants (Small Nurse & DRG 2.0 Quick Grouper Drawers) -->
    <FloatingAssistants />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useAppStore } from '../stores/app';
import FloatingAssistants from '../components/FloatingAssistants.vue';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const appStore = useAppStore();

const activeMenu = computed(() => String(route.meta.activeMenu || route.path));

const currentBreadcrumb = computed(() => {
  const base = String(route.meta.title || '');
  if (route.params.caseId) return `${base} / ${route.params.caseId}`;
  if (route.params.agentCode) return `${base} / ${route.params.agentCode}`;
  return base;
});

const menuTree = computed(() => {
  const menus = authStore.menus || [];
  const dirs = menus.filter((m) => m.menu_type === 'dir').sort((a, b) => a.sort_order - b.sort_order);
  return dirs
    .map((d) => ({
      ...d,
      children: menus.filter((m) => m.parent_id === d.id).sort((a, b) => a.sort_order - b.sort_order),
    }))
    .filter((d) => d.children.length > 0);
});

const defaultOpenGroups = computed(() => {
  const active = activeMenu.value;
  const matched = menuTree.value.find((d) => d.children.some((c) => c.path === active));
  return matched ? [matched.id] : ['M0', 'M1'];
});

function handleCloseTab(path: string) {
  const next = appStore.closeTab(path);
  if (route.path === path && next) {
    router.push(next);
  }
}

function handleUserCmd(cmd: string) {
  if (cmd === 'home') router.push('/index');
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
  if (authStore.token && !authStore.orgData) {
    await authStore.loadOrgData();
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
  width: 244px;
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
  transition: width 0.2s ease;
  box-shadow: 2px 0 12px rgba(15, 59, 120, 0.05);
}

.shell-root.is-collapsed .shell-sidebar {
  width: 64px;
}

.brand-bar {
  height: 54px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 14px;
  border-bottom: 1px solid #edf2f8;
  cursor: pointer;
  background: linear-gradient(180deg, #f3f9ff 0%, #ffffff 100%);
  overflow: hidden;
  white-space: nowrap;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand-title {
  font-size: 14px;
  font-weight: 800;
  color: #0f3b78;
}

.brand-sub {
  font-size: 10.5px;
  color: #0f6f9f;
  margin-top: 2px;
}

.sidebar-scroll {
  flex: 1;
}

.shell-menu {
  border-right: none;
  padding: 6px 0 18px;
  --el-menu-text-color: #1e3a5f;
  --el-menu-hover-text-color: #1565c0;
  --el-menu-hover-bg-color: #eef5ff;
  --el-menu-active-color: #ffffff;
}

:deep(.shell-menu .el-sub-menu__title) {
  height: 42px;
  line-height: 42px;
  font-size: 13.5px;
  font-weight: 700;
  color: #0f3b78;
}

:deep(.shell-menu .el-menu-item) {
  height: 38px;
  line-height: 38px;
  margin: 2px 8px;
  border-radius: 8px;
  font-size: 13px;
}

:deep(.shell-menu .el-menu-item.is-active) {
  background: linear-gradient(90deg, #0f6f9f 0%, #2563eb 100%);
  color: #ffffff !important;
  box-shadow: 0 4px 10px rgba(37, 99, 235, 0.25);
}

.shell-main {
  flex: 1;
  margin-left: 244px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  transition: margin-left 0.2s ease;
}

.shell-root.is-collapsed .shell-main {
  margin-left: 64px;
}

.shell-header {
  height: 54px;
  background: #ffffff;
  border-bottom: 1px solid #e7eef7;
  padding: 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  z-index: 30;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.collapse-btn {
  padding: 6px 8px;
  color: #0f3b78;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ai-header-triggers {
  display: flex;
  align-items: center;
  gap: 7px;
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
  gap: 8px;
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
  font-size: 13.5px;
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
  gap: 6px;
  overflow-x: auto;
  position: sticky;
  top: 54px;
  z-index: 25;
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
