import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'fs';
import path from 'path';
import { env } from './config/env';

// DRG Payment Management V1.0 Modules (/api/* + Wanda 6001)
import drgAuthRoutes from './modules/auth/routes';
import dictRoutes from './modules/dict/routes';
import drgOpsRoutes, { handleWandaPriorApi } from './modules/drgOps/routes';
import p0DrgRoutes from './modules/drgOps/p0Routes';
import emrQcRoutes from './modules/emrQc/routes';
import setlQcRoutes from './modules/setlQc/routes';
import setlUploadRoutes from './modules/setlUpload/routes';
import smartAuditRoutes from './modules/smartAudit/routes';
import hospitalOpsRoutes from './modules/hospitalOps/routes';

// AI Supervision & Operations Synergy Modules (/prod-api/*)
import aiAuthRoutes from './aiRoutes/authRoutes';
import aiCaseRoutes from './aiRoutes/caseRoutes';
import aiPregroupRoutes from './aiRoutes/pregroupRoutes';
import aiPortraitRoutes from './aiRoutes/portraitRoutes';
import aiDecisionRoutes from './aiRoutes/decisionRoutes';
import aiAgentRoutes from './aiRoutes/agentRoutes';
import aiReportRoutes from './aiRoutes/reportRoutes';
import aiGroupRoutes from './aiRoutes/groupRoutes';
import aiKbRoutes from './aiRoutes/kbRoutes';

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false, contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Unified Health Probe
  app.get('/api/health', (_req, res) => {
    res.json({
      code: 200,
      status: 'ok',
      software: 'CHS-DRG 支付管理与全院精细化运营 AI 协同一体化平台',
      version: 'V3.0',
      dbType: env.dbType,
      mysqlDatabase: env.dbType === 'mysql' ? env.mysql.database : undefined,
      redisEnabled: env.redis.enabled,
      timestamp: new Date().toISOString(),
    });
  });

  // Wanda 6001 Real-Time Interface (HIS/EMR Integration)
  app.post('/zfjg/prior/drgyjpt', handleWandaPriorApi);
  app.post('/zfjg/prior/dipyjpt', handleWandaPriorApi);

  // Part 1: DRG Payment Management APIs (/api/*)
  app.use('/api/auth', drgAuthRoutes);
  app.use('/api/dict', dictRoutes);
  app.use('/api/drg/p0', p0DrgRoutes);
  app.use('/api/drg', drgOpsRoutes);
  app.use('/api/emr-qc', emrQcRoutes);
  app.use('/api/setl-qc', setlQcRoutes);
  app.use('/api/setl-upload', setlUploadRoutes);
  app.use('/api/smart-audit', smartAuditRoutes);
  app.use('/api/hospital-ops', hospitalOpsRoutes);

  // Part 2: AI Supervision & Operations Synergy APIs (/prod-api/*)
  const aiApi = express.Router();
  aiApi.use(aiAuthRoutes);
  aiApi.use(aiCaseRoutes);
  aiApi.use(aiPregroupRoutes);
  aiApi.use(aiPortraitRoutes);
  aiApi.use(aiDecisionRoutes);
  aiApi.use(aiAgentRoutes);
  aiApi.use(aiReportRoutes);
  aiApi.use(aiGroupRoutes);
  aiApi.use(aiKbRoutes);
  app.use('/prod-api', aiApi);

  // Static SPA hosting for single-port local demo (separate Nginx used in production)
  if (fs.existsSync(path.join(env.frontendDistDir, 'index.html'))) {
    app.use(express.static(env.frontendDistDir));
    app.get(/^(?!\/api\/|\/prod-api\/|\/zfjg\/).*/, (_req, res) => {
      res.sendFile(path.join(env.frontendDistDir, 'index.html'));
    });
  }

  app.use((req, res) => {
    res.status(404).json({ code: 404, msg: `接口路径不存在: ${req.method} ${req.originalUrl}` });
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Unified API Error]', err);
    const status = Number(err?.status || 500);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      code: status >= 400 && status < 600 ? status : 500,
      msg: err?.message || '服务器内部错误',
    });
  });

  return app;
}
