import { DbAdapter } from './adapter';

// 100% MySQL 8.4.5 & SQLite Dual-Compatible DDL for all AI Supervision & Operations Synergy Modules (22 tables)
export const AI_TABLES_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS ai_emr_cases (
    case_id VARCHAR(64) PRIMARY KEY,
    patient_name_masked VARCHAR(64) NOT NULL,
    patient_name_raw VARCHAR(64) NOT NULL,
    gender VARCHAR(16) NOT NULL,
    age INT NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    attending_doctor VARCHAR(64) NOT NULL,
    hospital_name VARCHAR(128) NOT NULL,
    med_type_code VARCHAR(32) NOT NULL,
    med_type_name VARCHAR(64) NOT NULL,
    ins_type VARCHAR(64) NOT NULL,
    visit_biz_no VARCHAR(64) NOT NULL,
    setl_no VARCHAR(64) NOT NULL,
    inp_no VARCHAR(64) NOT NULL,
    admit_time VARCHAR(32) NOT NULL,
    discharge_time VARCHAR(32) NOT NULL,
    los_days INT NOT NULL,
    primary_diag_code VARCHAR(32) NOT NULL,
    primary_diag_name VARCHAR(160) NOT NULL,
    primary_proc_code VARCHAR(32) DEFAULT '',
    primary_proc_name VARCHAR(160) DEFAULT '',
    total_fee DOUBLE NOT NULL,
    fund_pay DOUBLE NOT NULL,
    cash_pay DOUBLE NOT NULL,
    self_pay DOUBLE NOT NULL,
    drg_code VARCHAR(32) NOT NULL,
    drg_name VARCHAR(160) NOT NULL,
    drg_weight DOUBLE NOT NULL,
    drg_std_fee DOUBLE NOT NULL,
    audit_status VARCHAR(32) DEFAULT 'PENDING',
    latest_batch_no INT DEFAULT 0,
    snapshot_hash VARCHAR(64) NOT NULL,
    diagnoses_json LONGTEXT NOT NULL,
    procedures_json LONGTEXT NOT NULL,
    fee_categories_json LONGTEXT NOT NULL,
    documents_json LONGTEXT NOT NULL,
    history_visits_json LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_emr_fee_items (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    seq_no INT NOT NULL,
    fee_time VARCHAR(32) NOT NULL,
    item_name VARCHAR(180) NOT NULL,
    item_code VARCHAR(64) NOT NULL,
    yb_catalog_name VARCHAR(180) NOT NULL,
    detail_category VARCHAR(64) NOT NULL,
    yb_category VARCHAR(64) NOT NULL,
    spec VARCHAR(100) NOT NULL,
    qty DOUBLE NOT NULL,
    unit_price DOUBLE NOT NULL,
    amount DOUBLE NOT NULL,
    order_dept VARCHAR(64) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_audit_batches (
    id VARCHAR(64) PRIMARY KEY,
    batch_no INT NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    snapshot_hash VARCHAR(64) NOT NULL,
    rule_version VARCHAR(32) NOT NULL,
    overall_status VARCHAR(64) NOT NULL,
    compliance_status VARCHAR(64) NOT NULL,
    compliance_checked INT NOT NULL,
    compliance_flagged INT NOT NULL,
    compliance_risk_score VARCHAR(32) DEFAULT '—',
    clinical_status VARCHAR(64) NOT NULL,
    clinical_checked INT NOT NULL,
    clinical_flagged INT NOT NULL,
    clinical_max_severity VARCHAR(32) NOT NULL,
    compliance_rules_json LONGTEXT NOT NULL,
    clinical_anomalies_json LONGTEXT NOT NULL,
    clinical_rules_json LONGTEXT NOT NULL,
    evidence_chain_json LONGTEXT NOT NULL,
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_pregroup_sessions (
    session_id VARCHAR(64) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    rule_set VARCHAR(64) NOT NULL,
    icd_version VARCHAR(32) NOT NULL,
    year_tag VARCHAR(16) NOT NULL,
    dict_hash VARCHAR(64) NOT NULL,
    current_version INT DEFAULT 1,
    active_drg_code VARCHAR(32) NOT NULL,
    active_drg_name VARCHAR(160) NOT NULL,
    active_weight DOUBLE NOT NULL,
    messages_json LONGTEXT NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_pregroup_versions (
    id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    version_no INT NOT NULL,
    change_note VARCHAR(255) NOT NULL,
    primary_diag_code VARCHAR(32) NOT NULL,
    primary_diag_name VARCHAR(160) NOT NULL,
    primary_proc_code VARCHAR(32) NOT NULL,
    primary_proc_name VARCHAR(160) NOT NULL,
    mdc_code VARCHAR(32) NOT NULL,
    mdc_name VARCHAR(160) NOT NULL,
    adrg_code VARCHAR(32) NOT NULL,
    adrg_name VARCHAR(160) NOT NULL,
    drg_code VARCHAR(32) NOT NULL,
    drg_name VARCHAR(160) NOT NULL,
    group_status VARCHAR(64) NOT NULL,
    weight DOUBLE NOT NULL,
    avg_fee DOUBLE NOT NULL,
    hist_cases INT NOT NULL,
    avg_los DOUBLE NOT NULL,
    elapsed_sec DOUBLE NOT NULL,
    stage_count INT NOT NULL,
    trace_json LONGTEXT NOT NULL,
    alternatives_json LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_portrait_drg_groups (
    drg_code VARCHAR(32) PRIMARY KEY,
    drg_name VARCHAR(160) NOT NULL,
    adrg_code VARCHAR(32) NOT NULL,
    adrg_name VARCHAR(160) NOT NULL,
    mdc_code VARCHAR(32) NOT NULL,
    mdc_name VARCHAR(160) NOT NULL,
    group_type VARCHAR(32) NOT NULL,
    ins_types VARCHAR(64) NOT NULL,
    case_count INT NOT NULL,
    weight DOUBLE NOT NULL,
    total_weight DOUBLE NOT NULL,
    avg_los DOUBLE NOT NULL,
    total_fee DOUBLE NOT NULL,
    drg_fee DOUBLE NOT NULL,
    yb_actual_fee DOUBLE NOT NULL,
    pay_rate DOUBLE NOT NULL,
    profit_loss DOUBLE NOT NULL,
    cmi DOUBLE NOT NULL,
    avg_fee DOUBLE NOT NULL,
    annual_ref_fee DOUBLE NOT NULL,
    fee_ratio DOUBLE NOT NULL,
    fee_cv DOUBLE NOT NULL,
    is_focus TINYINT DEFAULT 0,
    is_high_cv TINYINT DEFAULT 0,
    dept_breakdown_json LONGTEXT NOT NULL,
    fee14_json LONGTEXT NOT NULL,
    scatter_json LONGTEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_portrait_trends (
    id VARCHAR(64) PRIMARY KEY,
    period_label VARCHAR(32) NOT NULL,
    ins_type VARCHAR(32) NOT NULL,
    pay_rate DOUBLE NOT NULL,
    profit_loss DOUBLE NOT NULL,
    case_count INT NOT NULL,
    total_fee DOUBLE NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_catalog_innovation_drugs (
    id VARCHAR(64) PRIMARY KEY,
    seq_no INT NOT NULL,
    drug_code VARCHAR(64) NOT NULL,
    generic_name VARCHAR(200) NOT NULL,
    spec_pack VARCHAR(160) NOT NULL,
    pack_unit VARCHAR(32) NOT NULL,
    manufacturer VARCHAR(180) NOT NULL,
    effective_date VARCHAR(32) NOT NULL,
    expire_date VARCHAR(32) NOT NULL,
    icd_prefix VARCHAR(32) DEFAULT ''
  )`,

  `CREATE TABLE IF NOT EXISTS ai_catalog_consumables (
    id VARCHAR(64) PRIMARY KEY,
    seq_no INT NOT NULL,
    yb_code VARCHAR(64) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    approval_no VARCHAR(120) NOT NULL,
    enterprise_name VARCHAR(180) NOT NULL,
    icd_prefix VARCHAR(32) DEFAULT ''
  )`,

  `CREATE TABLE IF NOT EXISTS ai_catalog_negotiated_drugs (
    id VARCHAR(64) PRIMARY KEY,
    unified_code VARCHAR(64) NOT NULL,
    generic_name VARCHAR(200) NOT NULL,
    spec_pack VARCHAR(160) NOT NULL,
    pack_unit VARCHAR(32) NOT NULL,
    mah_holder VARCHAR(180) NOT NULL,
    rule_basis VARCHAR(255) NOT NULL,
    purchase_status VARCHAR(64) NOT NULL,
    catalog_raw VARCHAR(100) NOT NULL,
    icd_prefix VARCHAR(32) DEFAULT ''
  )`,

  `CREATE TABLE IF NOT EXISTS ai_imaging_exams (
    exam_id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    patient_masked VARCHAR(64) NOT NULL,
    exam_time VARCHAR(32) NOT NULL,
    modality VARCHAR(32) NOT NULL,
    body_part VARCHAR(120) NOT NULL,
    scope_type VARCHAR(32) NOT NULL,
    report_summary VARCHAR(255) NOT NULL,
    findings TEXT NOT NULL,
    impression TEXT NOT NULL,
    exam_item VARCHAR(160) NOT NULL,
    report_no VARCHAR(64) NOT NULL,
    series_json TEXT NOT NULL,
    seed_variant INT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_imaging_access_logs (
    id VARCHAR(64) PRIMARY KEY,
    exam_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    operator VARCHAR(64) NOT NULL,
    action VARCHAR(255) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_agents (
    agent_code VARCHAR(64) PRIMARY KEY,
    agent_name VARCHAR(100) NOT NULL,
    domain_id VARCHAR(64) NOT NULL,
    domain_name VARCHAR(120) NOT NULL,
    description VARCHAR(500) NOT NULL,
    entry_path VARCHAR(128) NOT NULL,
    run_mode VARCHAR(32) NOT NULL,
    published TINYINT DEFAULT 1,
    enabled TINYINT DEFAULT 1,
    draft_version INT DEFAULT 1,
    published_version VARCHAR(64) NOT NULL,
    model_label VARCHAR(160) NOT NULL,
    capabilities_json TEXT NOT NULL,
    default_prompt LONGTEXT NOT NULL,
    business_prompt LONGTEXT NOT NULL,
    safety_rules TEXT NOT NULL,
    safety_boundary VARCHAR(500) NOT NULL,
    tools_json LONGTEXT NOT NULL,
    max_duration_sec INT DEFAULT 120,
    max_model_turns INT DEFAULT 8,
    max_tool_calls INT DEFAULT 12,
    orbit_angle INT DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_agent_run_logs (
    run_id VARCHAR(64) PRIMARY KEY,
    agent_code VARCHAR(64) NOT NULL,
    agent_name VARCHAR(100) NOT NULL,
    run_mode VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    operator VARCHAR(64) NOT NULL,
    case_id VARCHAR(64) DEFAULT '',
    input_summary VARCHAR(255) NOT NULL,
    output_summary VARCHAR(500) NOT NULL,
    tools_used_json LONGTEXT NOT NULL,
    duration_ms INT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_chat_sessions (
    session_id VARCHAR(64) PRIMARY KEY,
    channel VARCHAR(32) NOT NULL,
    agent_code VARCHAR(64) NOT NULL,
    agent_name VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    short_hash VARCHAR(32) NOT NULL,
    turn_count INT DEFAULT 0,
    created_by VARCHAR(64) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    seq_no INT NOT NULL,
    role VARCHAR(32) NOT NULL,
    content LONGTEXT NOT NULL,
    agent_code VARCHAR(64) DEFAULT '',
    agent_name VARCHAR(100) DEFAULT '',
    meta_json LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_agent_tasks (
    task_id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    goal TEXT NOT NULL,
    routed_agents_json TEXT NOT NULL,
    case_id VARCHAR(64) DEFAULT '',
    status VARCHAR(32) NOT NULL,
    needs_review TINYINT DEFAULT 0,
    result_summary TEXT NOT NULL,
    trace_json LONGTEXT NOT NULL,
    created_by VARCHAR(64) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_adrg_groups (
    id VARCHAR(64) PRIMARY KEY,
    group_code VARCHAR(64) NOT NULL UNIQUE,
    group_name VARCHAR(160) NOT NULL,
    adrg_code VARCHAR(32) NOT NULL,
    audit_profile VARCHAR(64) DEFAULT '通用骨架',
    status TINYINT DEFAULT 1,
    mdc_name VARCHAR(160) DEFAULT '',
    description TEXT NOT NULL,
    sort_order INT DEFAULT 1,
    updated_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_adrg_codings (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL,
    coding_type VARCHAR(32) NOT NULL,
    code VARCHAR(32) NOT NULL,
    name VARCHAR(160) NOT NULL,
    is_required TINYINT DEFAULT 0,
    remark VARCHAR(255) DEFAULT ''
  )`,

  `CREATE TABLE IF NOT EXISTS ai_adrg_rules (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL,
    rule_code VARCHAR(64) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    track_type VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL,
    condition_desc TEXT NOT NULL,
    action_tip TEXT NOT NULL,
    enabled TINYINT DEFAULT 1
  )`,

  `CREATE TABLE IF NOT EXISTS ai_kb_documents (
    id VARCHAR(64) PRIMARY KEY,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(32) NOT NULL,
    file_size INT NOT NULL,
    vector_status VARCHAR(32) NOT NULL,
    vector_count INT DEFAULT 0,
    vectorized_at VARCHAR(32) DEFAULT '',
    uploaded_at VARCHAR(32) NOT NULL,
    tags VARCHAR(255) DEFAULT '',
    description VARCHAR(500) DEFAULT '',
    raw_content LONGTEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_kb_chunks (
    id VARCHAR(64) PRIMARY KEY,
    doc_id VARCHAR(64) NOT NULL,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    tokens_json LONGTEXT NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_kb_milvus_config (
    id INT PRIMARY KEY,
    host VARCHAR(128) NOT NULL,
    port INT NOT NULL,
    collection_name VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    collection_exists TINYINT DEFAULT 1,
    last_message VARCHAR(255) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,

  `CREATE TABLE IF NOT EXISTS ai_generated_reports (
    report_id VARCHAR(64) PRIMARY KEY,
    preset_key VARCHAR(64) NOT NULL,
    category VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    target_role VARCHAR(100) NOT NULL,
    version_tag VARCHAR(32) NOT NULL,
    case_id VARCHAR(64) DEFAULT '',
    file_name VARCHAR(180) NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    status VARCHAR(32) NOT NULL,
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,
];

export const AI_INDEXES_DDL: string[] = [
  'CREATE INDEX idx_ai_fee_case_seq ON ai_emr_fee_items (case_id, seq_no)',
  'CREATE INDEX idx_ai_audit_case ON ai_audit_batches (case_id, batch_no)',
  'CREATE INDEX idx_ai_pg_ver_sess ON ai_pregroup_versions (session_id, version_no)',
  'CREATE INDEX idx_ai_chat_msg_sess ON ai_chat_messages (session_id, seq_no)',
  'CREATE INDEX idx_ai_kb_chunk_doc ON ai_kb_chunks (doc_id, chunk_index)',
  'CREATE INDEX idx_ai_run_log_agent ON ai_agent_run_logs (agent_code, created_at)',
  'CREATE INDEX idx_ai_innov_icd ON ai_catalog_innovation_drugs (icd_prefix)',
  'CREATE INDEX idx_ai_cons_icd ON ai_catalog_consumables (icd_prefix)',
  'CREATE INDEX idx_ai_neg_icd ON ai_catalog_negotiated_drugs (icd_prefix)',
];

export async function ensureAiSchema(db: DbAdapter): Promise<void> {
  await db.execBatch(AI_TABLES_DDL);
  for (const idxSql of AI_INDEXES_DDL) {
    try {
      await db.execute(idxSql);
    } catch {
      // Index already exists on MySQL or SQLite
    }
  }
}
