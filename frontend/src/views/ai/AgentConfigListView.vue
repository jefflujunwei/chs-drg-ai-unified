<template>
  <div class="page-container">
    <div class="page-card" style="margin-bottom: 14px">
      <div class="ac-head">
        <div>
          <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">Agent 配置与运行时治理</h2>
          <span class="ac-sub">统一管理 8 大智能体提示词草稿、工具绑定、安全运行预算、发布版本及全量运行日志</span>
        </div>
        <el-button type="primary" plain @click="router.push('/contest/home')">打开智能体全景</el-button>
      </div>
    </div>

    <div class="page-card">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane :label="`智能体 (${stats.total})`" name="agents">
          <div class="filter-bar">
            <el-radio-group v-model="statusFilter" size="small" @change="loadAgents">
              <el-radio-button value="ALL">全部 {{ stats.total }}</el-radio-button>
              <el-radio-button value="PUBLISHED">已发布 {{ stats.publishedCount }}</el-radio-button>
              <el-radio-button value="UNPUBLISHED">未发布 {{ stats.unpublishedCount }}</el-radio-button>
            </el-radio-group>
            <el-input
              v-model="keyword"
              size="small"
              placeholder="搜索 Agent 名称、编码或职责"
              clearable
              style="width: 240px"
              @input="loadAgents"
            />
          </div>

          <div class="agent-grid" v-loading="loading">
            <article v-for="a in agents" :key="a.agentCode" class="agent-card">
              <div class="ag-top">
                <div>
                  <strong class="ag-name">{{ a.agentName }}</strong>
                  <code class="ag-code">{{ a.agentCode }}</code>
                </div>
                <el-tag size="small" :type="a.enabled ? 'success' : 'info'">
                  {{ a.enabled ? '已发布 · 已启用' : '已发布 · 未启用' }}
                </el-tag>
              </div>
              <div class="ag-domain">{{ a.domainName }} · {{ a.runMode }}</div>
              <p class="ag-desc">{{ a.description }}</p>
              <div class="ag-caps">
                <el-tag v-for="cap in a.capabilities" :key="cap" size="small" effect="plain">{{ cap }}</el-tag>
              </div>
              <div class="ag-foot">
                <span class="ag-ver">版本 {{ a.publishedVersion }}</span>
                <div style="display:flex;gap:6px;">
                  <el-button
                    size="small"
                    plain
                    :type="a.enabled ? 'warning' : 'success'"
                    @click="toggleAgent(a)"
                  >
                    {{ a.enabled ? '停用' : '启用' }}
                  </el-button>
                  <el-button
                    size="small"
                    type="primary"
                    @click="router.push(`/contest/agents/${a.agentCode}/configure`)"
                  >
                    配置与调试
                  </el-button>
                </div>
              </div>
            </article>
          </div>
        </el-tab-pane>

        <!-- Fixed Run Logs Tab (worked reliably instead of prototype error!) -->
        <el-tab-pane :label="`运行记录 (${logs.length})`" name="logs">
          <el-form :inline="true" :model="logFilter" size="small" style="margin-bottom: 10px">
            <el-form-item label="智能体">
              <el-select v-model="logFilter.agentCode" clearable placeholder="全部智能体" style="width: 155px">
                <el-option v-for="a in agents" :key="a.agentCode" :label="a.agentName" :value="a.agentCode" />
              </el-select>
            </el-form-item>
            <el-form-item label="运行模式">
              <el-select v-model="logFilter.runMode" clearable placeholder="全部模式" style="width: 150px">
                <el-option label="HUB_CHAT" value="HUB_CHAT" />
                <el-option label="AGENT_CHAT" value="AGENT_CHAT" />
                <el-option label="CONTROLLED_RUN" value="CONTROLLED_RUN" />
                <el-option label="READ_ONLY_RUN" value="READ_ONLY_RUN" />
                <el-option label="DEBUG_SANDBOX" value="DEBUG_SANDBOX" />
                <el-option label="NURSE_DRAWER" value="NURSE_DRAWER" />
              </el-select>
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="logFilter.status" clearable placeholder="全部" style="width: 120px">
                <el-option label="SUCCEEDED" value="SUCCEEDED" />
                <el-option label="FAILED" value="FAILED" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadLogs">查询记录</el-button>
              <el-button @click="logFilter.agentCode=''; logFilter.runMode=''; logFilter.status=''; loadLogs()">重置</el-button>
            </el-form-item>
          </el-form>

          <el-table :data="logs" v-loading="logsLoading" size="small" border stripe>
            <el-table-column prop="runId" label="运行编号" width="120" />
            <el-table-column prop="agentName" label="智能体" width="105" />
            <el-table-column prop="runMode" label="运行模式" width="135" />
            <el-table-column label="状态" width="98">
              <template #default="{ row }">
                <el-tag size="small" type="success">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="caseId" label="病例" width="90">
              <template #default="{ row }">{{ row.caseId || '—' }}</template>
            </el-table-column>
            <el-table-column prop="inputSummary" label="输入摘要" min-width="200" show-overflow-tooltip />
            <el-table-column prop="outputSummary" label="输出摘要" min-width="220" show-overflow-tooltip />
            <el-table-column label="耗时" width="82">
              <template #default="{ row }">{{ row.durationMs }}ms</template>
            </el-table-column>
            <el-table-column prop="createdAt" label="执行时间" width="155" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';

const router = useRouter();
const activeTab = ref('agents');
const loading = ref(false);
const logsLoading = ref(false);
const keyword = ref('');
const statusFilter = ref('ALL');
const agents = ref<any[]>([]);
const logs = ref<any[]>([]);
const stats = reactive({ total: 8, publishedCount: 8, unpublishedCount: 0 });
const logFilter = reactive({ agentCode: '', runMode: '', status: '' });

async function loadAgents() {
  loading.value = true;
  try {
    const res: any = await request.get('/contest/agents', {
      params: { keyword: keyword.value, status: statusFilter.value },
    });
    agents.value = res.data?.list || [];
    stats.total = res.data?.total ?? 8;
    stats.publishedCount = res.data?.publishedCount ?? 8;
    stats.unpublishedCount = res.data?.unpublishedCount ?? 0;
  } finally {
    loading.value = false;
  }
}

async function loadLogs() {
  logsLoading.value = true;
  try {
    const res: any = await request.get('/contest/agents/run-logs', { params: logFilter });
    logs.value = res.data || [];
  } finally {
    logsLoading.value = false;
  }
}

async function toggleAgent(a: any) {
  await request.post(`/contest/agents/${a.agentCode}/toggle`, { enabled: !a.enabled });
  ElMessage.success(a.enabled ? `已停用 ${a.agentName}` : `已启用 ${a.agentName}`);
  await loadAgents();
}

function onTabChange(name: string | number) {
  if (name === 'logs') loadLogs();
}

onMounted(async () => {
  await loadAgents();
  await loadLogs();
});
</script>

<style scoped>
.ac-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.ac-sub {
  font-size: 12.5px;
  color: #64748b;
}
.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  flex-wrap: wrap;
  gap: 10px;
}
.agent-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}
.agent-card {
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 16px;
  background: #fafcff;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ag-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.ag-name {
  font-size: 15.5px;
  color: #0f3b78;
  margin-right: 8px;
}
.ag-code {
  font-size: 11.5px;
  background: #eef2ff;
  color: #3730a3;
  padding: 2px 6px;
  border-radius: 4px;
}
.ag-domain {
  font-size: 12px;
  color: #64748b;
}
.ag-desc {
  margin: 0;
  font-size: 13px;
  color: #334155;
}
.ag-caps {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ag-foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px dashed #dce6f2;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ag-ver {
  font-size: 11.5px;
  color: #64748b;
  font-family: Consolas, monospace;
}
</style>
