import dotenv from 'dotenv';
import path from 'path';

const backendRoot = path.resolve(__dirname, '../..');
dotenv.config({ path: path.resolve(backendRoot, '.env') });

export const env = {
  port: Number(process.env.PORT || 9019),
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'chs-drg-ai-unified-platform-2026-secret-key',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || 'http://127.0.0.1:9019',
  dbType: (process.env.DB_TYPE || 'sqlite').toLowerCase() as 'mysql' | 'sqlite',
  sqlitePath: path.resolve(backendRoot, process.env.SQLITE_PATH || './data/drg_ai_unified.db'),
  mysql: {
    host: process.env.MYSQL_HOST || '127.0.0.1',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'drg_app',
    password: process.env.MYSQL_PASSWORD || 'DrgMysql#2026',
    database: process.env.MYSQL_DATABASE || 'drg_ai_unified',
  },
  redis: {
    enabled: String(process.env.REDIS_ENABLED || 'false').toLowerCase() === 'true',
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT || 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  uploadDir: path.resolve(backendRoot, process.env.UPLOAD_DIR || './data/uploads'),
  reportDir: path.resolve(backendRoot, process.env.REPORT_DIR || './data/reports'),
  fontsDir: path.resolve(backendRoot, './assets/fonts'),
  frontendDistDir: path.resolve(backendRoot, '../frontend/dist'),
  llm: {
    baseUrl: (process.env.LLM_BASE_URL || '').trim().replace(/\/+$/, ''),
    apiKey: (process.env.LLM_API_KEY || '').trim(),
    model: (process.env.LLM_MODEL || 'qwen2.5-32b-instruct').trim(),
  },
  milvus: {
    host: process.env.MILVUS_HOST || '10.1.93.225',
    port: Number(process.env.MILVUS_PORT || 19530),
    collection: process.env.MILVUS_COLLECTION || 'vector_store_1024',
  },
  asrHealthUrl: (process.env.ASR_HEALTH_URL || '').trim(),
};
