import { env } from './config/env';
import { initDb } from './db/adapter';
import { cache } from './db/cache';
import { seedDatabase } from './db/seed';
import { createApp } from './app';

async function bootstrap() {
  const t0 = Date.now();
  const db = await initDb();
  await seedDatabase(db, false);
  await cache.init();

  const app = createApp();
  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log('====================================================================');
    console.log('  CHS-DRG 支付管理与全院精细化运营 AI 协同一体化平台 V3.0 已启动');
    console.log(`  访问地址: http://127.0.0.1:${env.port}/index (门户: /portal)`);
    console.log(`  数据库模式: ${env.dbType.toUpperCase()} | Redis: ${env.redis.enabled ? 'ENABLED' : 'MEMORY_FALLBACK'}`);
    console.log(`  万达6001实时接口: POST http://127.0.0.1:${env.port}/zfjg/prior/drgyjpt`);
    console.log(`  启动耗时: ${Date.now() - t0}ms`);
    console.log('====================================================================');
  });

  const shutdown = async () => {
    server.close(async () => {
      await cache.close();
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[Bootstrap] Fatal error:', err);
  process.exit(1);
});
