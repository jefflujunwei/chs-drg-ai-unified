<template>
  <div class="login">
    <main class="login-shell">
      <div class="login-form">
        <!-- Brand Header Row: CHS 中国医疗保障 Logo + Dynamic System Title -->
        <div class="brand-intro">
          <div class="insurance-logo" role="img" aria-label="中国医疗保障标识">
            <svg viewBox="0 0 180 108" width="112" height="68" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="chsBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#2297df" />
                  <stop offset="55%" stop-color="#1680ca" />
                  <stop offset="100%" stop-color="#0d64a6" />
                </linearGradient>
              </defs>
              <!-- Stylized slanted geometric CHS monogram matching China Healthcare Security -->
              <g transform="skewX(-12) translate(16, 4)">
                <!-- C -->
                <path
                  d="M46 10 C32 8 18 17 15 32 C12 47 22 57 38 56 C44 55.5 49 53.5 53 50 L49 41 C45.5 44 41.5 45.5 37 45.5 C28.5 45.5 24 40 25.8 32 C27.5 24 34 19.5 42.5 19.5 C46 19.5 49.5 20.5 52.5 22 L56 12.5 C52.8 11 49.5 10.2 46 10 Z"
                  fill="url(#chsBlue)"
                />
                <!-- H with diagonal bridge connecting smoothly -->
                <path
                  d="M65 11 L76.5 11 L73 27.5 L94 27.5 L97.5 11 L109 11 L99.5 55 L88 55 L92 37 L71 37 L67 55 L55.5 55 Z"
                  fill="url(#chsBlue)"
                />
                <!-- S -->
                <path
                  d="M150 13 C143 10.2 132 9.5 123 13 C115.5 16 112 22 113.5 28 C115 34 121 36.5 130 38.2 C136.5 39.4 139.5 40.8 139 43.4 C138.3 46.2 134 47.4 128 47.2 C122 47 116.5 45.2 112 43 L109 52.5 C114.5 55 121.5 56.5 129 56.5 C142.5 56.5 150 50.8 151.8 42.4 C153.4 35.2 148.5 30.8 137.8 28.8 C131 27.5 126.2 26.5 126.8 23.6 C127.4 20.9 131 19.6 136.5 19.8 C141.5 20 145.5 21 148.5 22.3 Z"
                  fill="url(#chsBlue)"
                />
                <!-- Crisp horizontal blue accent bar -->
                <rect x="14" y="61" width="138" height="2.4" rx="1.2" fill="#289dda" opacity="0.72" />
              </g>
              <!-- Chinese Title: 中国医疗保障 -->
              <text
                x="90"
                y="84"
                text-anchor="middle"
                fill="#4b5563"
                font-family="Microsoft YaHei, PingFang SC, sans-serif"
                font-size="20.5"
                font-weight="700"
                letter-spacing="4"
              >中国医疗保障</text>
              <!-- English Subtitle: CHINA HEALTHCARE SECURITY -->
              <text
                x="90"
                y="101"
                text-anchor="middle"
                fill="#6b7280"
                font-family="Arial, Helvetica, sans-serif"
                font-size="8.6"
                font-weight="600"
                letter-spacing="1.25"
              >CHINA HEALTHCARE SECURITY</text>
            </svg>
          </div>
          <h1 class="title">{{ loginTitle }}</h1>
        </div>

        <p class="login-form__hint">
          <span v-if="hospitalName" class="login-hosp-tag">{{ hospitalName }}</span>
          <span>请使用平台账号登录</span>
        </p>

        <el-form :model="form" @submit.prevent="handleLogin" class="chs-form">
          <el-form-item>
            <el-input
              v-model="form.username"
              size="large"
              placeholder="账号"
              aria-label="账号"
              autocomplete="username"
              @blur="fetchBranding"
            >
              <template #prefix>
                <el-icon class="input-icon"><User /></el-icon>
              </template>
            </el-input>
          </el-form-item>

          <el-form-item>
            <el-input
              v-model="form.password"
              size="large"
              type="password"
              show-password
              placeholder="密码"
              aria-label="密码"
              autocomplete="current-password"
              @keyup.enter="handleLogin"
            >
              <template #prefix>
                <el-icon class="input-icon"><Lock /></el-icon>
              </template>
            </el-input>
          </el-form-item>

          <div class="remember-row">
            <el-checkbox v-model="form.rememberMe" class="remember-me">记住密码</el-checkbox>
            <span class="mysql-badge">MySQL 独立库 · 一体化 V2.0</span>
          </div>

          <el-button
            type="primary"
            size="large"
            class="login-button"
            :loading="loading"
            @click="handleLogin"
          >
            {{ loading ? '登 录 中...' : '登 录' }}
          </el-button>
        </el-form>

        <!-- Compact Quick-Fill Demo Accounts Strip -->
        <div class="quick-accounts">
          <span class="qa-label">体验账号：</span>
          <button type="button" class="qa-chip" @click="fillAccount('aijg', 'Wonders.3001680')">AI监管 (aijg)</button>
          <button type="button" class="qa-chip" @click="fillAccount('drg_test', 'WsWonders.300168')">DRG软测 (drg_test)</button>
          <button type="button" class="qa-chip" @click="fillAccount('admin', 'Admin@2026')">管理员 (admin)</button>
        </div>
      </div>
    </main>

    <!-- Bottom Dark Glass Footer Pill -->
    <footer class="el-login-footer">
      {{ footerContent }}
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import { useAuthStore } from '../stores/auth';
import request from '../api/request';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const loginTitle = ref('基于 AI 数智技术的\nDRG支付与智能监管协同平台');
const hospitalName = ref('中国人民解放军海军军医大学第三附属医院');
const footerContent = ref('Copyright © 2025-2026 中国人民解放军海军军医大学第三附属医院 · CHS-DRG 支付管理与AI智能监管运营协同一体化平台. All Rights Reserved.');
const defaultEntry = ref('/index');
const loading = ref(false);

const form = reactive({
  username: localStorage.getItem('chs_saved_user') || 'aijg',
  password: '',
  rememberMe: true,
});

function fillAccount(u: string, p: string) {
  form.username = u;
  form.password = p;
  fetchBranding();
}

async function fetchBranding() {
  try {
    const res: any = await request.get('/branding/public', { params: { username: form.username } });
    if (res.data?.loginTitle) loginTitle.value = res.data.loginTitle;
    if (res.data?.hospitalName) hospitalName.value = res.data.hospitalName;
    if (res.data?.footerContent) footerContent.value = res.data.footerContent;
    if (res.data?.defaultEntry) defaultEntry.value = res.data.defaultEntry;
    if (res.data?.browserTitle) document.title = res.data.browserTitle;
  } catch {
    // keep default
  }
}

async function handleLogin() {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入账号和密码');
    return;
  }
  loading.value = true;
  try {
    await authStore.login(form.username, form.password);
    if (form.rememberMe) {
      localStorage.setItem('chs_saved_user', form.username);
    } else {
      localStorage.removeItem('chs_saved_user');
    }
    ElMessage.success('登录成功，欢迎进入 CHS-DRG 支付管理与 AI 智能监管协同平台');
    const qRedirect = route.query.redirect ? String(route.query.redirect) : '';
    const target = qRedirect && !qRedirect.startsWith('/login') ? qRedirect : defaultEntry.value || '/index';
    router.replace(target);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchBranding();
});
</script>

<style scoped>
.login {
  --login-ink: #173f62;
  --login-accent: #0f6f9f;
  --login-accent-hover: #0b6390;
  --login-border: #bdd9e9;

  position: relative;
  display: flex;
  min-height: 100vh;
  width: 100%;
  overflow: hidden;
  background-color: #dcecf7;
  background-image: url('/images/clinical-data-login.jpg');
  background-size: cover;
  background-position: center center;
  background-repeat: no-repeat;
}

.login::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, rgba(14, 75, 116, 0.02), rgba(14, 75, 116, 0.08) 48%, rgba(18, 69, 105, 0.28)),
    linear-gradient(180deg, rgba(14, 75, 116, 0) 58%, rgba(12, 51, 79, 0.32));
  pointer-events: none;
}

.login-shell {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  width: 100%;
  max-width: 1600px;
  min-height: 100vh;
  margin: 0 auto;
  padding: 64px clamp(32px, 7vw, 112px) 92px;
}

.login-form {
  position: relative;
  width: min(540px, 100%);
  box-sizing: border-box;
  padding: 44px 46px 30px;
  border: 1px solid rgba(255, 255, 255, 0.78);
  border-radius: 20px;
  overflow: hidden;
  background: linear-gradient(145deg, rgba(249, 253, 255, 0.96), rgba(235, 247, 254, 0.91));
  box-shadow: 0 28px 72px rgba(20, 68, 101, 0.3);
  backdrop-filter: blur(22px) saturate(120%);
}

.login-form::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 4px;
  background: linear-gradient(90deg, #7fd5f4, #289dda 52%, #176da7);
}

.brand-intro {
  display: flex;
  align-items: center;
  gap: 18px;
  margin-bottom: 12px;
}

.insurance-logo {
  flex: 0 0 112px;
  width: 112px;
  height: 68px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.title {
  flex: 1;
  min-width: 0;
  margin: 0;
  color: var(--login-ink);
  font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif;
  font-size: clamp(21px, 1.55vw, 25px);
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.38;
  /* Fix prototype white-space: pre overflow bug while preserving explicit \n */
  white-space: pre-line;
  word-break: break-word;
}

.login-form__hint {
  margin: 0 0 24px;
  color: #42677d;
  font-size: 13.5px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.login-hosp-tag {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f6f9f;
  background: rgba(15, 111, 159, 0.09);
  padding: 3px 10px;
  border-radius: 999px;
}

.chs-form :deep(.el-form-item) {
  margin-bottom: 20px;
}

.chs-form :deep(.el-input__wrapper) {
  min-height: 50px;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 0 0 1px var(--login-border) inset;
  padding: 0 14px;
  transition: box-shadow 0.16s ease;
}

.chs-form :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #69acd0 inset;
}

.chs-form :deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 2px var(--login-accent) inset;
}

.input-icon {
  font-size: 17px;
  color: #4d7f9b;
}

.remember-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 22px;
}

.remember-me :deep(.el-checkbox__label) {
  color: #42677d;
  font-size: 13.5px;
}

.mysql-badge {
  font-size: 11.5px;
  color: #0f6f9f;
  background: rgba(15, 111, 159, 0.1);
  padding: 3px 9px;
  border-radius: 999px;
  font-weight: 600;
}

.login-button {
  width: 100%;
  min-height: 50px;
  border-radius: 10px;
  background: var(--login-accent);
  border-color: var(--login-accent);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.22em;
  color: #ffffff;
}

.login-button:hover,
.login-button:focus {
  background: var(--login-accent-hover);
  border-color: var(--login-accent-hover);
}

.quick-accounts {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed rgba(114, 165, 198, 0.45);
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.qa-label {
  font-size: 12px;
  color: #42677d;
}

.qa-chip {
  border: 1px solid #b5d6ea;
  background: rgba(255, 255, 255, 0.82);
  color: #173f62;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s;
}
.qa-chip:hover {
  background: #0f6f9f;
  border-color: #0f6f9f;
  color: #ffffff;
}

.el-login-footer {
  position: absolute;
  z-index: 1;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 32px);
  padding: 6px 16px;
  border: 1px solid rgba(255, 255, 255, 0.28);
  border-radius: 999px;
  background: rgba(12, 51, 79, 0.76);
  backdrop-filter: blur(8px);
  color: #ffffff;
  font-family: Arial, 'Microsoft YaHei', sans-serif;
  font-size: 12px;
  letter-spacing: 0.05em;
  text-align: center;
  text-shadow: 0 1px 4px rgba(2, 16, 27, 0.5);
}

@media (max-width: 768px) {
  .login-shell {
    justify-content: center;
    padding: 40px 20px 88px;
  }
  .login-form {
    padding: 36px 28px 26px;
  }
  .insurance-logo {
    flex: 0 0 96px;
    width: 96px;
    height: 58px;
  }
}
</style>
