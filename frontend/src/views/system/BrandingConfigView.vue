<template>
  <div class="page-container">
    <div class="page-card head-bar">
      <div>
        <h2 style="margin: 0 0 4px; font-size: 18px; color: #0f3b78">机构与品牌展示配置</h2>
        <span class="sub-txt">配置医院机构名称、院区副标题、首页及登录页系统标题，保存后持久化至数据库并在全平台实时生效</span>
      </div>
      <div style="display:flex;gap:8px;">
        <el-button plain @click="resetDefaults">恢复默认（海军军医大学第三附属医院）</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存并立即生效</el-button>
      </div>
    </div>

    <div class="cfg-grid">
      <!-- Left Editable Form -->
      <div class="page-card">
        <h3 class="sec-title">机构与系统名称配置</h3>
        <el-form :model="form" label-width="156px" size="default">
          <el-form-item label="医院 / 机构全称" required>
            <el-input
              v-model="form.hospitalName"
              placeholder="如：中国人民解放军海军军医大学第三附属医院"
              maxlength="80"
              show-word-limit
            />
          </el-form-item>
          <el-form-item label="医院简称（顶栏展示）" required>
            <el-input
              v-model="form.hospitalShortName"
              placeholder="如：海军军医大学第三附属医院"
              maxlength="40"
              show-word-limit
            />
          </el-form-item>
          <el-form-item label="院区 / 副标题">
            <el-input
              v-model="form.campusSubtitle"
              placeholder="如：杨浦院区 / 嘉定院区（留空则不显示）"
              maxlength="60"
            />
          </el-form-item>
          <el-form-item label="首页主标题" required>
            <el-input
              v-model="form.systemTitle"
              placeholder="如：大病保险AI智能运营综合管理系统"
              maxlength="60"
            />
          </el-form-item>
          <el-form-item label="侧边栏品牌简称">
            <el-input v-model="form.sidebarTitle" placeholder="如：CHS-DRG · AI协同" maxlength="30" />
          </el-form-item>
          <el-form-item label="侧边栏机构副标">
            <el-input v-model="form.sidebarSubTitle" placeholder="如：海军军医大学第三附属医院" maxlength="30" />
          </el-form-item>
          <el-form-item label="登录页系统标题">
            <el-input
              v-model="form.loginTitle"
              type="textarea"
              :rows="2"
              placeholder="支持换行符，展示在 CHS 标识右侧"
            />
          </el-form-item>
          <el-form-item label="底部版权文案">
            <el-input v-model="form.footerContent" type="textarea" :rows="2" />
          </el-form-item>
          <el-form-item label="登录后默认进入页">
            <el-radio-group v-model="form.defaultEntry">
              <el-radio-button value="/index">闭环工作台首页 (/index)</el-radio-button>
              <el-radio-button value="/portal">统一应用门户墙 (/portal)</el-radio-button>
            </el-radio-group>
          </el-form-item>
        </el-form>
      </div>

      <!-- Right Live Preview -->
      <div class="page-card">
        <h3 class="sec-title">前端实时展示效果预览</h3>

        <div class="preview-block">
          <div class="pb-label">1. 首页 Hero 机构徽标预览</div>
          <div class="preview-hero">
            <div class="ph-hosp-pill">
              <el-icon><OfficeBuilding /></el-icon>
              <strong>{{ form.hospitalName || '未填写医院名称' }}</strong>
              <span v-if="form.campusSubtitle" class="ph-campus">{{ form.campusSubtitle }}</span>
            </div>
            <div class="ph-title">{{ form.systemTitle || '未填写首页标题' }}</div>
          </div>
        </div>

        <div class="preview-block">
          <div class="pb-label">2. 顶部全局导航栏医院标签预览</div>
          <div class="preview-topbar">
            <span class="pt-brand">{{ form.sidebarTitle }}</span>
            <el-tag type="primary" effect="light" round>
              <el-icon style="margin-right: 4px"><OfficeBuilding /></el-icon>
              {{ form.hospitalShortName || form.hospitalName }}
            </el-tag>
          </div>
        </div>

        <div class="preview-block">
          <div class="pb-label">3. CHS 登录页标题与版权栏预览</div>
          <div class="preview-login">
            <div class="pl-row">
              <span class="pl-chs">CHS 中国医疗保障</span>
              <span class="pl-title">{{ form.loginTitle }}</span>
            </div>
            <div class="pl-hosp">{{ form.hospitalName }}</div>
            <div class="pl-foot">{{ form.footerContent }}</div>
          </div>
        </div>

        <el-alert
          v-if="appStore.branding.updatedAt"
          :title="`上次保存时间：${appStore.branding.updatedAt}（已持久化至数据库）`"
          type="success"
          :closable="false"
          show-icon
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { useAppStore } from '../../stores/app';
import request from '../../api/request';

const appStore = useAppStore();
const saving = ref(false);
const defaultsRef = ref<any>(null);

const form = reactive({
  hospitalName: '',
  hospitalShortName: '',
  campusSubtitle: '',
  systemTitle: '',
  loginTitle: '',
  browserTitle: '',
  sidebarTitle: '',
  sidebarSubTitle: '',
  defaultEntry: '/index' as '/index' | '/portal',
  footerContent: '',
});

async function loadConfig() {
  const res: any = await request.get('/branding');
  if (res.data) Object.assign(form, res.data);
  if (res.defaults) defaultsRef.value = res.defaults;
}

async function handleSave() {
  if (!form.hospitalName.trim()) {
    ElMessage.warning('请填写医院 / 机构全称');
    return;
  }
  saving.value = true;
  try {
    await appStore.saveBranding({ ...form });
    ElMessage.success('机构与品牌配置已保存，首页、顶栏与登录页已实时更新');
  } finally {
    saving.value = false;
  }
}

function resetDefaults() {
  if (defaultsRef.value) {
    Object.assign(form, defaultsRef.value);
    ElMessage.info('已还原默认配置，点击「保存并立即生效」即可持久化');
  }
}

onMounted(() => loadConfig());
</script>

<style scoped>
.head-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}
.sub-txt {
  font-size: 12.5px;
  color: #64748b;
}
.cfg-grid {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 14px;
  align-items: start;
}
.sec-title {
  margin: 0 0 14px;
  font-size: 15px;
  color: #0f3b78;
}
.preview-block {
  margin-bottom: 14px;
}
.pb-label {
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  margin-bottom: 6px;
}
.preview-hero {
  background: linear-gradient(125deg, #ffffff 0%, #eff6ff 60%, #e0efff 100%);
  border: 1px solid #cfe3fb;
  border-radius: 12px;
  padding: 16px;
}
.ph-hosp-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 1px solid #bfdbfe;
  color: #0f3b78;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 13px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.ph-campus {
  font-size: 11.5px;
  color: #0f6f9f;
  padding-left: 6px;
  border-left: 1px solid #cbd5e1;
}
.ph-title {
  font-size: 18px;
  font-weight: 800;
  color: #0f3b78;
}
.preview-topbar {
  background: #ffffff;
  border: 1px solid #e2eaf4;
  border-radius: 10px;
  padding: 10px 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.pt-brand {
  font-weight: 800;
  color: #0f3b78;
  font-size: 13.5px;
}
.preview-login {
  background: linear-gradient(145deg, #f3faff, #e6f4fd);
  border: 1px solid #bdd9e9;
  border-radius: 12px;
  padding: 14px;
}
.pl-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}
.pl-chs {
  background: #0f6f9f;
  color: #fff;
  font-weight: 700;
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 8px;
  white-space: nowrap;
}
.pl-title {
  font-size: 14px;
  font-weight: 700;
  color: #173f62;
  white-space: pre-line;
}
.pl-hosp {
  font-size: 12.5px;
  color: #0f6f9f;
  font-weight: 600;
  margin-bottom: 8px;
}
.pl-foot {
  background: rgba(12, 51, 79, 0.8);
  color: #fff;
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 999px;
  text-align: center;
}
</style>
