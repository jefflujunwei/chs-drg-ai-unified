<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>结算清单质控规则与审核流程设置</h2>
        <p>配置专家知识库规则、支付专项规则、费用专项规则与提示规则（支持批量启停），并自定义多节点清单审核流程与自动审核条件</p>
      </div>
    </div>

    <div class="panel-card">
      <el-tabs v-model="tab">
        <!-- Item 50: 清单质控规则 -->
        <el-tab-pane label="医保结算清单质控规则" name="rules">
          <div class="filter-bar">
            <el-radio-group v-model="scene" size="small" @change="loadRules">
              <el-radio-button value="">全部规则</el-radio-button>
              <el-radio-button value="expert_kb">专家知识库规则</el-radio-button>
              <el-radio-button value="pay_special">支付专项规则</el-radio-button>
              <el-radio-button value="fee_special">费用专项规则</el-radio-button>
              <el-radio-button value="hint">提示规则</el-radio-button>
            </el-radio-group>
            <el-button type="success" size="small" :disabled="selectedIds.length === 0" @click="batchToggle(1)">批量启用 ({{ selectedIds.length }})</el-button>
            <el-button type="danger" plain size="small" :disabled="selectedIds.length === 0" @click="batchToggle(0)">批量停用</el-button>
          </div>
          <el-table :data="rules" border size="small" @selection-change="(rows: any[]) => (selectedIds = rows.map((r) => r.id))">
            <el-table-column type="selection" width="44" />
            <el-table-column prop="rule_code" label="规则编码" width="110" />
            <el-table-column prop="rule_name" label="规则名称" min-width="240" />
            <el-table-column prop="scene" label="专项分类" width="130">
              <template #default="{ row }">
                <el-tag size="small">{{ sceneLabel(row.scene) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="severity" label="级别" width="90" />
            <el-table-column label="启用开关" width="95" align="center">
              <template #default="{ row }">
                <el-switch :model-value="Number(row.enabled) === 1" @change="(v: any) => toggleOne(row, Boolean(v))" />
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Item 51: 清单流程设置 & 自动审核条件 -->
        <el-tab-pane label="清单审核流程与自动审核条件设置" name="workflow">
          <h4 style="margin-top: 0">自定义审核流节点配置</h4>
          <el-table :data="nodes" border size="small" style="margin-bottom: 12px">
            <el-table-column prop="seq_no" label="顺序" width="60" />
            <el-table-column label="节点名称" width="160">
              <template #default="{ row }"><el-input v-model="row.node_name" size="small" /></template>
            </el-table-column>
            <el-table-column label="节点角色" width="140">
              <template #default="{ row }"><el-input v-model="row.role_code" size="small" /></template>
            </el-table-column>
            <el-table-column label="节点审核人" width="150">
              <template #default="{ row }"><el-input v-model="row.assignee_name" size="small" /></template>
            </el-table-column>
            <el-table-column label="审核类型" width="150">
              <template #default="{ row }">
                <el-select v-model="row.audit_type" size="small">
                  <el-option label="人工审核" value="manual" />
                  <el-option label="自动+人工复核" value="auto_or_manual" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column label="审核时限(小时)" width="130">
              <template #default="{ row }"><el-input-number v-model="row.sla_hours" :min="4" :max="168" size="small" /></template>
            </el-table-column>
            <el-table-column label="超时处理方式" width="150">
              <template #default="{ row }">
                <el-select v-model="row.timeout_action" size="small">
                  <el-option label="标记超时提醒" value="mark_overdue" />
                  <el-option label="自动升级督办" value="escalate" />
                  <el-option label="超时自动通过" value="auto_pass" />
                </el-select>
              </template>
            </el-table-column>
          </el-table>
          <el-button type="primary" size="small" @click="saveWorkflow">保存审核流程配置</el-button>

          <el-divider />
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
            <h4 style="margin: 0">自动审核通过校验条件</h4>
            <el-button type="primary" plain size="small" @click="autoRuleDialog = true">+ 新增自动审核校验条件</el-button>
          </div>
          <el-table :data="autoRules" border size="small">
            <el-table-column prop="rule_name" label="规则名称" min-width="220" />
            <el-table-column prop="max_major_issues" label="允许重大问题上限" width="140" />
            <el-table-column prop="max_general_issues" label="允许一般问题上限" width="140" />
            <el-table-column label="要求病案一致" width="115">
              <template #default="{ row }">{{ Number(row.require_emr_consistent) === 1 ? '是' : '否' }}</template>
            </el-table-column>
            <el-table-column label="费用倍率区间" width="130">
              <template #default="{ row }">{{ row.min_fee_ratio }} ~ {{ row.max_fee_ratio }}</template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <!-- Tab 3 (P0): 数据采集规则配置 (兼容正式演示平台 zkxt2/cjgzpz) -->
        <el-tab-pane label="数据采集规则配置" name="collect">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
            <span style="font-size: 12.5px; color: #475569">配置住院/急诊/日间医保结算清单与病案首页的增量抽取频次与自动/手动采集模式</span>
            <el-button type="primary" size="small" @click="collectDialog = true">+ 新增采集规则</el-button>
          </div>
          <el-table :data="collectRules" border size="small">
            <el-table-column prop="rule_name" label="规则名称" min-width="200" />
            <el-table-column prop="visit_type" label="就诊类型" width="95" />
            <el-table-column prop="insutype_name" label="险种类型" width="135" />
            <el-table-column prop="campus_code" label="院区范围" width="95" />
            <el-table-column label="采集频率" width="100">
              <template #default="{ row }">{{ row.freq_per_day }} 次/天</template>
            </el-table-column>
            <el-table-column label="采集方式" width="95">
              <template #default="{ row }">
                <el-tag :type="row.collect_mode === 'auto' ? 'success' : 'warning'" size="small">
                  {{ row.collect_mode === 'auto' ? '自动采集' : '手动触发' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="cron_expr" label="调度表达式" width="155" />
            <el-table-column label="状态" width="80" align="center">
              <template #default="{ row }">
                <el-switch :model-value="Number(row.enabled) === 1" @change="(v: any) => toggleCollect(row, Boolean(v))" />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="80" align="center">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="removeCollect(row.id)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>

    <el-dialog v-model="collectDialog" title="新增数据采集规则" width="460px">
      <el-form label-width="110px" size="small">
        <el-form-item label="规则名称"><el-input v-model="newCollect.rule_name" placeholder="如：住院职工医保清单定时采集" /></el-form-item>
        <el-form-item label="就诊类型">
          <el-select v-model="newCollect.visit_type" style="width: 100%">
            <el-option label="住院" value="住院" />
            <el-option label="急诊/日间" value="急诊/日间" />
            <el-option label="门诊大病" value="门诊大病" />
          </el-select>
        </el-form-item>
        <el-form-item label="险种类型"><el-input v-model="newCollect.insutype_name" /></el-form-item>
        <el-form-item label="院区范围">
          <el-select v-model="newCollect.campus_code" style="width: 100%">
            <el-option label="全院 (ALL)" value="ALL" />
            <el-option label="杨浦院区" value="YANGPU" />
            <el-option label="嘉定院区" value="JIADING" />
          </el-select>
        </el-form-item>
        <el-form-item label="采集频率(次/天)"><el-input-number v-model="newCollect.freq_per_day" :min="1" :max="24" /></el-form-item>
        <el-form-item label="采集方式">
          <el-radio-group v-model="newCollect.collect_mode">
            <el-radio-button value="auto">自动采集</el-radio-button>
            <el-radio-button value="manual">手动触发</el-radio-button>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="collectDialog = false">取消</el-button>
        <el-button type="primary" @click="createCollect">保存规则</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="autoRuleDialog" title="新增自动审核通过校验条件" width="480px">
      <el-form label-width="130px" size="small">
        <el-form-item label="条件规则名称"><el-input v-model="newAutoRule.rule_name" placeholder="如：正常倍率零重大问题自动放行" /></el-form-item>
        <el-form-item label="允许重大问题上限"><el-input-number v-model="newAutoRule.max_major_issues" :min="0" :max="5" /></el-form-item>
        <el-form-item label="允许一般问题上限"><el-input-number v-model="newAutoRule.max_general_issues" :min="0" :max="10" /></el-form-item>
        <el-form-item label="要求病案主诊一致"><el-switch v-model="newAutoRule.requireEmr" /></el-form-item>
        <el-form-item label="费用倍率下限"><el-input-number v-model="newAutoRule.min_fee_ratio" :min="0.1" :max="1" :step="0.1" /></el-form-item>
        <el-form-item label="费用倍率上限"><el-input-number v-model="newAutoRule.max_fee_ratio" :min="1" :max="5" :step="0.1" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="autoRuleDialog = false">取消</el-button>
        <el-button type="primary" @click="createAutoRule">保存校验条件</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { api } from '../../api/client';

const tab = ref('rules');
const scene = ref('');
const rules = ref<any[]>([]);
const selectedIds = ref<string[]>([]);
const nodes = ref<any[]>([]);
const autoRules = ref<any[]>([]);
const autoRuleDialog = ref(false);
const collectRules = ref<any[]>([]);
const collectDialog = ref(false);
const newCollect = reactive({ rule_name: '', visit_type: '住院', insutype_name: '职工医保 (310)', campus_code: 'ALL', freq_per_day: 2, collect_mode: 'auto', cron_expr: '0 0 8,20 * * ?' });
const newAutoRule = reactive({
  rule_name: '',
  max_major_issues: 0,
  max_general_issues: 1,
  requireEmr: true,
  min_fee_ratio: 0.4,
  max_fee_ratio: 2.0,
});

function sceneLabel(s: string) {
  return s === 'expert_kb' ? '专家知识库' : s === 'pay_special' ? '支付专项' : s === 'fee_special' ? '费用专项' : '提示规则';
}

async function loadRules() {
  const resp = await api.get('/api/setl-qc/settings/rules', { params: scene.value ? { scene: scene.value } : {} });
  rules.value = resp.data.data;
}

async function toggleOne(row: any, enabled: boolean) {
  await api.put(`/api/setl-qc/settings/rules/${row.id}`, { enabled: enabled ? 1 : 0 });
  row.enabled = enabled ? 1 : 0;
  ElMessage.success('清单质控规则状态已更新');
}

async function batchToggle(enabled: number) {
  const resp = await api.post('/api/setl-qc/settings/rules/batch-toggle', { ids: selectedIds.value, enabled });
  ElMessage.success(resp.data.msg);
  await loadRules();
}

async function saveWorkflow() {
  await api.put('/api/setl-qc/settings/workflow', { nodes: nodes.value });
  ElMessage.success('结算清单管理流程已保存');
}

async function loadWorkflow() {
  const wf = await api.get('/api/setl-qc/settings/workflow');
  nodes.value = wf.data.data.nodes;
  autoRules.value = wf.data.data.autoRules;
}

async function createAutoRule() {
  if (!newAutoRule.rule_name.trim()) {
    ElMessage.warning('请输入校验条件名称');
    return;
  }
  await api.post('/api/setl-qc/settings/auto-approve-rules', {
    rule_name: newAutoRule.rule_name,
    max_major_issues: newAutoRule.max_major_issues,
    max_general_issues: newAutoRule.max_general_issues,
    require_emr_consistent: newAutoRule.requireEmr ? 1 : 0,
    min_fee_ratio: newAutoRule.min_fee_ratio,
    max_fee_ratio: newAutoRule.max_fee_ratio,
  });
  ElMessage.success('自动审核校验条件已新增');
  autoRuleDialog.value = false;
  newAutoRule.rule_name = '';
  await loadWorkflow();
}

async function loadCollectRules() {
  const resp = await api.get('/api/setl-qc/settings/collect-rules');
  collectRules.value = resp.data.data || [];
}

async function createCollect() {
  if (!newCollect.rule_name.trim()) {
    ElMessage.warning('请输入采集规则名称');
    return;
  }
  await api.post('/api/setl-qc/settings/collect-rules', newCollect);
  ElMessage.success('数据采集规则已新增');
  collectDialog.value = false;
  newCollect.rule_name = '';
  await loadCollectRules();
}

async function toggleCollect(row: any, enabled: boolean) {
  await api.put(`/api/setl-qc/settings/collect-rules/${row.id}`, { enabled: enabled ? 1 : 0 });
  row.enabled = enabled ? 1 : 0;
  ElMessage.success('采集规则状态已更新');
}

async function removeCollect(id: string) {
  await api.delete(`/api/setl-qc/settings/collect-rules/${id}`);
  ElMessage.success('采集规则已删除');
  await loadCollectRules();
}

onMounted(async () => {
  await Promise.all([loadRules(), loadWorkflow(), loadCollectRules()]);
});
</script>
