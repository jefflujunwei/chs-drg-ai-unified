import { defineStore } from 'pinia';

export interface VisitedTab {
  path: string;
  title: string;
  affix?: boolean;
}

export const useAppStore = defineStore('app', {
  state: () => ({
    sidebarCollapsed: false,
    visitedTabs: [{ path: '/index', title: '监管运营闭环首页', affix: true }] as VisitedTab[],
    activeCaseId: 'DZBL-7',
    nurseDrawerOpen: false,
    grouperDrawerOpen: false,
  }),
  actions: {
    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    },
    syncResponsiveSidebar() {
      this.sidebarCollapsed = window.innerWidth < 1024;
    },
    addTab(path: string, title: string) {
      if (!path || path.startsWith('/login') || path.startsWith('/embed')) return;
      const existing = this.visitedTabs.find((t) => t.path === path);
      if (existing) {
        if (title) existing.title = title;
        return;
      }
      this.visitedTabs.push({ path, title: title || path, affix: path === '/index' });
      if (this.visitedTabs.length > 14) {
        this.visitedTabs.splice(1, 1);
      }
    },
    closeTab(path: string): string | null {
      const idx = this.visitedTabs.findIndex((t) => t.path === path);
      if (idx === -1 || this.visitedTabs[idx].affix) return null;
      this.visitedTabs.splice(idx, 1);
      const fallback = this.visitedTabs[Math.max(0, idx - 1)] || this.visitedTabs[0];
      return fallback?.path || '/index';
    },
    setActiveCase(caseId: string) {
      if (caseId) this.activeCaseId = caseId;
    },
  },
});
