# 独立 MySQL 8.4.5 数据库建库与切换指南（V3.0 · 80 张表）

本一体化平台默认采用 **独立 MySQL 8.4.5** 作为生产数据库（同时保留本地 SQLite 零依赖模式用于免装库单机演示）。

## 1. 全库结构概览（共 80 张 InnoDB 表，`utf8mb4_0900_ai_ci`）

`init-mysql.sql` 由 `backend/src/db/exportMysqlDdl.ts` 自动生成，包含全部 **80 张核心业务表**与高频查询索引：

1. **第一部分：DRG 支付管理核心表（46 张，覆盖 95 项软测全闭环）**
   - 组织与 RBAC：`sys_campus`, `sys_dept`, `sys_med_group`, `sys_doctor`, `sys_role`, `sys_menu`, `sys_role_menu`, `sys_user`, `sys_audit_log`, `sys_kv_config`
   - 字典与政策：`dict_item`, `dict_icd10`, `dict_icd9`, `drg_catalog`, `local_policy_rule`, `drg_target_config`, `drg_indicator_template`
   - 病例与结算：`case_record`, `case_diag`, `case_oper`, `case_fee_item`, `settlement_import_batch`, `settlement_import_record`, `settlement_appeal`
   - 病案与清单质控：`qc_rule`, `qc_issue`, `qc_annotation`, `qc_annotation_preset`, `qc_sample_task`, `qc_sample_item`, `qc_manual_workload`, `setl_list`, `setl_list_snapshot`, `setl_workflow_node`, `setl_auto_approve_rule`
   - 上报与智能审核：`nhsa_upload_config`, `nhsa_upload_log`, `nhsa_upload_ticket`, `audit_rule`, `audit_rule_log`, `audit_violation`, `violation_bill`, `violation_appeal`, `self_check_policy`, `self_check_plan`, `self_check_result`
2. **第二部分：AI 智能监管与运营协同核心表（24 张）**
   - 电子病历与双线审核：`ai_emr_cases`, `ai_emr_fee_items`, `ai_audit_batches`
   - 预分组与多维画像：`ai_pregroup_sessions`, `ai_pregroup_versions`, `ai_portrait_drg_groups`, `ai_portrait_trends`
   - 药械目录与云影像：`ai_catalog_innovation_drugs`, `ai_catalog_consumables`, `ai_catalog_negotiated_drugs`, `ai_imaging_exams`, `ai_imaging_access_logs`
   - 智能体与知识库：`ai_agents`, `ai_agent_run_logs`, `ai_chat_sessions`, `ai_chat_messages`, `ai_agent_tasks`, `ai_adrg_groups`, `ai_adrg_codings`, `ai_adrg_rules`, `ai_kb_documents`, `ai_kb_chunks`, `ai_kb_milvus_config`, `ai_generated_reports`
3. **第三部分：DRG 全成本 / 耗材控费 / 重点病种 / 采集配置表（5 张，P0 扩展）**
   - `drg_cost_accounting`, `drg_consumable_usage`, `drg_key_disease_budget`, `drg_inapplicable_case`, `setl_collect_rule`
4. **第四部分：全院综合绩效（国考/单病种）/ 经济运营 / 急诊大屏 / 五官科交班表（5 张，V3.0 扩展）**
   - `perf_national_indicator`, `perf_single_disease`, `econ_ops_monthly`, `er_realtime_snapshot`, `ent_handover_patient`

## 2. 独立 MySQL 8.4.5 初始化与升级步骤

```sql
-- 1) 创建独立数据库与应用账号（保留旧库 drg_payment_sys 作为热备份互不干扰）
CREATE DATABASE IF NOT EXISTS drg_ai_unified
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'drg_app'@'%' IDENTIFIED BY 'DrgMysql#2026';
GRANT ALL PRIVILEGES ON drg_ai_unified.* TO 'drg_app'@'%';
FLUSH PRIVILEGES;
```

```bash
# 2) 导入完整 80 表建库脚本
mysql -h 127.0.0.1 -P 3306 -u drg_app -p drg_ai_unified < database/init-mysql.sql

# 3) 配置 backend/.env 启用独立 MySQL + Redis
DB_TYPE=mysql
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=drg_app
MYSQL_PASSWORD=DrgMysql#2026
MYSQL_DATABASE=drg_ai_unified
REDIS_ENABLED=true

# 4) 启动后端（首次自动检测并幂等初始化全量仿真数据；如需强刷重置执行 --force）
cd backend && node dist/db/runSeed.js --force && node dist/index.js
```
