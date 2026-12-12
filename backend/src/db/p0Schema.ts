import { DbAdapter } from './adapter';

// 100% MySQL 8.4.5 & SQLite Dual-Compatible DDL for P0 Fusion Modules (5 new tables -> 75 total)
export const P0_TABLES_DDL: string[] = [
  // 1. DRG 全成本核算与双维盈亏汇总表（按院区/险种/月份/科室/诊疗组/病组）
  `CREATE TABLE IF NOT EXISTS drg_cost_accounting (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    month_tag VARCHAR(16) NOT NULL,
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    insutype VARCHAR(16) NOT NULL DEFAULT '310',
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    med_group_code VARCHAR(32) NOT NULL,
    med_group_name VARCHAR(100) NOT NULL,
    drg_code VARCHAR(16) NOT NULL,
    drg_name VARCHAR(200) NOT NULL,
    mdc_code VARCHAR(16) NOT NULL,
    rw DECIMAL(10,4) NOT NULL DEFAULT 1,
    case_count INT NOT NULL DEFAULT 1,
    total_fee DECIMAL(14,2) NOT NULL DEFAULT 0,
    drg_income DECIMAL(14,2) NOT NULL DEFAULT 0,
    income_surplus DECIMAL(14,2) NOT NULL DEFAULT 0,
    personnel_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    drug_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    single_list_drug_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    tcm_herb_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    chargeable_consumable_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    non_chargeable_consumable_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    depreciation_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    intangible_amort_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    risk_fund_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    other_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    fiscal_subsidy DECIMAL(14,2) NOT NULL DEFAULT 0,
    total_full_cost DECIMAL(14,2) NOT NULL DEFAULT 0,
    cost_profit DECIMAL(14,2) NOT NULL DEFAULT 0,
    cost_profit_rate DECIMAL(8,2) NOT NULL DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 2. DRG 精细化医用耗材分析表（内置 C01-C06 六大类与去年未使用新增耗材标识）
  `CREATE TABLE IF NOT EXISTS drg_consumable_usage (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    med_group_code VARCHAR(32) NOT NULL,
    med_group_name VARCHAR(100) NOT NULL,
    drg_code VARCHAR(16) NOT NULL,
    drg_name VARCHAR(200) NOT NULL,
    cat_code VARCHAR(16) NOT NULL,
    cat_name VARCHAR(80) NOT NULL,
    item_code VARCHAR(64) NOT NULL,
    item_name VARCHAR(200) NOT NULL,
    spec VARCHAR(100) NOT NULL,
    grade VARCHAR(32) NOT NULL DEFAULT '高值耗材',
    case_count INT NOT NULL DEFAULT 1,
    total_qty DECIMAL(12,2) NOT NULL DEFAULT 1,
    prev_year_qty DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_new_this_year TINYINT NOT NULL DEFAULT 0,
    unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
    prev_year_amount DECIMAL(14,2) NOT NULL DEFAULT 0,
    avg_per_case DECIMAL(12,2) NOT NULL DEFAULT 0,
    std_benchmark DECIMAL(12,2) NOT NULL DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 3. 年度重点病种预算与多年度横向参考管控表（含上海扣除国谈新优药双口径）
  `CREATE TABLE IF NOT EXISTS drg_key_disease_budget (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    drg_code VARCHAR(16) NOT NULL,
    drg_name VARCHAR(200) NOT NULL,
    group_type VARCHAR(24) NOT NULL DEFAULT 'surgical',
    case_count INT NOT NULL DEFAULT 0,
    prev_case_count INT NOT NULL DEFAULT 0,
    budget_avg_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_avg_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    benchmark_avg_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    prev_year_avg_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    yoy_pct DECIMAL(8,2) NOT NULL DEFAULT 0,
    budget_drug_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_drug_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_negotiated_drug_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    budget_consumable_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_consumable_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_exam_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    actual_labor_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    std_pay_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    pay_rate DECIMAL(8,2) NOT NULL DEFAULT 100,
    pay_rate_ex_neg DECIMAL(8,2) NOT NULL DEFAULT 100,
    surplus DECIMAL(14,2) NOT NULL DEFAULT 0,
    surplus_ex_neg DECIMAL(14,2) NOT NULL DEFAULT 0,
    over_budget_ratio DECIMAL(8,2) NOT NULL DEFAULT 0,
    source_tag VARCHAR(64) NOT NULL DEFAULT '院级年度重点控费',
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 4. DRG 不适用病例台账（除外/床日/极长住院/康复等）
  `CREATE TABLE IF NOT EXISTS drg_inapplicable_case (
    id VARCHAR(64) PRIMARY KEY,
    setl_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    gend VARCHAR(8) NOT NULL,
    age INT NOT NULL,
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    med_group_name VARCHAR(100) NOT NULL,
    doctor_name VARCHAR(64) NOT NULL,
    insutype VARCHAR(16) NOT NULL DEFAULT '310',
    adm_time VARCHAR(32) NOT NULL,
    dscg_time VARCHAR(32) NOT NULL,
    act_ipt_days INT NOT NULL DEFAULT 65,
    main_diag_code VARCHAR(32) NOT NULL,
    main_diag_name VARCHAR(200) NOT NULL,
    main_oper_code VARCHAR(32) DEFAULT '',
    main_oper_name VARCHAR(200) DEFAULT '',
    total_fee DECIMAL(14,2) NOT NULL DEFAULT 0,
    fund_pay DECIMAL(14,2) NOT NULL DEFAULT 0,
    drug_fee DECIMAL(14,2) NOT NULL DEFAULT 0,
    consumable_fee DECIMAL(14,2) NOT NULL DEFAULT 0,
    exclude_category VARCHAR(64) NOT NULL,
    exclude_reason VARCHAR(255) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  // 5. 质控与结算清单数据采集规则配置表（来自正式平台 zkxt2/cjgzpz）
  `CREATE TABLE IF NOT EXISTS setl_collect_rule (
    id VARCHAR(64) PRIMARY KEY,
    rule_name VARCHAR(128) NOT NULL,
    visit_type VARCHAR(32) NOT NULL,
    insutype_name VARCHAR(64) NOT NULL,
    campus_code VARCHAR(32) NOT NULL DEFAULT 'ALL',
    freq_per_day INT NOT NULL DEFAULT 2,
    collect_mode VARCHAR(16) NOT NULL DEFAULT 'auto',
    cron_expr VARCHAR(64) NOT NULL DEFAULT '0 0 8,20 * * ?',
    enabled TINYINT NOT NULL DEFAULT 1,
    last_run_at VARCHAR(32),
    remark VARCHAR(255) DEFAULT '',
    updated_at VARCHAR(32) NOT NULL
  )`,
];

export const P0_INDEXES_DDL: string[] = [
  'CREATE INDEX idx_cost_ym_dept ON drg_cost_accounting (year_tag, month_tag, dept_code)',
  'CREATE INDEX idx_cost_drg ON drg_cost_accounting (drg_code, campus_code)',
  'CREATE INDEX idx_cons_cat_dept ON drg_consumable_usage (cat_code, dept_code)',
  'CREATE INDEX idx_cons_new ON drg_consumable_usage (is_new_this_year, campus_code)',
  'CREATE INDEX idx_key_dis_drg ON drg_key_disease_budget (drg_code, campus_code)',
  'CREATE INDEX idx_inapp_dept ON drg_inapplicable_case (dept_code, exclude_category)',
];

export async function ensureP0Schema(db: DbAdapter): Promise<void> {
  await db.execBatch(P0_TABLES_DDL);
  for (const idx of P0_INDEXES_DDL) {
    try {
      await db.execute(idx);
    } catch {
      // Index already exists
    }
  }
}
