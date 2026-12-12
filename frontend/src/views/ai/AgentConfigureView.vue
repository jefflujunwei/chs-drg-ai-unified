<template>
  <div class="page-container" v-loading="loading">
    <div class="page-card cfg-topbar" v-if="agent">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <el-button size="small" plain @click="router.push('/contest/agents')">← 返回列表</el-button>
        <h2 style="margin:0;font-size:18px;color:#0f3b78">{{ form.agentName }}（{{ agent.agentCode }}）</h2>
        <el-tag size="small" type="info">草稿 v{{ agent.draftVersion }}</el-tag>
        <el-tag size="small" :type="agent.enabled ? 'success' : 'warning'">
          {{ agent.enabled ? '已启用' : '已停用' }} · {{ agent.publishedVersion }}
        </el-tag>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <el-button size="small" @click="saveDraft" :loading="saving">保存草稿</el-button>
        <el-button size="small" plain type="primary" @click="validateDraft">校验</el-button>
        <el-button size="small" type="primary" @click="publishAgent">发布</el-button>
        <el-button size="small" :type="agent.enabled ? 'danger' : 'success'" plain @click="toggleEnabled">
          {{ agent.enabled ? '停用' : '启用' }}
        </el-button>
      </div>
    </div>

    <div class="cfg-grid" v-if="agent">
      <!-- Left Configuration Form -->
      <div class="cfg-left">
        <div class="page-card">
          <h3>基本信息与模型</h3>
          <el-form label-position="top" size="small">
            <el-form-item label="Agent 名称（最多 40 字）">
              <el-input v-model="form.agentName" maxlength="40" show-word-limit />
            </el-form-item>
            <el-form-item label="归属业务域（固定只读）">
              <el-input :model-value="`${agent.domainName} (${agent.domainId})`" readonly />
            </el-form-item>
            <el-form-item label="业务职责（最多 1000 字）">
              <el-input v-model="form.description" type="textarea" :rows="2" maxlength="1000" show-word-limit />
            </el-form-item>
            <el-form-item label="推理模型">
              <el-tag type="primary" effect="plain">{{ agent.modelLabel }}</el-tag>
            </el-form-item>
          </el-form>
        </div>

        <div class="page-card">
          <div class="sec-bar">
            <h3>业务提示词（上限 16,000 字）</h3>
            <div style="display:flex;gap:6px;">
              <el-button size="small" text type="primary" @click="showDefaultModal = true">查看默认提示词</el-button>
              <el-button size="small" text type="warning" @click="form.businessPrompt = agent.defaultPrompt">恢复默认</el-button>
            </div>
          </div>
          <el-input
            v-model="form.businessPrompt"
            type="textarea"
            :rows="7"
            maxlength="16000"
            show-word-limit
          />

          <div class="readonly-safety">
            <div class="rs-title">固定安全规则 · 只读（平台强制生效）</div>
            <pre>{{ agent.safetyRules }}</pre>
          </div>
        </div>

        <div class="page-card">
          <h3>绑定受控工具 ({{ form.tools.length }})</h3>
          <div v-for="(t, i) in form.tools" :key="t.code" class="tool-row">
            <div class="tr-head">
              <strong>{{ t.name }}</strong>
              <code>{{ t.code }} · {{ t.version }}</code>
            </div>
            <el-input v-model="form.tools[i].presetParams" size="small" placeholder="预置参数 JSON（可选）" />
          </div>
        </div>

        <div class="page-card">
          <h3>高级设置（运行预算与安全边界）</h3>
          <el-form :inline="true" size="small">
            <el-form-item label="最长运行时间(秒)">
              <el-input-number v-model="form.maxDurationSec" :min="10" :max="600" />
            </el-form-item>
            <el-form-item label="模型轮次上限(轮)">
              <el-input-number v-model="form.maxModelTurns" :min="1" :max="20" />
            </el-form-item>
            <el-form-item label="工具调用上限(次)">
              <el-input-number v-model="form.maxToolCalls" :min="1" :max="50" />
            </el-form-item>
          </el-form>
          <el-alert :title="`始终有效的安全边界：${agent.safetyBoundary}`" type="info" :closable="false" show-icon />
        </div>
      </div>

      <!-- Right Single-Turn Sandbox Preview -->
      <div class="cfg-right page-card">
        <div class="sec-bar">
          <h3>预览 {{ form.agentName }}</h3>
          <el-radio-group v-model="debugMode" size="small">
            <el-radio-button value="draft">草稿调试</el-radio-button>
            <el-radio-button value="published">已发布版本</el-radio-button>
          </el-radio-group>
        </div>
        <div class="sandbox-sub">单轮只读验证 · 不替代业务审核</div>

        <div class="sb-case-row">
          <span style="font-size:12.5px;color:#475569;">关联病历（可选）：</span>
          <el-select v-model="debugCaseId" size="small" clearable placeholder="不关联" style="width: 175px">
            <el-option label="DZBL-7（神经内科脑梗死）" value="DZBL-7" />
            <el-option label="DZBL-12（重症肺炎）" value="DZBL-12" />
            <el-option label="DZBL-18（结肠恶性肿瘤）" value="DZBL-18" />
          </el-select>
        </div>

        <div class="sb-output">
          <div v-if="!debugResult" class="sb-empty">
            输入测试指令并点击“发送验证”，观察工具受控调用与安全边界脱敏输出。
          </div>
          <template v-else>
            <div class="sb-tools" v-if="debugResult.toolsUsed?.length">
              <div v-for="(t, i) in debugResult.toolsUsed" :key="i" class="sbt-chip">
                <code>{{ t.tool }}</code> · {{ t.summary }}
              </div>
            </div>
            <div class="markdown-body" v-html="renderSimpleMarkdown(debugResult.reply)"></div>
          </template>
        </div>

        <div class="sb-input">
          <el-input
            v-model="debugPrompt"
            type="textarea"
            :rows="2"
            placeholder="输入单轮验证提示，例如：检索 DZBL-7 病例并核查合规疑点"
          />
          <el-button type="primary" :loading="debugging" style="margin-top: 8px; width: 100%" @click="runDebug">
            发送单轮验证
          </el-button>
        </div>
      </div>
    </div>

    <el-dialog v-model="showDefaultModal" title="系统默认业务提示词" width="600px">
      <pre style="white-space: pre-wrap; font-size: 13px; line-height: 1.65">{{ agent?.defaultPrompt }}</pre>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import request from '@/api/request';
import { renderSimpleMarkdown } from '@/utils/markdown';

const route = useRoute();
const router = useRouter();
const agentCode = computed(() => String(route.params.agentCode || 'SUPERVISE_AUDIT'));

const loading = ref(false);
const saving = ref(false);
const debugging = ref(false);
const agent = ref<any>(null);
const showDefaultModal = ref(false);
const debugMode = ref('draft');
const debugCaseId = ref('DZBL-7');
const debugPrompt = ref('请对 DZBL-7 执行脱敏核验并列出重点审核风险');
const debugResult = ref<any>(null);

const form = reactive({
  agentName: '',
  description: '',
  businessPrompt: '',
  tools: [] as any[],
  maxDurationSec: 120,
  maxModelTurns: 8,
  maxToolCalls: 12,
});

async function loadAgent() {
  loading.value = true;
  try {
    const res: any = await request.get(`/contest/agents/${agentCode.value}`);
    agent.value = res.data;
    form.agentName = res.data.agentName;
    form.description = res.data.description;
    form.businessPrompt = res.data.businessPrompt;
    form.tools = JSON.parse(JSON.stringify(res.data.tools || []));
    form.maxDurationSec = res.data.maxDurationSec;
    form.maxModelTurns = res.data.maxModelTurns;
    form.maxToolCalls = res.data.maxToolCalls;
  } finally {
    loading.value = false;
  }
}

async function saveDraft() {
  saving.value = true;
  try {
    const res: any = await request.put(`/contest/agents/${agentCode.value}/draft`, form);
    agent.value = res.data;
    ElMessage.success(res.msg || '草稿已保存');
  } finally {
    saving.value = false;
  }
}

async function validateDraft() {
  const res: any = await request.post(`/contest/agents/${agentCode.value}/validate`, form);
  if (res.data?.valid) {
    ElMessage.success(`配置校验通过（${res.data.checkedAt}）`);
  } else {
    ElMessage.warning(`校验发现问题：${(res.data?.issues || []).join('；')}`);
  }
}

async function publishAgent() {
  await saveDraft();
  const res: any = await request.post(`/contest/agents/${agentCode.value}/publish`);
  agent.value = res.data;
  ElMessage.success(res.msg || '发布成功');
}

async function toggleEnabled() {
  const res: any = await request.post(`/contest/agents/${agentCode.value}/toggle`, {
    enabled: !agent.value.enabled,
  });
  agent.value = res.data;
  ElMessage.success(res.msg);
}

async function runDebug() {
  debugging.value = true;
  try {
    const res: any = await request.post(`/contest/agents/${agentCode.value}/debug`, {
      message: debugPrompt.value,
      caseId: debugCaseId.value,
    });
    debugResult.value = res.data;
  } finally {
    debugging.value = false;
  }
}

onMounted(() => loadAgent());
</script>

<style scoped>
.cfg-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}
.cfg-grid {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 14px;
  align-items: start;
}
.cfg-left {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cfg-left h3,
.cfg-right h3 {
  margin: 0 0 12px;
  font-size: 15px;
  color: #0f3b78;
}
.sec-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.sec-bar h3 {
  margin: 0;
}
.readonly-safety {
  margin-top: 12px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  padding: 10px 12px;
}
.rs-title {
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  margin-bottom: 6px;
}
.readonly-safety pre {
  margin: 0;
  white-space: pre-wrap;
  font-size: 12px;
  color: #475569;
  line-height: 1.6;
  font-family: inherit;
}
.tool-row {
  border: 1px solid #e5edf7;
  border-radius: 8px;
  padding: 10px 12px;
  margin-bottom: 8px;
  background: #fafcff;
}
.tr-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 13px;
}
.cfg-right {
  position: sticky;
  top: 102px;
}
.sandbox-sub {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 10px;
}
.sb-case-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.sb-output {
  min-height: 260px;
  max-height: 410px;
  overflow-y: auto;
  background: #f8fbff;
  border: 1px solid #dce6f2;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 12px;
}
.sb-empty {
  color: #94a3b8;
  font-size: 13px;
  text-align: center;
  padding: 64px 12px;
}
.sb-tools {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}
.sbt-chip {
  font-size: 12px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 5px 8px;
  border-radius: 6px;
}
</style>
