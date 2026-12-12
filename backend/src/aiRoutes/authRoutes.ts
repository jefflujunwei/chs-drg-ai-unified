import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb, nowStr } from '../db/adapter';
import { env } from '../config/env';
import { requireAuth, signToken } from '../middleware/authMiddleware';

const router = Router();

export const DEFAULT_BRANDING = {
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

async function loadBrandingConfig() {
  const db = getDb();
  const row = await db.queryOne<any>('SELECT config_value_json, updated_at FROM sys_kv_config WHERE config_key = ?', [
    'platform_branding',
  ]);
  if (!row?.config_value_json) {
    return { ...DEFAULT_BRANDING, updatedAt: '' };
  }
  try {
    const parsed = JSON.parse(row.config_value_json);
    return { ...DEFAULT_BRANDING, ...parsed, updatedAt: row.updated_at || '' };
  } catch {
    return { ...DEFAULT_BRANDING, updatedAt: '' };
  }
}

router.get('/captchaImage', (_req, res) => {
  res.json({ code: 200, msg: '操作成功', captchaEnabled: false });
});

router.get('/branding/public', async (req, res, next) => {
  try {
    const cfg = await loadBrandingConfig();
    const username = String(req.query.username || '').trim();
    const customSaved = Boolean(cfg.updatedAt);
    let loginTitle = cfg.loginTitle;
    if (!customSaved && username === 'aijg') {
      loginTitle = cfg.systemTitle;
    }
    res.json({
      code: 200,
      data: {
        ...cfg,
        loginTitle,
        homeWelcome: '欢迎使用',
        homeTitle: cfg.systemTitle,
        homeSectionTitle: '智慧医保',
        homeSectionSubtitle: 'AI智能监管 · 数据驱动决策 · 全流程风险防控',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/branding', requireAuth, async (_req, res, next) => {
  try {
    const cfg = await loadBrandingConfig();
    res.json({ code: 200, data: cfg, defaults: DEFAULT_BRANDING });
  } catch (err) {
    next(err);
  }
});

router.put('/branding', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    const prev = await loadBrandingConfig();
    const nextCfg = {
      hospitalName: String(b.hospitalName ?? prev.hospitalName).trim() || DEFAULT_BRANDING.hospitalName,
      hospitalShortName: String(b.hospitalShortName ?? prev.hospitalShortName).trim() || DEFAULT_BRANDING.hospitalShortName,
      campusSubtitle: String(b.campusSubtitle ?? prev.campusSubtitle).trim(),
      systemTitle: String(b.systemTitle ?? prev.systemTitle).trim() || DEFAULT_BRANDING.systemTitle,
      loginTitle: String(b.loginTitle ?? prev.loginTitle).trim() || DEFAULT_BRANDING.loginTitle,
      browserTitle: String(b.browserTitle ?? prev.browserTitle).trim() || DEFAULT_BRANDING.browserTitle,
      sidebarTitle: String(b.sidebarTitle ?? prev.sidebarTitle).trim() || DEFAULT_BRANDING.sidebarTitle,
      sidebarSubTitle: String(b.sidebarSubTitle ?? prev.sidebarSubTitle).trim(),
      defaultEntry: b.defaultEntry === '/portal' ? '/portal' : '/index',
      footerContent: String(b.footerContent ?? prev.footerContent).trim() || DEFAULT_BRANDING.footerContent,
    };
    const now = nowStr();
    await db.execute('DELETE FROM sys_kv_config WHERE config_key = ?', ['platform_branding']);
    await db.execute(
      'INSERT INTO sys_kv_config (config_key, config_value_json, description, updated_at) VALUES (?, ?, ?, ?)',
      ['platform_branding', JSON.stringify(nextCfg), '平台医院机构名称与品牌展示配置', now]
    );
    res.json({ code: 200, msg: '机构与品牌配置已保存并生效', data: { ...nextCfg, updatedAt: now } });
  } catch (err) {
    next(err);
  }
});

// Unified login compatible with both RuoYi `/prod-api/login` and DRG `/api/auth/login`
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      res.status(400).json({ code: 400, msg: '请输入账号和密码' });
      return;
    }
    const db = getDb();
    const user = await db.queryOne<any>('SELECT * FROM sys_user WHERE username = ? AND status = 1', [String(username).trim()]);
    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
      res.status(401).json({ code: 401, msg: '账号或密码错误（内置体验账号：aijg / Wonders.3001680 或 drg_test / WsWonders.300168）' });
      return;
    }
    await db.execute('UPDATE sys_user SET last_login_at = ? WHERE id = ?', [nowStr(), user.id]);
    const authUser = {
      userId: user.id,
      username: user.username,
      realName: user.real_name,
      roleId: user.role_id,
      roleCode: user.role_code,
      deptCode: user.dept_code,
      doctorCode: user.doctor_code,
    };
    const token = signToken(authUser);
    res.json({ code: 200, msg: '登录成功', token });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (_req, res) => {
  res.json({ code: 200, msg: '退出成功' });
});

router.get('/getInfo', requireAuth, async (req, res, next) => {
  try {
    const db = getDb();
    const u = req.user!;
    const role = await db.queryOne<any>('SELECT * FROM sys_role WHERE id = ?', [u.roleId]);
    res.json({
      code: 200,
      msg: '操作成功',
      user: {
        userId: u.userId,
        userName: u.username,
        nickName: u.realName,
        roleName: role?.name || u.roleCode,
        deptCode: u.deptCode,
      },
      roles: [u.roleCode],
      permissions: ['*:*:*'],
    });
  } catch (err) {
    next(err);
  }
});

router.get('/ai/asr/health', async (_req, res) => {
  if (!env.asrHealthUrl) {
    res.json({ code: 200, ready: true, mode: 'browser_web_speech', message: '已启用浏览器原生 Web Speech 语音输入支持' });
    return;
  }
  try {
    const r = await fetch(env.asrHealthUrl, { signal: AbortSignal.timeout(2500) });
    res.json({ code: 200, ready: r.ok, mode: r.ok ? 'intranet_asr' : 'browser_web_speech' });
  } catch {
    res.json({ code: 200, ready: true, mode: 'browser_web_speech' });
  }
});

export default router;
