import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router';
import MainLayout from '../layout/MainLayout.vue';
import { useAppStore } from '../stores/app';
import { useAuthStore } from '../stores/auth';

const routes: RouteRecordRaw[] = [
  { path: '/login', name: 'Login', component: () => import('../views/LoginView.vue'), meta: { public: true, title: '系统登录' } },
  { path: '/embed/drg-prior', name: 'WandaPriorEmbed', component: () => import('../views/embed/WandaPriorEmbedView.vue'), meta: { public: true, title: 'DRG事前预警与质控嵌入页' } },
  { path: '/embed/his-appeals', name: 'HisAppealsEmbed', component: () => import('../views/embed/HisAppealsEmbedView.vue'), meta: { public: true, title: 'HIS医生工作站-待申诉违规单' } },
  { path: '/portal', name: 'UnifiedPortal', component: () => import('../views/PortalView.vue'), meta: { title: '统一应用门户' } },
  { path: '/bigscreen/drg-command', name: 'DrgCommandScreen', component: () => import('../views/bigscreen/DrgCommandScreenView.vue'), meta: { title: 'DRG智能运营指挥大屏' } },
  { path: '/bigscreen/perf-screen', name: 'PerfBigScreen', component: () => import('../views/bigscreen/PerfBigScreenView.vue'), meta: { title: '绩效管理指挥大屏' } },
  { path: '/bigscreen/inpatient-screen', name: 'InpatientBigScreen', component: () => import('../views/bigscreen/InpatientBigScreenView.vue'), meta: { title: '住院运行指挥大屏' } },
  { path: '/bigscreen/econ-screen', name: 'EconBigScreen', component: () => import('../views/bigscreen/EconBigScreenView.vue'), meta: { title: '经济运营指挥大屏' } },
  { path: '/bigscreen/er-ops-screen', name: 'ErOpsBigScreen', component: () => import('../views/bigscreen/ErOpsBigScreenView.vue'), meta: { title: '急诊运营指挥大屏' } },
  { path: '/bigscreen/er-biz-screen', name: 'ErBizBigScreen', component: () => import('../views/bigscreen/ErBizBigScreenView.vue'), meta: { title: '急诊业务实时大屏' } },
  {
    path: '/',
    component: MainLayout,
    redirect: '/index',
    children: [
      // Module 0: AI 智能监管与运营协同 (14 Modules + Sub-Workbenches)
      { path: 'index', name: 'Index', component: () => import('../views/ai/HomeView.vue'), meta: { title: '监管运营闭环首页', module: 'AI智能监管与运营协同' } },
      { path: 'contest/home', name: 'AgentPanorama', component: () => import('../views/ai/AgentPanoramaView.vue'), meta: { title: '智能体全景指挥中枢', module: 'AI智能监管与运营协同' } },
      { path: 'contest/chat/hub', name: 'AgentHubChat', component: () => import('../views/ai/AgentChatView.vue'), meta: { title: 'AI 中枢协同对话', module: 'AI智能监管与运营协同', activeMenu: '/contest/home' } },
      { path: 'contest/chat/:agentCode', name: 'AgentDirectChat', component: () => import('../views/ai/AgentChatView.vue'), meta: { title: '专业智能体对话', module: 'AI智能监管与运营协同', activeMenu: '/contest/home' } },
      { path: 'contest/cases', name: 'CasesArchive', component: () => import('../views/ai/CasesArchiveView.vue'), meta: { title: '电子病历工作台', module: 'AI智能监管与运营协同' } },
      { path: 'contest/cases/:caseId', name: 'CaseWorkbench', component: () => import('../views/ai/CaseWorkbenchView.vue'), meta: { title: '病历工作台', module: 'AI智能监管与运营协同', activeMenu: '/contest/cases' } },
      { path: 'contest/audit', name: 'AiAudit', component: () => import('../views/ai/AuditSelectView.vue'), meta: { title: '病例双线AI审核', module: 'AI智能监管与运营协同' } },
      { path: 'contest/cases/:caseId/audit', name: 'CaseAudit', component: () => import('../views/ai/AuditSelectView.vue'), meta: { title: '病例双线审核详情', module: 'AI智能监管与运营协同', activeMenu: '/contest/audit' } },
      { path: 'contest/pre-grouping', name: 'PreGrouping', component: () => import('../views/ai/PreGroupingView.vue'), meta: { title: 'DRG 2.0 预分组助手', module: 'AI智能监管与运营协同' } },
      { path: 'contest/portrait', name: 'Portrait', component: () => import('../views/ai/PortraitView.vue'), meta: { title: 'DRG 多维病组画像', module: 'AI智能监管与运营协同' } },
      { path: 'contest/decision', name: 'Decision', component: () => import('../views/ai/DecisionCatalogView.vue'), meta: { title: '运营辅助决策目录', module: 'AI智能监管与运营协同' } },
      { path: 'contest/images', name: 'CloudImages', component: () => import('../views/ai/CloudImagingView.vue'), meta: { title: '云影像比较中心', module: 'AI智能监管与运营协同' } },
      { path: 'contest/reports', name: 'Reports', component: () => import('../views/ai/ReportsCenterView.vue'), meta: { title: '专题PDF报告中心', module: 'AI智能监管与运营协同' } },
      { path: 'contest/tasks', name: 'AgentTasks', component: () => import('../views/ai/AgentTasksView.vue'), meta: { title: '智能体协同任务', module: 'AI智能监管与运营协同' } },
      { path: 'contest/agents', name: 'AgentConfig', component: () => import('../views/ai/AgentConfigListView.vue'), meta: { title: 'Agent配置与运行日志', module: 'AI智能监管与运营协同' } },
      { path: 'contest/agents/:agentCode/configure', name: 'AgentConfigure', component: () => import('../views/ai/AgentConfigureView.vue'), meta: { title: 'Agent配置详情', module: 'AI智能监管与运营协同', activeMenu: '/contest/agents' } },
      { path: 'groups', name: 'StrokeGroups', component: () => import('../views/ai/StrokeGroupsView.vue'), meta: { title: '【脑梗死】专项病组', module: 'AI智能监管与运营协同' } },
      { path: 'vue3/ai-assistant', name: 'PolicyAssistant', component: () => import('../views/ai/PolicyAssistantView.vue'), meta: { title: '医保政策AI助手', module: 'AI智能监管与运营协同' } },
      { path: 'knowledge-base', name: 'KnowledgeBase', component: () => import('../views/ai/KnowledgeBaseView.vue'), meta: { title: '医保文件向量库', module: 'AI智能监管与运营协同' } },

      // Module 1: DRG运营分析管理
      { path: 'drg-ops/inpatient', name: 'DrgInpatient', component: () => import('../views/drgOps/InpatientMonitorView.vue'), meta: { title: '在院管理与监测', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/cockpit', name: 'DrgCockpit', component: () => import('../views/drgOps/DrgCockpitView.vue'), meta: { title: 'DRG驾驶舱', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/departments', name: 'DrgDepartments', component: () => import('../views/drgOps/DeptAnalysisView.vue'), meta: { title: '科室综合分析', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/drg-groups', name: 'DrgGroups', component: () => import('../views/drgOps/DrgGroupAnalysisView.vue'), meta: { title: '病组综合分析', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/med-groups', name: 'DrgMedGroups', component: () => import('../views/drgOps/MedGroupDoctorView.vue'), meta: { title: '医疗组与医生分析', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/topics', name: 'DrgTopics', component: () => import('../views/drgOps/TopicsAnalysisView.vue'), meta: { title: '专题分析', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/query', name: 'DrgQuery', component: () => import('../views/drgOps/ComprehensiveQueryView.vue'), meta: { title: '综合查询与下载', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/settlement', name: 'DrgSettlement', component: () => import('../views/drgOps/SettlementManageView.vue'), meta: { title: '医保结算导入与核对', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/policies', name: 'DrgPolicies', component: () => import('../views/drgOps/LocalPolicyView.vue'), meta: { title: '本地政策适配', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/cost-accounting', name: 'DrgCostAccounting', component: () => import('../views/drgOps/CostAccountingView.vue'), meta: { title: 'DRG全成本核算与分组器', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/consumables', name: 'DrgConsumables', component: () => import('../views/drgOps/ConsumableAnalysisView.vue'), meta: { title: 'DRG耗材精细化分析', module: 'DRG运营分析管理' } },
      { path: 'drg-ops/key-diseases', name: 'DrgKeyDiseases', component: () => import('../views/drgOps/KeyDiseaseBudgetView.vue'), meta: { title: '年度重点病种预算管理', module: 'DRG运营分析管理' } },

      // Module 2: 病案首页质控系统
      { path: 'emr-qc/embed', name: 'EmrEmbed', component: () => import('../views/emrQc/EmrEmbedView.vue'), meta: { title: '第三方嵌入实时质控', module: '病案首页质控系统' } },
      { path: 'emr-qc/issues', name: 'EmrIssues', component: () => import('../views/emrQc/EmrIssuesView.vue'), meta: { title: '首页问题检测', module: '病案首页质控系统' } },
      { path: 'emr-qc/risk-cases', name: 'EmrRisk', component: () => import('../views/emrQc/EmrRiskView.vue'), meta: { title: '风险病例核查', module: '病案首页质控系统' } },
      { path: 'emr-qc/sampling', name: 'EmrSampling', component: () => import('../views/emrQc/EmrSamplingView.vue'), meta: { title: '病例抽样互查', module: '病案首页质控系统' } },
      { path: 'emr-qc/dual-screen', name: 'EmrDualScreen', component: () => import('../views/emrQc/DualScreenQcView.vue'), meta: { title: '同屏质控（病案/清单）', module: '病案首页质控系统' } },
      { path: 'emr-qc/stats', name: 'EmrStats', component: () => import('../views/emrQc/EmrStatsView.vue'), meta: { title: '质控统计分析', module: '病案首页质控系统' } },
      { path: 'emr-qc/settings', name: 'EmrSettings', component: () => import('../views/emrQc/EmrSettingsView.vue'), meta: { title: '病案质控系统设置', module: '病案首页质控系统' } },

      // Module 3: 医保结算清单质控系统
      { path: 'setl-qc/audit', name: 'SetlAudit', component: () => import('../views/setlQc/SetlAuditView.vue'), meta: { title: '清单生成与审核', module: '医保结算清单质控系统' } },
      { path: 'setl-qc/messages', name: 'SetlMessages', component: () => import('../views/setlQc/SetlMessagesView.vue'), meta: { title: '消息中心（批注提醒）', module: '医保结算清单质控系统' } },
      { path: 'setl-qc/stats', name: 'SetlStats', component: () => import('../views/setlQc/SetlStatsView.vue'), meta: { title: '清单统计分析', module: '医保结算清单质控系统' } },
      { path: 'setl-qc/archives', name: 'SetlArchives', component: () => import('../views/setlQc/SetlArchiveView.vue'), meta: { title: '清单归档管理', module: '医保结算清单质控系统' } },
      { path: 'setl-qc/settings', name: 'SetlSettings', component: () => import('../views/setlQc/SetlSettingsView.vue'), meta: { title: '质控规则与流程设置', module: '医保结算清单质控系统' } },

      // Module 4: 医保结算清单上报服务
      { path: 'setl-upload/manage', name: 'UploadManage', component: () => import('../views/setlUpload/UploadManageView.vue'), meta: { title: '医保上报管理', module: '医保结算清单上报服务' } },
      { path: 'setl-upload/gateway', name: 'UploadGateway', component: () => import('../views/setlUpload/UploadGatewayView.vue'), meta: { title: '医保局接口与多院区配置', module: '医保结算清单上报服务' } },
      { path: 'setl-upload/service', name: 'UploadService', component: () => import('../views/setlUpload/UploadServiceView.vue'), meta: { title: '全流程上传与异常工单', module: '医保结算清单上报服务' } },

      // Module 5: 医保智能审核管理
      { path: 'smart-audit/realtime', name: 'AuditRealtime', component: () => import('../views/smartAudit/RealtimeAuditView.vue'), meta: { title: 'HIS/EMR实时审核仿真', module: '医保智能审核管理' } },
      { path: 'smart-audit/warnings', name: 'AuditWarnings', component: () => import('../views/smartAudit/WarningsPostAuditView.vue'), meta: { title: '在院预警与事后扣款审核', module: '医保智能审核管理' } },
      { path: 'smart-audit/appeals', name: 'AuditAppeals', component: () => import('../views/smartAudit/ViolationAppealsView.vue'), meta: { title: '违规单导入与申诉反馈', module: '医保智能审核管理' } },
      { path: 'smart-audit/stats', name: 'AuditStats', component: () => import('../views/smartAudit/AuditStatsView.vue'), meta: { title: '违规统计分析', module: '医保智能审核管理' } },
      { path: 'smart-audit/rules', name: 'AuditRules', component: () => import('../views/smartAudit/AuditRulesView.vue'), meta: { title: '审核规则与白名单管理', module: '医保智能审核管理' } },
      { path: 'smart-audit/self-check', name: 'AuditSelfCheck', component: () => import('../views/smartAudit/SelfCheckView.vue'), meta: { title: '自查自纠与飞检共享库', module: '医保智能审核管理' } },

      // Module 7: 全院综合绩效与经济运营
      { path: 'perf/national-exam', name: 'NationalPerf', component: () => import('../views/hospitalOps/NationalPerfView.vue'), meta: { title: '综合绩效管理(国考/单病种)', module: '全院绩效与经济运营' } },
      { path: 'econ-ops/overview', name: 'EconOps', component: () => import('../views/hospitalOps/EconOpsView.vue'), meta: { title: '全院经济运营管理', module: '全院绩效与经济运营' } },
      { path: 'clinical/ent-handover', name: 'EntHandover', component: () => import('../views/hospitalOps/EntHandoverView.vue'), meta: { title: '五官科临床交班白板', module: '全院绩效与经济运营' } },

      // Module 6: 系统权限管理
      { path: 'system/users', name: 'SysUsers', component: () => import('../views/system/UserManageView.vue'), meta: { title: '用户管理', module: '系统权限管理' } },
      { path: 'system/roles', name: 'SysRoles', component: () => import('../views/system/RoleMenuManageView.vue'), meta: { title: '角色与菜单管理', module: '系统权限管理' } },
      { path: 'system/branding', name: 'SysBranding', component: () => import('../views/system/BrandingConfigView.vue'), meta: { title: '机构与品牌配置', module: '系统权限管理' } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/index' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const token = localStorage.getItem('drg_token');
  if (!to.meta.public && !token) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }
  if (to.path === '/login' && token) {
    return { path: '/index' };
  }
  if (token && !to.meta.public) {
    const auth = useAuthStore();
    if (!auth.user || auth.menus.length === 0) {
      try {
        await auth.fetchMe();
      } catch {
        auth.logout();
        return { path: '/login', query: { redirect: to.fullPath } };
      }
    }
    const app = useAppStore();
    let title = String(to.meta.title || '');
    if (to.params.caseId) {
      app.setActiveCase(String(to.params.caseId));
      title = `${title} · ${to.params.caseId}`;
    } else if (to.params.agentCode) {
      title = `${title} · ${to.params.agentCode}`;
    }
    app.addTab(to.path, title);
  }
  return true;
});

export default router;
