<template>
  <div class="page-container" v-loading="loading">
    <div class="page-card" style="margin-bottom: 14px">
      <div class="tk-head">
        <div>
          <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">智能体任务台账</h2>
          <span class="tk-sub">查看本人由智能中枢发起的真实任务、执行状态和可追溯工具调用结果</span>
        </div>
        <div style="display:flex;gap:8px;">
          <el-button plain @click="loadTasks">刷新</el-button>
          <el-button type="primary" @click="router.push('/contest/chat/hub')">进入智能中枢发起任务</el-button>
        </div>
      </div>
    </div>

    <!-- 3 KPI Cards -->
    <div class="tk-kpis">
      <div class="tk-card">
        <span>本人未过期任务</span>
        <strong>{{ kpis.activeTotal }}</strong>
      </div>
      <div class="tk-card blue">
        <span>当前页执行中</span>
        <strong>{{ kpis.runningCount }}</strong>
      </div>
      <div class="tk-card amber">
        <span>当前页待复核</span>
        <strong>{{ kpis.pendingReviewCount }}</strong>
      </div>
    </div>

    <!-- Task Ledger Table -->
    <div class="page-card">
      <div v-if="list.length === 0" class="empty-box">
        <el-empty description="还没有协同任务">
          <el-button type="primary" @click="router.push('/contest/chat/hub')">进入智能中枢</el-button>
        </el-empty>
      </div>
      <el-table v-else :data="list" size="small" border stripe>
        <el-table-column prop="taskId" label="任务编号" width="130" />
        <el-table-column prop="title" label="任务目标" min-width="200" />
        <el-table-column label="协同智能体" width="180">
          <template #default="{ row }">
            <el-tag
              v-for="a in row.routedAgents"
              :key="a.code"
              size="small"
              style="margin: 2px"
            >
              {{ a.name }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="caseId" label="关联病例" width="100">
          <template #default="{ row }">
            <el-button v-if="row.caseId" link type="primary" @click="router.push(`/contest/cases/${row.caseId}`)">
              {{ row.caseId }}
            </el-button>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 'WAITING_REVIEW' ? 'warning' : 'success'">
              {{ row.status === 'WAITING_REVIEW' ? '待人工复核' : '已完成' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="resultSummary" label="执行摘要" min-width="240" show-overflow-tooltip />
        <el-table-column prop="updatedAt" label="更新时间" width="155" />
        <el-table-column label="操作" width="155" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="selectedTask = row; drawerOpen = true">追溯详情</el-button>
            <el-button
              v-if="row.needsReview"
              link
              type="success"
              size="small"
              @click="confirmReview(row.taskId)"
            >
              确认复核
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-drawer v-model="drawerOpen" title="任务可追溯执行详情" size="500px">
      <div v-if="selectedTask" class="td-wrap">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="任务编号">{{ selectedTask.taskId }}</el-descriptions-item>
          <el-descriptions-item label="原始目标">{{ selectedTask.goal }}</el-descriptions-item>
          <el-descriptions-item label="关联病例">{{ selectedTask.caseId || '无' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ selectedTask.createdAt }}</el-descriptions-item>
          <el-descriptions-item label="结果摘要">{{ selectedTask.resultSummary }}</el-descriptions-item>
        </el-descriptions>

        <h4 style="margin: 16px 0 8px; color: #0f3b78">受控工具调用轨迹</h4>
        <div v-for="(t, i) in selectedTask.trace" :key="i" class="tr-box">
          <code>{{ t.tool }}</code>
          <el-tag size="small" type="success">{{ t.status }}</el-tag>
          <p>{{ t.summary }}</p>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';

const router = useRouter();
const loading = ref(false);
const list = ref<any[]>([]);
const kpis = reactive({ activeTotal: 0, runningCount: 0, pendingReviewCount: 0 });
const drawerOpen = ref(false);
const selectedTask = ref<any>(null);

async function loadTasks() {
  loading.value = true;
  try {
    const res: any = await request.get('/contest/tasks');
    Object.assign(kpis, res.data?.kpis || {});
    list.value = res.data?.list || [];
  } finally {
    loading.value = false;
  }
}

async function confirmReview(taskId: string) {
  await request.post(`/contest/tasks/${taskId}/review`);
  ElMessage.success('已完成人工复核确认');
  await loadTasks();
}

onMounted(() => loadTasks());
</script>

<style scoped>
.tk-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.tk-sub {
  font-size: 12.5px;
  color: #64748b;
}
.tk-kpis {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-bottom: 14px;
}
.tk-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 16px 20px;
}
.tk-card span {
  display: block;
  font-size: 12.5px;
  color: #64748b;
}
.tk-card strong {
  display: block;
  font-size: 26px;
  color: #0f3b78;
  margin-top: 4px;
}
.tk-card.blue strong { color: #2563eb; }
.tk-card.amber strong { color: #d97706; }

.tr-box {
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 10px;
  margin-bottom: 8px;
  background: #f8fbff;
}
.tr-box p {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: #475569;
}
</style>
