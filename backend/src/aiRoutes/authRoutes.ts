import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb, nowStr } from '../db/adapter';
import { env } from '../config/env';
import { requireAuth, signToken } from '../middleware/authMiddleware';

const router = Router();

router.get('/captchaImage', (_req, res) => {
  res.json({ code: 200, msg: '操作成功', captchaEnabled: false });
});

router.get('/branding/public', async (req, res) => {
  const username = String(req.query.username || '').trim();
  let loginTitle = '基于 AI 数智技术的\nDRG支付与智能监管协同平台';
  if (username === 'aijg') {
    loginTitle = '大病保险AI智能运营综合管理系统';
  } else if (username === 'drg_test') {
    loginTitle = 'CHS-DRG 支付管理与\nAI智能监管协同一体化平台';
  }
  res.json({
    code: 200,
    data: {
      loginTitle,
      browserTitle: 'CHS-DRG 支付管理与AI智能监管运营协同一体化平台',
      sidebarTitle: 'DRG-AI 监管+支付协同',
      footerContent: 'Copyright © 2025-2026 CHS-DRG 支付管理与AI智能监管运营协同一体化平台. All Rights Reserved.',
      homeWelcome: '欢迎使用',
      homeTitle: '大病保险AI智能运营综合管理系统',
      homeSectionTitle: '智慧医保',
      homeSectionSubtitle: 'AI智能监管 · 数据驱动决策 · 全流程风险防控',
    },
  });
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
