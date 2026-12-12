<template>
  <div class="page-wrap">
    <div class="page-header-card">
      <div class="page-header-left">
        <h2>五官科临床在院床位实时交班电子白板</h2>
        <p>高密度专科病房双栏交班看板（支持 ENT-耳组 / ENT-鼻组 / ENT-咽喉+头颈组切换、危重红标预警及交班要点实时落库）</p>
      </div>
      <div class="page-header-actions">
        <el-input v-model="keyword" size="small" placeholder="床号 / 姓名 / 诊断 / 医师" style="width: 195px" clearable @keyup.enter="loadData" />
        <el-switch v-model="dualColumn" active-text="双栏白板模式" size="small" />
        <el-button size="small" type="primary" @click="addDialog = true">+ 新增入院床位</el-button>
        <el-button size="small" plain @click="loadData">刷新看板</el-button>
      </div>
    </div>

    <!-- Sub-Team Switcher Tabs -->
    <div class="team-bar">
      <div class="team-pills">
        <button class="team-pill" :class="{ active: teamName === 'all' }" @click="selectTeam('all')">
          全部在院床位 <b>{{ data.totalAll }}</b>
        </button>
        <button
          v-for="t in data.teams"
          :key="t.teamName"
          class="team-pill"
          :class="{ active: teamName === t.teamName }"
          @click="selectTeam(t.teamName)"
        >
          {{ t.teamName }} <b>{{ t.count }}</b>
          <span v-if="t.dangerCount > 0" class="tp-danger">危 {{ t.dangerCount }}</span>
          <span v-if="t.surgeryCount > 0" class="tp-surg">术 {{ t.surgeryCount }}</span>
        </button>
      </div>
      <span class="team-footer-cnt">当前展示患者数：<strong>{{ data.list.length }}</strong> 例</span>
    </div>

    <!-- Dual-Column High-Density Whiteboard OR Single Full Table -->
    <div v-if="dualColumn" class="dual-board">
      <div class="panel-card board-col">
        <el-table :data="leftRows" border size="small" stripe @row-click="openEdit">
          <el-table-column label="标" width="58" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.alert_code" :type="row.risk_level === 'danger' ? 'danger' : 'warning'" size="small" effect="dark">{{ row.alert_code }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="admit_date" label="入" width="58" align="center" />
          <el-table-column prop="bed_no" label="床" width="52" align="center" />
          <el-table-column prop="patient_name" label="姓名" width="72" />
          <el-table-column prop="gender_age" label="性/龄" width="66" />
          <el-table-column prop="diagnosis" label="诊断" min-width="145" show-overflow-tooltip />
          <el-table-column label="术" width="76">
            <template #default="{ row }"><el-tag v-if="row.surgery_flag" size="small" type="primary">{{ row.surgery_flag }}</el-tag></template>
          </el-table-column>
          <el-table-column label="出" width="72">
            <template #default="{ row }"><el-tag v-if="row.discharge_plan" size="small" type="success">{{ row.discharge_plan }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="doctor_name" label="医" width="68" />
        </el-table>
      </div>
      <div class="panel-card board-col">
        <el-table :data="rightRows" border size="small" stripe @row-click="openEdit">
          <el-table-column label="标" width="58" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.alert_code" :type="row.risk_level === 'danger' ? 'danger' : 'warning'" size="small" effect="dark">{{ row.alert_code }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="admit_date" label="入" width="58" align="center" />
          <el-table-column prop="bed_no" label="床" width="52" align="center" />
          <el-table-column prop="patient_name" label="姓名" width="72" />
          <el-table-column prop="gender_age" label="性/龄" width="66" />
          <el-table-column prop="diagnosis" label="诊断" min-width="145" show-overflow-tooltip />
          <el-table-column label="术" width="76">
            <template #default="{ row }"><el-tag v-if="row.surgery_flag" size="small" type="primary">{{ row.surgery_flag }}</el-tag></template>
          </el-table-column>
          <el-table-column label="出" width="72">
            <template #default="{ row }"><el-tag v-if="row.discharge_plan" size="small" type="success">{{ row.discharge_plan }}</el-tag></template>
          </el-table-column>
          <el-table-column prop="doctor_name" label="医" width="68" />
        </el-table>
      </div>
    </div>

    <div v-else class="panel-card">
      <el-table :data="data.list" border size="small" stripe>
        <el-table-column prop="team_name" label="亚专科组" width="128" />
        <el-table-column prop="bed_no" label="床号" width="64" align="center" />
        <el-table-column label="预警标" width="74" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.alert_code" :type="row.risk_level === 'danger' ? 'danger' : 'warning'" size="small" effect="dark">{{ row.alert_code }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="admit_date" label="入院" width="66" />
        <el-table-column prop="patient_name" label="姓名" width="78" />
        <el-table-column prop="gender_age" label="性/龄" width="72" />
        <el-table-column prop="diagnosis" label="主要诊断" min-width="180" />
        <el-table-column prop="surgery_flag" label="手术动态" width="90" />
        <el-table-column prop="discharge_plan" label="出院计划" width="90" />
        <el-table-column prop="doctor_name" label="管床医师" width="84" />
        <el-table-column prop="handover_note" label="交班重点记录" min-width="220" show-overflow-tooltip />
        <el-table-column label="操作" width="84" fixed="right">
          <template #default="{ row }"><el-button link type="primary" size="small" @click="openEdit(row)">更新交班</el-button></template>
        </el-table-column>
      </el-table>
    </div>

    <!-- Edit Handover Modal -->
    <el-dialog v-model="editDialog" :title="`更新交班要点 — ${editForm.bed_no}床 ${editForm.patient_name}`" width="480px">
      <el-form :model="editForm" label-width="96px" size="small">
        <el-form-item label="主要诊断">{{ editForm.diagnosis }}</el-form-item>
        <el-form-item label="危重/预警标"><el-input v-model="editForm.alert_code" placeholder="如 危重 / 2132 / 留空" /></el-form-item>
        <el-form-item label="风险等级">
          <el-radio-group v-model="editForm.risk_level">
            <el-radio-button value="normal">常规</el-radio-button>
            <el-radio-button value="warning">重点关注</el-radio-button>
            <el-radio-button value="danger">危重预警</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="手术动态"><el-input v-model="editForm.surgery_flag" placeholder="如 今日手术 / 术后D2" /></el-form-item>
        <el-form-item label="出院计划"><el-input v-model="editForm.discharge_plan" placeholder="如 明日出院" /></el-form-item>
        <el-form-item label="交班要点"><el-input v-model="editForm.handover_note" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editDialog = false">取消</el-button>
        <el-button type="primary" @click="saveEdit">保存交班记录</el-button>
      </template>
    </el-dialog>

    <!-- Add Bed Modal -->
    <el-dialog v-model="addDialog" title="新增五官科在院交班床位" width="460px">
      <el-form :model="addForm" label-width="96px" size="small">
        <el-form-item label="亚专科组">
          <el-select v-model="addForm.team_name" style="width: 100%">
            <el-option label="ENT-耳组" value="ENT-耳组" />
            <el-option label="ENT-鼻组" value="ENT-鼻组" />
            <el-option label="ENT-咽喉+头颈组" value="ENT-咽喉+头颈组" />
          </el-select>
        </el-form-item>
        <el-form-item label="床号"><el-input v-model="addForm.bed_no" /></el-form-item>
        <el-form-item label="患者姓名"><el-input v-model="addForm.patient_name" /></el-form-item>
        <el-form-item label="性别/年龄"><el-input v-model="addForm.gender_age" /></el-form-item>
        <el-form-item label="入院诊断"><el-input v-model="addForm.diagnosis" /></el-form-item>
        <el-form-item label="管床医师"><el-input v-model="addForm.doctor_name" /></el-form-item>
        <el-form-item label="交班要点"><el-input v-model="addForm.handover_note" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addDialog = false">取消</el-button>
        <el-button type="primary" @click="saveAdd">确认入院</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { api } from '../../api/client';

const teamName = ref('ENT-耳组');
const keyword = ref('');
const dualColumn = ref(true);
const data = ref<any>({ totalAll: 0, teams: [], list: [] });

const leftRows = computed(() => data.value.list.slice(0, Math.ceil(data.value.list.length / 2)));
const rightRows = computed(() => data.value.list.slice(Math.ceil(data.value.list.length / 2)));

const editDialog = ref(false);
const editForm = reactive({ id: '', bed_no: '', patient_name: '', diagnosis: '', alert_code: '', risk_level: 'normal', surgery_flag: '', discharge_plan: '', handover_note: '' });

const addDialog = ref(false);
const addForm = reactive({ team_name: 'ENT-耳组', bed_no: '109', patient_name: '', gender_age: '男/46', diagnosis: '', doctor_name: '周海峰', handover_note: '' });

async function loadData() {
  const resp = await api.get('/api/hospital-ops/ent/handover', { params: { teamName: teamName.value, keyword: keyword.value } });
  data.value = resp.data.data;
}

function selectTeam(t: string) {
  teamName.value = t;
  loadData();
}

function openEdit(row: any) {
  Object.assign(editForm, row);
  editDialog.value = true;
}

async function saveEdit() {
  await api.put(`/api/hospital-ops/ent/handover/${editForm.id}`, editForm);
  ElMessage.success('交班记录已实时同步至数据库');
  editDialog.value = false;
  await loadData();
}

async function saveAdd() {
  if (!addForm.patient_name.trim()) {
    ElMessage.warning('请输入患者姓名');
    return;
  }
  await api.post('/api/hospital-ops/ent/handover', addForm);
  ElMessage.success('新入院交班床位已添加');
  addDialog.value = false;
  addForm.patient_name = '';
  await loadData();
}

onMounted(loadData);
</script>

<style scoped>
.team-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 10px 14px; background: #fff; border: 1px solid #dbe7f6; border-radius: 10px; margin-bottom: 12px; flex-wrap: wrap;
}
.team-pills { display: flex; gap: 8px; flex-wrap: wrap; }
.team-pill {
  padding: 6px 14px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc;
  color: #334155; font-size: 13px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;
}
.team-pill.active { background: linear-gradient(90deg, #0f6f9f, #2563eb); color: #fff; border-color: #2563eb; font-weight: 700; }
.tp-danger { font-size: 11px; padding: 1px 6px; border-radius: 999px; background: #fee2e2; color: #dc2626; font-weight: 700; }
.tp-surg { font-size: 11px; padding: 1px 6px; border-radius: 999px; background: #dbeafe; color: #1d4ed8; font-weight: 700; }
.team-footer-cnt { font-size: 13px; color: #475569; }
.dual-board { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.board-col { padding: 8px !important; }
@media (max-width: 1100px) { .dual-board { grid-template-columns: 1fr; } }
</style>
