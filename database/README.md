# 独立 MySQL 8.4.5 数据库建库与切换指南

本一体化平台默认采用 **独立 MySQL 8.4.5** 作为生产数据库（同时保留本地 SQLite 零依赖模式用于免装库演示）。

## 1. 全库结构概览

`init-mysql.sql` 包含全部 **70 张 InnoDB (`utf8mb4_0900_ai_ci`) 核心表**与业务索引：
- **第一部分（46 张表）**：DRG 支付管理 5 大模块（院区/科室/医疗组/医师、RBAC 角色菜单用户、ICD-10/ICD-9/DRG 目录、住院病例/诊断/手术/费用明细、病案首页质控、医保结算清单质控与归档、局端上报网关与异常工单、三色智能审核与申诉/飞检自查）。
- **第二部分（24 张表）**：AI 智能监管与运营协同 14 大模块（脱敏电子病历与明细、双线 AI 审核批次与依据链、上海 DRG 2.0 预分组会话与版本、256 病组多维画像与 14 类费用结构、创新药/新优耗材/国谈药三大目录、云影像检查与调阅日志、8 大智能体配置与调用日志、AI 中枢对话与协同任务台账、【脑梗死】专项 ADRG 编码规则库、医保政策向量库与切片索引、专题 PDF 报告记录）。

## 2. 独立 MySQL 8.4.5 手动初始化步骤

```sql
-- 1) 创建独立应用账号与数据库
CREATE DATABASE IF NOT EXISTS drg_ai_unified
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'drg_app'@'%' IDENTIFIED BY 'DrgMysql#2026';
GRANT ALL PRIVILEGES ON drg_ai_unified.* TO 'drg_app'@'%';
FLUSH PRIVILEGES;
```

```bash
# 2) 导入完整 70 表建表脚本
mysql -h 127.0.0.1 -P 3306 -u drg_app -p drg_ai_unified < database/init-mysql.sql

# 3) 配置 backend/.env 切换为独立 MySQL 模式
DB_TYPE=mysql
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=drg_app
MYSQL_PASSWORD=DrgMysql#2026
MYSQL_DATABASE=drg_ai_unified

# 4) 初始化全量演示数据（可选，首次启动也会自动检测初始化）
cd backend && npm run db:seed
```
