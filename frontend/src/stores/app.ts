import { defineStore } from 'pinia';
import request from '../api/request';

export interface VisitedTab {
  path: string;
  title: string;
  affix?: boolean;
}

export interface BrandingConfig {
  hospitalName: string;
  hospitalShortName: string;
  campusSubtitle: string;
  systemTitle: string;
  loginTitle: string;
  browserTitle: string;
  sidebarTitle: string;
  sidebarSubTitle: string;
  defaultEntry?: '/index' | '/portal';
  footerContent: string;
  updatedAt?: string;
}

const DEFAULT_BRANDING: BrandingConfig = {
  hospitalName: '中国人民解放军海军军医大学第三附属医院',
  hospitalShortName: '海军军医大学第三附属医院',
  campusSubtitle: '杨浦院区 / 嘉定院区',
  systemTitle: '大病保险AI智能运营综合管理系统',
  loginTitle: '基于 AI 数智技术的\nDRG支付与智能监管协同平台',
  browserTitle: 'CHS-DRG 支付管理与AI智能监管运营协同一体化平台',
  sidebarTitle: 'CHS-DRG · AI协同',
  sidebarSubTitle: '海军军医大学第三附属医院',
  defaultEntry: '/index',
  footerContent:
    'Copyright © 2025-2026 中国人民解放军海军军医大学第三附属医院 · CHS-DRG 支付管理与AI智能监管运营协同一体化平台. All Rights Reserved.',
};

const savedWidth = Number(localStorage.getItem('drg_sidebar_width') || 228);
const savedMode = (localStorage.getItem('drg_sidebar_mode') || 'expanded') as 'expanded' | 'collapsed' | 'hidden';

export const useAppStore = defineStore('app', {
  state: () => ({
    sidebarWidth: Math.min(340, Math.max(180, Number.isFinite(savedWidth) ? savedWidth : 228)),
    sidebarMode: (['expanded', 'collapsed', 'hidden'].includes(savedMode) ? savedMode : 'expanded') as
      | 'expanded'
      | 'collapsed'
      | 'hidden',
    visitedTabs: [{ path: '/index', title: '监管运营闭环首页', affix: true }] as VisitedTab[],
    activeDomain: 'all' as 'all' | 'ai' | 'drg' | 'qc' | 'audit' | 'hosp',
    activeCaseId: 'DZBL-7',
    nurseDrawerOpen: false,
    grouperDrawerOpen: false,
    branding: { ...DEFAULT_BRANDING } as BrandingConfig,
    brandingLoaded: false,
  }),
  getters: {
    sidebarCollapsed(state): boolean {
      return state.sidebarMode === 'collapsed';
    },
    effectiveSidebarPx(state): number {
      if (state.sidebarMode === 'hidden') return 0;
      if (state.sidebarMode === 'collapsed') return 60;
      return state.sidebarWidth;
    },
  },
  actions: {
    setSidebarWidth(px: number) {
      const clamped = Math.round(Math.min(340, Math.max(180, px)));
      this.sidebarWidth = clamped;
      this.sidebarMode = 'expanded';
      localStorage.setItem('drg_sidebar_width', String(clamped));
      localStorage.setItem('drg_sidebar_mode', 'expanded');
    },
    toggleSidebar() {
      if (this.sidebarMode === 'expanded') {
        this.sidebarMode = 'collapsed';
      } else {
        this.sidebarMode = 'expanded';
      }
      localStorage.setItem('drg_sidebar_mode', this.sidebarMode);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    },
    toggleSidebarHidden() {
      this.sidebarMode = this.sidebarMode === 'hidden' ? 'expanded' : 'hidden';
      localStorage.setItem('drg_sidebar_mode', this.sidebarMode);
      setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    },
    resetSidebarWidth() {
      this.sidebarWidth = 228;
      this.sidebarMode = 'expanded';
      localStorage.setItem('drg_sidebar_width', '228');
      localStorage.setItem('drg_sidebar_mode', 'expanded');
      setTimeout(() => window.dispatchEvent(new Event('resize')), 220);
    },
    syncResponsiveSidebar() {
      if (window.innerWidth < 1024 && this.sidebarMode === 'expanded') {
        this.sidebarMode = 'collapsed';
      }
    },
    async fetchBranding(force = false) {
      if (this.brandingLoaded && !force) return;
      try {
        const res: any = await request.get('/branding/public');
        if (res.data) {
          this.branding = { ...DEFAULT_BRANDING, ...res.data };
          this.brandingLoaded = true;
          if (this.branding.browserTitle) {
            document.title = `${this.branding.hospitalShortName || this.branding.hospitalName} · ${this.branding.browserTitle}`;
          }
        }
      } catch {
        // fallback to defaults
      }
    },
    async saveBranding(payload: Partial<BrandingConfig>) {
      const res: any = await request.put('/branding', payload);
      if (res.data) {
        this.branding = { ...DEFAULT_BRANDING, ...res.data };
        this.brandingLoaded = true;
        if (this.branding.browserTitle) {
          document.title = `${this.branding.hospitalShortName || this.branding.hospitalName} · ${this.branding.browserTitle}`;
        }
      }
      return res;
    },
    addTab(path: string, title: string) {
      if (!path || path.startsWith('/login') || path.startsWith('/embed') || path.startsWith('/portal') || path.startsWith('/bigscreen')) return;
      const existing = this.visitedTabs.find((t) => t.path === path);
      if (existing) {
        if (title) existing.title = title;
        return;
      }
      this.visitedTabs.push({ path, title: title || path, affix: path === '/index' });
      if (this.visitedTabs.length > 10) {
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
    closeOtherTabs(currentPath: string) {
      this.visitedTabs = this.visitedTabs.filter((t) => t.affix || t.path === currentPath);
    },
    closeAllTabs(): string {
      this.visitedTabs = this.visitedTabs.filter((t) => t.affix);
      return this.visitedTabs[0]?.path || '/index';
    },
    setActiveDomain(domain: 'all' | 'ai' | 'drg' | 'qc' | 'audit' | 'hosp') {
      this.activeDomain = domain;
    },
    setActiveCase(caseId: string) {
      if (caseId) this.activeCaseId = caseId;
    },
  },
});
