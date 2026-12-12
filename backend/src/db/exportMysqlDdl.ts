import fs from 'fs';
import path from 'path';
import { CORE_TABLES_DDL, CORE_INDEXES_DDL } from './schema';
import { AI_TABLES_DDL, AI_INDEXES_DDL } from './aiSchema';
import { P0_TABLES_DDL, P0_INDEXES_DDL } from './p0Schema';
import { P2_TABLES_DDL, P2_INDEXES_DDL } from './p2Schema';

export function generateMysqlInitSql(): string {
  const header = `-- ============================================================================
-- CHS-DRG 支付管理与全院精细化运营 AI 协同一体化平台 V3.0
-- 独立 MySQL 8.4.5 完整初始化建库建表脚本（DRG支付 46 表 + AI协同 24 表 + P0成本耗材 5 表 + 全院绩效经济急诊 5 表 = 80 张表）
-- 兼容万达信息医保支付方式改革与智能审核一体化接口规范 V3.0 与上海 DRG 2.0 引擎
-- ============================================================================

CREATE DATABASE IF NOT EXISTS drg_ai_unified
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE drg_ai_unified;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ============================
-- 第一部分：DRG 支付管理核心表 (46 张)
-- ============================

`;

  const coreSql = CORE_TABLES_DDL.map(
    (ddl) => `${ddl.trim()} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`
  ).join('\n\n');

  const aiHeader = `\n\n-- ============================
-- 第二部分：AI 智能监管与运营协同核心表 (24 张)
-- ============================\n\n`;

  const aiSql = AI_TABLES_DDL.map(
    (ddl) => `${ddl.trim()} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`
  ).join('\n\n');

  const p0Header = `\n\n-- ============================
-- 第三部分：DRG 全成本核算 / 耗材控费 / 重点病种 / 采集配置扩展表 (5 张)
-- ============================\n\n`;

  const p0Sql = P0_TABLES_DDL.map(
    (ddl) => `${ddl.trim()} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`
  ).join('\n\n');

  const p2Header = `\n\n-- ============================
-- 第四部分：综合绩效(国考/单病种) / 全院经济运营 / 急诊大屏 / 专科交班表 (5 张)
-- ============================\n\n`;

  const p2Sql = P2_TABLES_DDL.map(
    (ddl) => `${ddl.trim()} ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;`
  ).join('\n\n');

  const indexesSql = [...CORE_INDEXES_DDL, ...AI_INDEXES_DDL, ...P0_INDEXES_DDL, ...P2_INDEXES_DDL].map((idx) => `${idx};`).join('\n');

  const footer = `\n\n-- ============================
-- 第五部分：全库业务查询索引
-- ============================
${indexesSql}

SET FOREIGN_KEY_CHECKS = 1;
`;
  return header + coreSql + aiHeader + aiSql + p0Header + p0Sql + p2Header + p2Sql + footer;
}

if (require.main === module) {
  const outPath = path.resolve(__dirname, '../../../database/init-mysql.sql');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, generateMysqlInitSql(), 'utf8');
  console.log(`[DDL] Exported Unified MySQL 8.4.5 DDL (80 tables) to ${outPath}`);
}
