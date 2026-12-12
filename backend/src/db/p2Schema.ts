import { DbAdapter } from './adapter';

// 100% MySQL 8.4.5 & SQLite Dual-Compatible DDL for Full Portal Expansion (5 new tables -> 80 total)
export const P2_TABLES_DDL: string[] = [
  // 1. 公立医院综合绩效监测（国考）指标与填报审核表
  `CREATE TABLE IF NOT EXISTS perf_national_indicator (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    dimension VARCHAR(32) NOT NULL,
    indicator_type VARCHAR(24) NOT NULL DEFAULT 'exam',
    code VARCHAR(32) NOT NULL,
    name VARCHAR(160) NOT NULL,
    unit VARCHAR(24) NOT NULL DEFAULT '%',
    direction VARCHAR(16) NOT NULL DEFAULT 'higher',
    full_score DECIMAL(8,2) NOT NULL DEFAULT 100,
    actual_score DECIMAL(8,2) NOT NULL DEFAULT 85,
    hospital_val DECIMAL(12,2) NOT NULL DEFAULT 0,
    yangpu_val DECIMAL(12,2) NOT NULL DEFAULT 0,
    jiading_val DECIMAL(12,2) NOT NULL DEFAULT 0,
    prev_year_val DECIMAL(12,2) NOT NULL DEFAULT 0,
    national_bench DECIMAL(12,2) NOT NULL DEFAULT 0,
    audit_status VARCHAR(24) NOT NULL DEFAULT 'approved',
    submitted_by VARCHAR(64) DEFAULT '医务部质控办',
    remark VARCHAR(255) DEFAULT '',
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 2. 国家 10 大重点单病种质量监测表（院/科/医生组）
  `CREATE TABLE IF NOT EXISTS perf_single_disease (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    med_group_name VARCHAR(100) NOT NULL,
    disease_code VARCHAR(32) NOT NULL,
    disease_name VARCHAR(120) NOT NULL,
    case_count INT NOT NULL DEFAULT 0,
    avg_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    bench_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    avg_los DECIMAL(6,2) NOT NULL DEFAULT 0,
    bench_los DECIMAL(6,2) NOT NULL DEFAULT 0,
    mortality_rate DECIMAL(6,2) NOT NULL DEFAULT 0,
    quality_score DECIMAL(6,2) NOT NULL DEFAULT 92,
    is_compliant TINYINT NOT NULL DEFAULT 1,
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 3. 全院与科室经济运营月度预算及收入工作量表（含 DRG/非DRG、门急诊、住院、床位、手术）
  `CREATE TABLE IF NOT EXISTS econ_ops_monthly (
    id VARCHAR(64) PRIMARY KEY,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    month_tag VARCHAR(16) NOT NULL,
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    outpatient_visits INT NOT NULL DEFAULT 0,
    outpatient_budget_visits INT NOT NULL DEFAULT 0,
    er_visits INT NOT NULL DEFAULT 0,
    er_budget_visits INT NOT NULL DEFAULT 0,
    inpatient_discharges INT NOT NULL DEFAULT 0,
    inpatient_budget_discharges INT NOT NULL DEFAULT 0,
    outpatient_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    outpatient_budget_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    er_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    er_budget_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    inpatient_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    inpatient_budget_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    drg_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    drg_budget_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    non_drg_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    non_drg_budget_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    drug_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    neg_drug_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    consumable_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    exam_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    labor_rev_wan DECIMAL(12,2) NOT NULL DEFAULT 0,
    bed_open INT NOT NULL DEFAULT 40,
    bed_occupancy_rate DECIMAL(6,2) NOT NULL DEFAULT 88,
    surgery_total INT NOT NULL DEFAULT 0,
    surgery_l4 INT NOT NULL DEFAULT 0,
    surgery_minimally INT NOT NULL DEFAULT 0,
    surgery_day INT NOT NULL DEFAULT 0,
    avg_preop_days DECIMAL(5,2) NOT NULL DEFAULT 1.8,
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 4. 急诊实时业务监控与绿色通道快照表
  `CREATE TABLE IF NOT EXISTS er_realtime_snapshot (
    id VARCHAR(64) PRIMARY KEY,
    campus_code VARCHAR(32) NOT NULL,
    campus_name VARCHAR(64) NOT NULL,
    total_beds INT NOT NULL DEFAULT 160,
    occupied_beds INT NOT NULL DEFAULT 102,
    rescue_total INT NOT NULL DEFAULT 40,
    rescue_occupied INT NOT NULL DEFAULT 24,
    obs_total INT NOT NULL DEFAULT 60,
    obs_occupied INT NOT NULL DEFAULT 38,
    triage_1_cnt INT NOT NULL DEFAULT 14,
    triage_2_cnt INT NOT NULL DEFAULT 48,
    triage_3_cnt INT NOT NULL DEFAULT 166,
    triage_4_cnt INT NOT NULL DEFAULT 215,
    triage_5_cnt INT NOT NULL DEFAULT 92,
    ambulance_120_cnt INT NOT NULL DEFAULT 34,
    green_trauma_cnt INT NOT NULL DEFAULT 22,
    green_chest_cnt INT NOT NULL DEFAULT 19,
    green_stroke_cnt INT NOT NULL DEFAULT 15,
    outcome_admit INT NOT NULL DEFAULT 88,
    outcome_leave INT NOT NULL DEFAULT 210,
    outcome_transfer INT NOT NULL DEFAULT 18,
    outcome_outpatient INT NOT NULL DEFAULT 145,
    outcome_death INT NOT NULL DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL
  )`,

  // 5. 五官科（专科）实时在院床位交班白板表
  `CREATE TABLE IF NOT EXISTS ent_handover_patient (
    id VARCHAR(64) PRIMARY KEY,
    team_name VARCHAR(32) NOT NULL,
    bed_no VARCHAR(16) NOT NULL,
    alert_code VARCHAR(16) DEFAULT '',
    admit_date VARCHAR(16) NOT NULL,
    patient_name VARCHAR(64) NOT NULL,
    gender_age VARCHAR(24) NOT NULL,
    diagnosis VARCHAR(200) NOT NULL,
    surgery_flag VARCHAR(32) DEFAULT '',
    discharge_plan VARCHAR(32) DEFAULT '',
    doctor_name VARCHAR(64) NOT NULL,
    handover_note VARCHAR(300) DEFAULT '',
    risk_level VARCHAR(16) NOT NULL DEFAULT 'normal',
    updated_at VARCHAR(32) NOT NULL
  )`,
];

export const P2_INDEXES_DDL: string[] = [
  'CREATE INDEX idx_perf_ind_dim ON perf_national_indicator (year_tag, dimension)',
  'CREATE INDEX idx_perf_sd_dis ON perf_single_disease (disease_code, campus_code)',
  'CREATE INDEX idx_econ_ym_dept ON econ_ops_monthly (year_tag, month_tag, dept_code)',
  'CREATE INDEX idx_econ_camp ON econ_ops_monthly (campus_code, month_tag)',
  'CREATE INDEX idx_ent_team ON ent_handover_patient (team_name, bed_no)',
];

export async function ensureP2Schema(db: DbAdapter): Promise<void> {
  await db.execBatch(P2_TABLES_DDL);
  for (const idx of P2_INDEXES_DDL) {
    try {
      await db.execute(idx);
    } catch {
      // Index already exists
    }
  }
}
