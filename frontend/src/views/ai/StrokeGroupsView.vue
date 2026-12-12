<template>
  <div class="page-container">
    <div class="page-card grp-head">
      <div>
        <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">病种 AI 审核 · 【脑梗死】专项病组</h2>
        <span class="gh-sub">按 ADRG 维护主诊断及其次诊断、手术操作和审核规则（直接驱动病例双线审核引擎）</span>
      </div>
      <el-button type="primary" @click="openEdit()">
        <el-icon style="margin-right: 4px"><Plus /></el-icon> 新增审核病组
      </el-button>
    </div>

    <!-- Search Bar -->
    <div class="page-card" style="margin: 14px 0">
      <el-form :inline="true" :model="filters" size="default" style="margin-bottom: -14px">
        <el-form-item label="关键词">
          <el-input v-model="filters.keyword" placeholder="病组编码 / ADRG / 名称" clearable style="width: 220px" @keyup.enter="loadGroups" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" placeholder="全部" clearable style="width: 130px">
            <el-option label="启用" value="1" />
            <el-option label="停用" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadGroups">查询</el-button>
          <el-button @click="filters.keyword = ''; filters.status = ''; loadGroups()">重置</el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- ADRG Group Cards -->
    <div class="grp-grid" v-loading="loading">
      <article v-for="g in groups" :key="g.id" class="grp-card">
        <div class="gc-top">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="gc-code">{{ g.adrg_code }}</span>
            <strong class="gc-name">{{ g.group_name }}</strong>
          </div>
          <el-tag size="small" :type="g.status ? 'success' : 'info'">{{ g.status ? '启用' : '停用' }}</el-tag>
        </div>

        <div class="gc-mdc">{{ g.mdc_name || 'MDCB 神经系统疾病及功能障碍' }} · 画像：{{ g.audit_profile }}</div>
        <p class="gc-desc">{{ g.description }}</p>

        <div class="gc-foot">
          <div class="gc-badges">
            <!-- Upgraded over prototype: genuinely clickable to manage codings & audit rules! -->
            <el-button size="small" plain type="primary" @click="openConfigDrawer(g, 'codings')">
              编码配置 {{ g.coding_count }}
            </el-button>
            <el-button size="small" plain type="success" @click="openConfigDrawer(g, 'rules')">
              审核规则 {{ g.rule_count }}
            </el-button>
          </div>
          <div class="gc-ops">
            <el-button link type="primary" size="small" @click="openEdit(g)">编辑</el-button>
            <el-button link type="danger" size="small" @click="removeGroup(g)">删除</el-button>
          </div>
        </div>
      </article>
    </div>

    <!-- Add / Edit ADRG Group Dialog (Exact prototype fields) -->
    <el-dialog v-model="editOpen" :title="editForm.id ? '编辑审核病组' : '新增审核病组'" width="580px">
      <el-form :model="editForm" label-width="108px" size="default">
        <el-form-item label="病组编码" required>
          <el-input v-model="editForm.group_code" placeholder="如 STROKE / BR2" />
        </el-form-item>
        <el-form-item label="病组名称" required>
          <el-input v-model="editForm.group_name" placeholder="如 脑卒中（脑梗死）" />
        </el-form-item>
        <el-form-item label="ADRG 编码" required>
          <el-input v-model="editForm.adrg_code" placeholder="如 BR2" />
        </el-form-item>
        <el-form-item label="审核画像">
          <el-select v-model="editForm.audit_profile" style="width: 100%">
            <el-option label="通用骨架" value="通用骨架" />
            <el-option label="神经介入专病骨架" value="神经介入专病骨架" />
            <el-option label="内科脑卒中临床路径骨架" value="内科脑卒中临床路径骨架" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-switch v-model="editForm.statusBool" active-text="启用" inactive-text="停用" />
        </el-form-item>
        <el-form-item label="MDC 分组名称">
          <el-input v-model="editForm.mdc_name" placeholder="可选，如 MDCB 神经系统疾病及功能障碍" />
        </el-form-item>
        <el-form-item label="病组说明">
          <el-input v-model="editForm.description" type="textarea" :rows="3" placeholder="说明该 ADRG 的审核范围" />
        </el-form-item>
        <el-form-item label="排序号">
          <el-input-number v-model="editForm.sort_order" :min="1" :max="999" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editOpen = false">取消</el-button>
        <el-button type="primary" @click="saveGroup">保存病组</el-button>
      </template>
    </el-dialog>

    <!-- Coding Config & Audit Rules Management Drawer -->
    <el-drawer v-model="cfgDrawerOpen" :title="`${activeGroup?.group_name || ''} · 编码与审核规则维护`" size="700px">
      <div v-if="activeGroup">
        <el-tabs v-model="cfgTab">
          <el-tab-pane :label="`编码配置 (${codings.length})`" name="codings">
            <div class="inline-add">
              <el-select v-model="newCoding.coding_type" size="small" style="width: 100px">
                <el-option label="主诊断" value="主诊断" />
                <el-option label="次诊断" value="次诊断" />
                <el-option label="手术操作" value="手术操作" />
              </el-select>
              <el-input v-model="newCoding.code" size="small" placeholder="ICD编码" style="width: 110px" />
              <el-input v-model="newCoding.name" size="small" placeholder="编码名称" style="flex: 1" />
              <el-button size="small" type="primary" @click="addCoding">添加</el-button>
            </div>
            <el-table :data="codings" size="small" border stripe>
              <el-table-column prop="coding_type" label="类别" width="85" />
              <el-table-column prop="code" label="编码" width="110" />
              <el-table-column prop="name" label="名称" min-width="160" />
              <el-table-column prop="remark" label="核查说明" min-width="160" show-overflow-tooltip />
              <el-table-column label="操作" width="70">
                <template #default="{ row }">
                  <el-button link type="danger" size="small" @click="deleteCoding(row.id)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>

          <el-tab-pane :label="`审核规则 (${rules.length})`" name="rules">
            <div class="inline-add" style="flex-wrap: wrap">
              <el-input v-model="newRule.rule_name" size="small" placeholder="规则名称" style="width: 190px" />
              <el-select v-model="newRule.track_type" size="small" style="width: 130px">
                <el-option label="医保合规审核" value="医保合规审核" />
                <el-option label="临床合理性审核" value="临床合理性审核" />
              </el-select>
              <el-select v-model="newRule.severity" size="small" style="width: 110px">
                <el-option label="高严重度" value="高严重度" />
                <el-option label="中严重度" value="中严重度" />
                <el-option label="提示严重度" value="提示严重度" />
              </el-select>
              <el-input v-model="newRule.condition_desc" size="small" placeholder="触发条件描述" style="flex: 1; min-width: 180px" />
              <el-button size="small" type="success" @click="addRule">新增规则</el-button>
            </div>
            <el-table :data="rules" size="small" border stripe>
              <el-table-column prop="rule_code" label="编码" width="90" />
              <el-table-column prop="rule_name" label="规则名称" min-width="150" />
              <el-table-column prop="track_type" label="审核线" width="118" />
              <el-table-column prop="severity" label="级别" width="88" />
              <el-table-column prop="condition_desc" label="校验条件" min-width="180" show-overflow-tooltip />
              <el-table-column label="操作" width="70">
                <template #default="{ row }">
                  <el-button link type="danger" size="small" @click="deleteRule(row.id)">移除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </el-tab-pane>
        </el-tabs>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import request from '@/api/request';

const loading = ref(false);
const groups = ref<any[]>([]);
const filters = reactive({ keyword: '', status: '' });

const editOpen = ref(false);
const editForm = reactive({
  id: 0,
  group_code: '',
  group_name: '',
  adrg_code: '',
  audit_profile: '通用骨架',
  statusBool: true,
  mdc_name: '',
  description: '',
  sort_order: 1,
});

const cfgDrawerOpen = ref(false);
const cfgTab = ref('codings');
const activeGroup = ref<any>(null);
const codings = ref<any[]>([]);
const rules = ref<any[]>([]);

const newCoding = reactive({ coding_type: '主诊断', code: '', name: '', remark: '自定义维护编码' });
const newRule = reactive({ rule_name: '', track_type: '医保合规审核', severity: '中严重度', condition_desc: '', action_tip: '请结合临床记录人工复核' });

async function loadGroups() {
  loading.value = true;
  try {
    const res: any = await request.get('/dga/groups', { params: filters });
    groups.value = res.data || [];
  } finally {
    loading.value = false;
  }
}

function openEdit(g?: any) {
  if (g) {
    editForm.id = g.id;
    editForm.group_code = g.group_code;
    editForm.group_name = g.group_name;
    editForm.adrg_code = g.adrg_code;
    editForm.audit_profile = g.audit_profile || '通用骨架';
    editForm.statusBool = Boolean(g.status);
    editForm.mdc_name = g.mdc_name || '';
    editForm.description = g.description || '';
    editForm.sort_order = g.sort_order || 1;
  } else {
    editForm.id = 0;
    editForm.group_code = '';
    editForm.group_name = '';
    editForm.adrg_code = '';
    editForm.audit_profile = '通用骨架';
    editForm.statusBool = true;
    editForm.mdc_name = 'MDCB 神经系统疾病及功能障碍';
    editForm.description = '';
    editForm.sort_order = groups.value.length + 1;
  }
  editOpen.value = true;
}

async function saveGroup() {
  const payload = { ...editForm, status: editForm.statusBool ? 1 : 0 };
  if (editForm.id) {
    await request.put(`/dga/groups/${editForm.id}`, payload);
    ElMessage.success('审核病组已更新');
  } else {
    await request.post('/dga/groups', payload);
    ElMessage.success('新增审核病组成功');
  }
  editOpen.value = false;
  await loadGroups();
}

async function removeGroup(g: any) {
  await ElMessageBox.confirm(`确认删除审核病组「${g.group_name}」及其关联规则？`, '删除确认', { type: 'warning' });
  await request.delete(`/dga/groups/${g.id}`);
  ElMessage.success('已删除');
  await loadGroups();
}

async function openConfigDrawer(g: any, tab: 'codings' | 'rules') {
  activeGroup.value = g;
  cfgTab.value = tab;
  cfgDrawerOpen.value = true;
  await loadGroupDetail(g.id);
}

async function loadGroupDetail(groupId: number) {
  const res: any = await request.get(`/dga/groups/${groupId}/detail`);
  codings.value = res.data?.codings || [];
  rules.value = res.data?.rules || [];
}

async function addCoding() {
  if (!activeGroup.value || !newCoding.code || !newCoding.name) {
    ElMessage.warning('请填写编码与名称');
    return;
  }
  await request.post(`/dga/groups/${activeGroup.value.id}/codings`, newCoding);
  newCoding.code = '';
  newCoding.name = '';
  await loadGroupDetail(activeGroup.value.id);
  await loadGroups();
}

async function deleteCoding(id: number) {
  await request.delete(`/dga/codings/${id}`);
  await loadGroupDetail(activeGroup.value.id);
  await loadGroups();
}

async function addRule() {
  if (!activeGroup.value || !newRule.rule_name) {
    ElMessage.warning('请填写规则名称');
    return;
  }
  await request.post(`/dga/groups/${activeGroup.value.id}/rules`, newRule);
  newRule.rule_name = '';
  newRule.condition_desc = '';
  await loadGroupDetail(activeGroup.value.id);
  await loadGroups();
}

async function deleteRule(id: number) {
  await request.delete(`/dga/rules/${id}`);
  await loadGroupDetail(activeGroup.value.id);
  await loadGroups();
}

onMounted(() => loadGroups());
</script>

<style scoped>
.grp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.gh-sub {
  font-size: 12.5px;
  color: #64748b;
}
.grp-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}
.grp-card {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 12px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.gc-code {
  background: #eaf3ff;
  color: #1565c0;
  font-weight: 800;
  font-size: 13px;
  padding: 2px 9px;
  border-radius: 6px;
}
.gc-name {
  font-size: 15.5px;
  color: #0f172a;
}
.gc-mdc {
  font-size: 12px;
  color: #64748b;
}
.gc-desc {
  margin: 0;
  font-size: 13px;
  color: #334155;
  line-height: 1.65;
  flex: 1;
}
.gc-foot {
  padding-top: 10px;
  border-top: 1px dashed #e2eaf4;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.gc-badges {
  display: flex;
  gap: 8px;
}
.inline-add {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
</style>
