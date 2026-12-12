-- ============================================================================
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

CREATE TABLE IF NOT EXISTS sys_campus (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    address VARCHAR(255) NOT NULL,
    fixmedins_code VARCHAR(64) NOT NULL,
    fixmedins_name VARCHAR(128) NOT NULL,
    med_region_code VARCHAR(32) NOT NULL,
    med_region_name VARCHAR(64) NOT NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_dept (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    campus_code VARCHAR(32) NOT NULL,
    dept_category VARCHAR(32) NOT NULL,
    mgmt_dept_code VARCHAR(32) NOT NULL,
    mgmt_dept_name VARCHAR(100) NOT NULL,
    yb_dept_code VARCHAR(32) NOT NULL,
    yb_dept_name VARCHAR(100) NOT NULL,
    bed_count INT NOT NULL DEFAULT 40,
    status TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_med_group (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    leader_code VARCHAR(32) NOT NULL,
    leader_name VARCHAR(64) NOT NULL,
    status TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_doctor (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    med_group_code VARCHAR(32) NOT NULL,
    title VARCHAR(32) NOT NULL,
    doc_type VARCHAR(16) NOT NULL,
    yb_code VARCHAR(64) NOT NULL,
    status TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_role (
    id VARCHAR(64) PRIMARY KEY,
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    description VARCHAR(255),
    data_scope VARCHAR(32) NOT NULL DEFAULT 'all',
    status TINYINT NOT NULL DEFAULT 1,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_menu (
    id VARCHAR(64) PRIMARY KEY,
    parent_id VARCHAR(64),
    code VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    path VARCHAR(128),
    icon VARCHAR(64),
    menu_type VARCHAR(16) NOT NULL DEFAULT 'menu',
    perm_code VARCHAR(128),
    module_key VARCHAR(32) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    visible TINYINT NOT NULL DEFAULT 1,
    status TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_role_menu (
    id VARCHAR(64) PRIMARY KEY,
    role_id VARCHAR(64) NOT NULL,
    menu_id VARCHAR(64) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_user (
    id VARCHAR(64) PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    real_name VARCHAR(64) NOT NULL,
    role_id VARCHAR(64) NOT NULL,
    role_code VARCHAR(32) NOT NULL,
    dept_code VARCHAR(32),
    doctor_code VARCHAR(32),
    phone VARCHAR(32),
    email VARCHAR(128),
    status TINYINT NOT NULL DEFAULT 1,
    last_login_at VARCHAR(32),
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_audit_log (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64),
    username VARCHAR(64),
    module VARCHAR(64) NOT NULL,
    action VARCHAR(64) NOT NULL,
    target_id VARCHAR(64),
    detail_json TEXT,
    ip_addr VARCHAR(64),
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS dict_item (
    id VARCHAR(64) PRIMARY KEY,
    dict_type VARCHAR(64) NOT NULL,
    dict_name VARCHAR(100) NOT NULL,
    item_code VARCHAR(32) NOT NULL,
    item_name VARCHAR(128) NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    extra_json TEXT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS dict_icd10 (
    code VARCHAR(32) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    pinyin VARCHAR(64) NOT NULL,
    cc_level VARCHAR(16) NOT NULL DEFAULT 'NONE',
    mdc_code VARCHAR(16) NOT NULL,
    adrg_hint VARCHAR(16) NOT NULL,
    is_tcm TINYINT NOT NULL DEFAULT 0,
    exclude_codes_json TEXT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS dict_icd9 (
    code VARCHAR(32) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    pinyin VARCHAR(64) NOT NULL,
    is_main_surgery TINYINT NOT NULL DEFAULT 1,
    surgery_level VARCHAR(16) NOT NULL DEFAULT '三级',
    mdc_code VARCHAR(16) NOT NULL,
    adrg_hint VARCHAR(16) NOT NULL,
    related_diag_prefixes_json TEXT
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_catalog (
    drg_code VARCHAR(16) PRIMARY KEY,
    drg_name VARCHAR(200) NOT NULL,
    mdc_code VARCHAR(16) NOT NULL,
    mdc_name VARCHAR(128) NOT NULL,
    adrg_code VARCHAR(16) NOT NULL,
    group_type VARCHAR(16) NOT NULL,
    rw DECIMAL(10,4) NOT NULL,
    std_fee DECIMAL(12,2) NOT NULL,
    std_days DECIMAL(6,2) NOT NULL,
    is_base_group TINYINT NOT NULL DEFAULT 0,
    base_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    cc_type VARCHAR(8) NOT NULL DEFAULT '9',
    point_value DECIMAL(10,2) NOT NULL DEFAULT 100,
    low_multiplier DECIMAL(6,2) NOT NULL DEFAULT 0.40,
    high_multiplier DECIMAL(6,2) NOT NULL DEFAULT 2.50
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS local_policy_rule (
    id VARCHAR(64) PRIMARY KEY,
    policy_type VARCHAR(32) NOT NULL,
    code VARCHAR(64) NOT NULL,
    name VARCHAR(160) NOT NULL,
    match_codes_json TEXT NOT NULL,
    extra_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    reimburse_ratio DECIMAL(6,4) NOT NULL DEFAULT 1.0,
    fixed_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    region_name VARCHAR(64) NOT NULL DEFAULT '上海市',
    enabled TINYINT NOT NULL DEFAULT 1,
    effective_date VARCHAR(32) NOT NULL,
    description TEXT,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_target_config (
    id VARCHAR(64) PRIMARY KEY,
    target_type VARCHAR(16) NOT NULL,
    target_code VARCHAR(32) NOT NULL,
    target_name VARCHAR(128) NOT NULL,
    period VARCHAR(16) NOT NULL,
    target_cmi DECIMAL(8,4) NOT NULL,
    target_surplus DECIMAL(14,2) NOT NULL,
    target_avg_fee DECIMAL(12,2) NOT NULL,
    target_avg_days DECIMAL(6,2) NOT NULL,
    benchmark_cmi DECIMAL(8,4) NOT NULL,
    benchmark_avg_fee DECIMAL(12,2) NOT NULL,
    benchmark_avg_days DECIMAL(6,2) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS case_record (
    id VARCHAR(64) PRIMARY KEY,
    mdtrt_id VARCHAR(64) NOT NULL,
    setl_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    ipt_otp_no VARCHAR(40) NOT NULL,
    psn_no VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    gend VARCHAR(4) NOT NULL,
    age INT NOT NULL,
    certno VARCHAR(32) NOT NULL,
    med_type VARCHAR(16) NOT NULL DEFAULT '2101',
    visit_scene VARCHAR(24) NOT NULL DEFAULT 'inpatient',
    case_stage VARCHAR(24) NOT NULL DEFAULT 'discharged',
    campus_code VARCHAR(32) NOT NULL,
    adm_dept_code VARCHAR(32) NOT NULL,
    adm_dept_name VARCHAR(100) NOT NULL,
    dscg_dept_code VARCHAR(32) NOT NULL,
    dscg_dept_name VARCHAR(100) NOT NULL,
    mgmt_dept_code VARCHAR(32) NOT NULL,
    mgmt_dept_name VARCHAR(100) NOT NULL,
    ward_name VARCHAR(64) NOT NULL,
    med_group_code VARCHAR(32) NOT NULL,
    med_group_name VARCHAR(100) NOT NULL,
    doctor_code VARCHAR(32) NOT NULL,
    doctor_name VARCHAR(64) NOT NULL,
    adm_time VARCHAR(32) NOT NULL,
    dscg_time VARCHAR(32),
    act_ipt_days INT NOT NULL DEFAULT 1,
    dscg_way VARCHAR(8) NOT NULL DEFAULT '1',
    adm_way_code VARCHAR(8) NOT NULL DEFAULT '2',
    insutype VARCHAR(16) NOT NULL DEFAULT '310',
    psn_type VARCHAR(16) NOT NULL DEFAULT '11',
    hi_type VARCHAR(8) NOT NULL DEFAULT '1',
    poolarea_no VARCHAR(16) NOT NULL DEFAULT '310000',
    poolarea_name VARCHAR(64) NOT NULL DEFAULT '上海市本级',
    pay_loc VARCHAR(8) NOT NULL DEFAULT '2',
    clr_way VARCHAR(16) NOT NULL DEFAULT '40',
    ownpay_flag VARCHAR(4) NOT NULL DEFAULT '0',
    main_diag_code VARCHAR(32) NOT NULL,
    main_diag_name VARCHAR(255) NOT NULL,
    main_oper_code VARCHAR(32),
    main_oper_name VARCHAR(255),
    clinical_diag_code VARCHAR(32),
    clinical_diag_name VARCHAR(255),
    pre_code_drg_code VARCHAR(16),
    pre_code_drg_name VARCHAR(200),
    pre_code_rw DECIMAL(10,4) DEFAULT 0,
    pre_code_surplus DECIMAL(12,2) DEFAULT 0,
    drg_code VARCHAR(16),
    drg_name VARCHAR(200),
    mdc_code VARCHAR(16),
    group_type VARCHAR(16),
    rw DECIMAL(10,4) NOT NULL DEFAULT 0,
    std_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    drg_pay_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    surplus_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    fee_ratio DECIMAL(8,4) NOT NULL DEFAULT 1,
    case_type VARCHAR(24) NOT NULL DEFAULT 'normal',
    drug_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    consumable_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    exam_lab_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    medical_service_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    nursing_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    tcm_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    other_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    take_home_drug_flag TINYINT NOT NULL DEFAULT 0,
    unreasonable_adm_flag TINYINT NOT NULL DEFAULT 0,
    low_risk_death_flag TINYINT NOT NULL DEFAULT 0,
    readm_31days_flag TINYINT NOT NULL DEFAULT 0,
    prev_case_id VARCHAR(64),
    hemodialysis_flag TINYINT NOT NULL DEFAULT 0,
    year_tag VARCHAR(8) NOT NULL DEFAULT '2026',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS case_diag (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    source_doc VARCHAR(16) NOT NULL DEFAULT 'emr',
    inout_diag_type VARCHAR(8) NOT NULL DEFAULT '2',
    diag_type VARCHAR(8) NOT NULL DEFAULT '1',
    is_main TINYINT NOT NULL DEFAULT 0,
    sort_no INT NOT NULL DEFAULT 1,
    diag_code VARCHAR(32) NOT NULL,
    diag_name VARCHAR(255) NOT NULL,
    adm_cond_type VARCHAR(8) NOT NULL DEFAULT '1',
    cc_level VARCHAR(16) NOT NULL DEFAULT 'NONE'
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS case_oper (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    source_doc VARCHAR(16) NOT NULL DEFAULT 'emr',
    is_main TINYINT NOT NULL DEFAULT 0,
    sort_no INT NOT NULL DEFAULT 1,
    oper_code VARCHAR(32) NOT NULL,
    oper_name VARCHAR(255) NOT NULL,
    oper_date VARCHAR(32),
    anst_way VARCHAR(16) NOT NULL DEFAULT '1',
    oper_dr_name VARCHAR(64),
    oper_level VARCHAR(16) DEFAULT '三级'
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS case_fee_item (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    feedetl_sn VARCHAR(64) NOT NULL,
    rx_drord_no VARCHAR(64),
    fee_ocur_time VARCHAR(32) NOT NULL,
    list_type VARCHAR(16) NOT NULL,
    med_chrgitm_type VARCHAR(16) NOT NULL,
    fee_category VARCHAR(32) NOT NULL,
    hilist_code VARCHAR(64) NOT NULL,
    hilist_name VARCHAR(200) NOT NULL,
    cnt DECIMAL(10,2) NOT NULL DEFAULT 1,
    pric DECIMAL(12,2) NOT NULL DEFAULT 0,
    det_item_fee_sumamt DECIMAL(12,2) NOT NULL DEFAULT 0,
    ownpay_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    selfpay_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    chrg_lv VARCHAR(8) NOT NULL DEFAULT '1',
    bilg_dept_code VARCHAR(32) NOT NULL,
    bilg_dept_name VARCHAR(100) NOT NULL,
    bilg_dr_code VARCHAR(32) NOT NULL,
    bilg_dr_name VARCHAR(64) NOT NULL,
    dscg_tkdrug_flag TINYINT NOT NULL DEFAULT 0,
    ownpay_flag TINYINT NOT NULL DEFAULT 0,
    self_pay_consent_flag TINYINT NOT NULL DEFAULT 0
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_indicator_template (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    description VARCHAR(255),
    indicators_json TEXT NOT NULL,
    filters_json TEXT,
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS settlement_import_batch (
    id VARCHAR(64) PRIMARY KEY,
    batch_no VARCHAR(64) NOT NULL,
    file_name VARCHAR(200) NOT NULL,
    file_format VARCHAR(16) NOT NULL,
    point_rate DECIMAL(10,4) NOT NULL DEFAULT 100,
    rate_mode VARCHAR(32) NOT NULL DEFAULT 'point_value',
    total_count INT NOT NULL DEFAULT 0,
    success_count INT NOT NULL DEFAULT 0,
    error_count INT NOT NULL DEFAULT 0,
    imported_by VARCHAR(64) NOT NULL,
    imported_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS settlement_import_record (
    id VARCHAR(64) PRIMARY KEY,
    batch_id VARCHAR(64) NOT NULL,
    row_no INT NOT NULL,
    setl_id VARCHAR(64),
    medcasno VARCHAR(40),
    psn_name VARCHAR(64),
    dept_name VARCHAR(100),
    nhsa_drg_code VARCHAR(16),
    nhsa_drg_name VARCHAR(200),
    nhsa_pay_amt DECIMAL(12,2) DEFAULT 0,
    hosp_drg_code VARCHAR(16),
    hosp_pay_amt DECIMAL(12,2) DEFAULT 0,
    diff_amt DECIMAL(12,2) DEFAULT 0,
    import_status VARCHAR(16) NOT NULL DEFAULT 'success',
    error_reason VARCHAR(255),
    reconcile_status VARCHAR(24) NOT NULL DEFAULT 'matched',
    raw_json TEXT,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS settlement_appeal (
    id VARCHAR(64) PRIMARY KEY,
    record_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64),
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    dept_name VARCHAR(100),
    doctor_name VARCHAR(64),
    reason TEXT NOT NULL,
    clinical_note TEXT,
    attachments_json TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'submitted',
    ybb_opinion TEXT,
    updated_by VARCHAR(64),
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_rule (
    id VARCHAR(64) PRIMARY KEY,
    rule_code VARCHAR(32) NOT NULL UNIQUE,
    rule_name VARCHAR(160) NOT NULL,
    domain VARCHAR(16) NOT NULL,
    scene VARCHAR(32) NOT NULL,
    category VARCHAR(32) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    impact_grouping TINYINT NOT NULL DEFAULT 0,
    expression_type VARCHAR(64) NOT NULL,
    description TEXT,
    enabled TINYINT NOT NULL DEFAULT 1,
    sort_order INT NOT NULL DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_issue (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    setl_list_id VARCHAR(64),
    domain VARCHAR(16) NOT NULL,
    rule_id VARCHAR(64) NOT NULL,
    rule_code VARCHAR(32) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL,
    severity VARCHAR(16) NOT NULL,
    field_name VARCHAR(64),
    message TEXT NOT NULL,
    suggestion TEXT,
    status VARCHAR(16) NOT NULL DEFAULT 'open',
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_annotation (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64) NOT NULL,
    setl_list_id VARCHAR(64),
    domain VARCHAR(16) NOT NULL,
    preset_type VARCHAR(64),
    content TEXT NOT NULL,
    author_code VARCHAR(32) NOT NULL,
    author_name VARCHAR(64) NOT NULL,
    target_user_code VARCHAR(32),
    target_user_name VARCHAR(64),
    reply_content TEXT,
    replied_at VARCHAR(32),
    accept_status VARCHAR(16) NOT NULL DEFAULT 'pending',
    accept_reason TEXT,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_annotation_preset (
    id VARCHAR(64) PRIMARY KEY,
    category VARCHAR(64) NOT NULL,
    title VARCHAR(128) NOT NULL,
    template_text TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    enabled TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_sample_task (
    id VARCHAR(64) PRIMARY KEY,
    task_no VARCHAR(64) NOT NULL,
    task_name VARCHAR(160) NOT NULL,
    start_date VARCHAR(32),
    end_date VARCHAR(32),
    issue_filter VARCHAR(64),
    sample_ratio INT NOT NULL DEFAULT 10,
    total_cases INT NOT NULL DEFAULT 0,
    checked_cases INT NOT NULL DEFAULT 0,
    reviewers_json TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'in_progress',
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_sample_item (
    id VARCHAR(64) PRIMARY KEY,
    task_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    reviewer_code VARCHAR(32) NOT NULL,
    reviewer_name VARCHAR(64) NOT NULL,
    check_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    score INT DEFAULT 100,
    comment TEXT,
    checked_at VARCHAR(32)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS qc_manual_workload (
    id VARCHAR(64) PRIMARY KEY,
    stat_month VARCHAR(16) NOT NULL,
    coder_code VARCHAR(32) NOT NULL,
    coder_name VARCHAR(64) NOT NULL,
    dept_name VARCHAR(100),
    manual_cases INT NOT NULL DEFAULT 0,
    review_hours DECIMAL(8,2) NOT NULL DEFAULT 0,
    remark VARCHAR(255),
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS sys_kv_config (
    config_key VARCHAR(64) PRIMARY KEY,
    config_value_json TEXT NOT NULL,
    description VARCHAR(255),
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setl_list (
    id VARCHAR(64) PRIMARY KEY,
    setl_id VARCHAR(64) NOT NULL UNIQUE,
    case_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    campus_code VARCHAR(32) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    doctor_code VARCHAR(32) NOT NULL,
    doctor_name VARCHAR(64) NOT NULL,
    drg_code VARCHAR(16),
    drg_name VARCHAR(200),
    rw DECIMAL(10,4) NOT NULL DEFAULT 0,
    total_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    est_surplus DECIMAL(12,2) NOT NULL DEFAULT 0,
    case_type VARCHAR(24) NOT NULL DEFAULT 'normal',
    clr_way VARCHAR(16) NOT NULL DEFAULT '40',
    is_hemodialysis TINYINT NOT NULL DEFAULT 0,
    is_read TINYINT NOT NULL DEFAULT 0,
    is_doubtful TINYINT NOT NULL DEFAULT 0,
    emr_inconsistent TINYINT NOT NULL DEFAULT 0,
    missing_surgery_flag TINYINT NOT NULL DEFAULT 0,
    missing_surgery_hint VARCHAR(255),
    audit_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    current_node_seq INT NOT NULL DEFAULT 1,
    current_node_name VARCHAR(64) NOT NULL DEFAULT '编码初审',
    assignee_code VARCHAR(32),
    assignee_name VARCHAR(64),
    due_time VARCHAR(32),
    solidified_version INT NOT NULL DEFAULT 0,
    archive_status VARCHAR(24) NOT NULL DEFAULT 'unarchived',
    archived_at VARCHAR(32),
    upload_status VARCHAR(24) NOT NULL DEFAULT 'not_uploaded',
    nhsa_serial_no VARCHAR(64),
    uploaded_at VARCHAR(32),
    upload_fail_reason VARCHAR(255),
    regen_reason VARCHAR(64),
    before_drg_code VARCHAR(16),
    before_rw DECIMAL(10,4) DEFAULT 0,
    before_surplus DECIMAL(12,2) DEFAULT 0,
    adjust_type VARCHAR(64),
    adjust_summary TEXT,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setl_list_snapshot (
    id VARCHAR(64) PRIMARY KEY,
    setl_list_id VARCHAR(64) NOT NULL,
    version_no INT NOT NULL,
    node_name VARCHAR(64) NOT NULL,
    operator_name VARCHAR(64) NOT NULL,
    action_type VARCHAR(24) NOT NULL,
    remark TEXT,
    snapshot_json TEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setl_workflow_node (
    id VARCHAR(64) PRIMARY KEY,
    seq_no INT NOT NULL,
    node_name VARCHAR(64) NOT NULL,
    role_code VARCHAR(32) NOT NULL,
    assignee_code VARCHAR(32) NOT NULL,
    assignee_name VARCHAR(64) NOT NULL,
    audit_type VARCHAR(24) NOT NULL DEFAULT 'manual',
    sla_hours INT NOT NULL DEFAULT 24,
    timeout_action VARCHAR(24) NOT NULL DEFAULT 'mark_overdue',
    enabled TINYINT NOT NULL DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setl_auto_approve_rule (
    id VARCHAR(64) PRIMARY KEY,
    rule_name VARCHAR(128) NOT NULL,
    max_major_issues INT NOT NULL DEFAULT 0,
    max_general_issues INT NOT NULL DEFAULT 1,
    require_emr_consistent TINYINT NOT NULL DEFAULT 1,
    max_fee_ratio DECIMAL(6,2) NOT NULL DEFAULT 2.0,
    min_fee_ratio DECIMAL(6,2) NOT NULL DEFAULT 0.4,
    enabled TINYINT NOT NULL DEFAULT 1,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS nhsa_upload_config (
    id VARCHAR(64) PRIMARY KEY,
    campus_code VARCHAR(32) NOT NULL UNIQUE,
    campus_name VARCHAR(100) NOT NULL,
    fixmedins_code VARCHAR(64) NOT NULL,
    fixmedins_name VARCHAR(128) NOT NULL,
    med_region_code VARCHAR(32) NOT NULL,
    med_region_name VARCHAR(64) NOT NULL,
    gateway_url VARCHAR(255) NOT NULL,
    encrypt_mode VARCHAR(32) NOT NULL DEFAULT 'SM2_SM4',
    app_key VARCHAR(128) NOT NULL,
    sign_token VARCHAR(128),
    sign_expire_at VARCHAR(32),
    sla_days INT NOT NULL DEFAULT 10,
    enabled TINYINT NOT NULL DEFAULT 1,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS nhsa_upload_log (
    id VARCHAR(64) PRIMARY KEY,
    setl_list_id VARCHAR(64),
    setl_id VARCHAR(64),
    campus_code VARCHAR(32) NOT NULL,
    api_type VARCHAR(24) NOT NULL,
    upload_mode VARCHAR(24) NOT NULL DEFAULT 'manual',
    status VARCHAR(16) NOT NULL,
    nhsa_serial_no VARCHAR(64),
    req_payload_json TEXT,
    resp_payload_json TEXT,
    error_msg VARCHAR(255),
    operator_name VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS nhsa_upload_ticket (
    id VARCHAR(64) PRIMARY KEY,
    ticket_no VARCHAR(64) NOT NULL,
    setl_list_id VARCHAR(64) NOT NULL,
    setl_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    issue_type VARCHAR(32) NOT NULL,
    issue_desc TEXT NOT NULL,
    engineer_code VARCHAR(32) NOT NULL,
    engineer_name VARCHAR(64) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'open',
    resolution_note TEXT,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS audit_rule (
    id VARCHAR(64) PRIMARY KEY,
    rule_code VARCHAR(32) NOT NULL UNIQUE,
    rule_name VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL,
    alert_level VARCHAR(16) NOT NULL DEFAULT 'yellow',
    sev_deg VARCHAR(8) NOT NULL DEFAULT '2',
    force_block TINYINT NOT NULL DEFAULT 0,
    scene_outpatient TINYINT NOT NULL DEFAULT 1,
    scene_inpatient TINYINT NOT NULL DEFAULT 1,
    scene_nurse TINYINT NOT NULL DEFAULT 0,
    scene_discharge TINYINT NOT NULL DEFAULT 1,
    trigger_stage VARCHAR(24) NOT NULL DEFAULT 'single_item',
    joint_items_json TEXT,
    target_item_keywords_json TEXT,
    dept_whitelist_json TEXT,
    doctor_whitelist_json TEXT,
    source_type VARCHAR(24) NOT NULL DEFAULT 'system',
    description TEXT,
    appeal_guide TEXT,
    enabled TINYINT NOT NULL DEFAULT 1,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS audit_rule_log (
    id VARCHAR(64) PRIMARY KEY,
    rule_id VARCHAR(64) NOT NULL,
    rule_code VARCHAR(32) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    action VARCHAR(32) NOT NULL,
    before_json TEXT,
    after_json TEXT,
    operator_name VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS audit_violation (
    id VARCHAR(64) PRIMARY KEY,
    case_id VARCHAR(64),
    medcasno VARCHAR(40),
    psn_name VARCHAR(64) NOT NULL,
    visit_type VARCHAR(16) NOT NULL DEFAULT 'inpatient',
    scene VARCHAR(32) NOT NULL,
    poolarea_name VARCHAR(64) NOT NULL DEFAULT '上海市本级',
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    doctor_code VARCHAR(32) NOT NULL,
    doctor_name VARCHAR(64) NOT NULL,
    drg_code VARCHAR(16),
    drg_name VARCHAR(200),
    rule_id VARCHAR(64) NOT NULL,
    rule_code VARCHAR(32) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    rule_category VARCHAR(32) NOT NULL,
    alert_level VARCHAR(16) NOT NULL,
    sev_deg VARCHAR(8) NOT NULL,
    item_code VARCHAR(64),
    item_name VARCHAR(200),
    joint_items_json TEXT,
    violation_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    deduction_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_blocked TINYINT NOT NULL DEFAULT 0,
    override_reason TEXT,
    self_pay_choice VARCHAR(16) NOT NULL DEFAULT 'yb',
    self_pay_consent_no VARCHAR(64),
    compliance_action VARCHAR(32) NOT NULL DEFAULT 'overridden',
    review_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    fee_ocur_time VARCHAR(32) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS violation_bill (
    id VARCHAR(64) PRIMARY KEY,
    bill_no VARCHAR(64) NOT NULL,
    bill_source VARCHAR(32) NOT NULL,
    batch_no VARCHAR(64),
    case_id VARCHAR(64),
    medcasno VARCHAR(40),
    psn_name VARCHAR(64),
    dept_code VARCHAR(32),
    dept_name VARCHAR(100),
    doctor_code VARCHAR(32),
    doctor_name VARCHAR(64),
    rule_code VARCHAR(32),
    rule_name VARCHAR(160),
    item_name VARCHAR(200),
    violation_time VARCHAR(32),
    suspected_cnt INT NOT NULL DEFAULT 1,
    suspected_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    deduction_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    import_status VARCHAR(16) NOT NULL DEFAULT 'success',
    error_reason VARCHAR(255),
    dispatch_status VARCHAR(24) NOT NULL DEFAULT 'undispatched',
    handler_name VARCHAR(64),
    operator_name VARCHAR(64),
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS violation_appeal (
    id VARCHAR(64) PRIMARY KEY,
    bill_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64),
    medcasno VARCHAR(40),
    psn_name VARCHAR(64),
    doctor_code VARCHAR(32),
    doctor_name VARCHAR(64),
    appeal_focus TEXT,
    appeal_advice TEXT,
    appeal_content TEXT NOT NULL,
    attachments_json TEXT,
    status VARCHAR(24) NOT NULL DEFAULT 'submitted',
    ybb_comment TEXT,
    reviewed_by VARCHAR(64),
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS self_check_policy (
    id VARCHAR(64) PRIMARY KEY,
    policy_no VARCHAR(64) NOT NULL,
    title VARCHAR(200) NOT NULL,
    policy_type VARCHAR(24) NOT NULL,
    province VARCHAR(32) NOT NULL,
    focus_domain VARCHAR(32) NOT NULL,
    issue_date VARCHAR(32) NOT NULL,
    content TEXT NOT NULL,
    converted_rule_id VARCHAR(64),
    adopted_self_check TINYINT NOT NULL DEFAULT 0,
    adopted_daily_audit TINYINT NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS self_check_plan (
    id VARCHAR(64) PRIMARY KEY,
    plan_name VARCHAR(160) NOT NULL,
    policy_ids_json TEXT,
    rule_ids_json TEXT,
    start_date VARCHAR(32),
    end_date VARCHAR(32),
    dept_scope_json TEXT,
    auto_schedule TINYINT NOT NULL DEFAULT 0,
    status VARCHAR(24) NOT NULL DEFAULT 'draft',
    last_run_at VARCHAR(32),
    found_count INT NOT NULL DEFAULT 0,
    found_amt DECIMAL(14,2) NOT NULL DEFAULT 0,
    created_by VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS self_check_result (
    id VARCHAR(64) PRIMARY KEY,
    plan_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    medcasno VARCHAR(40) NOT NULL,
    psn_name VARCHAR(64) NOT NULL,
    dept_code VARCHAR(32) NOT NULL,
    dept_name VARCHAR(100) NOT NULL,
    doctor_code VARCHAR(32) NOT NULL,
    doctor_name VARCHAR(64) NOT NULL,
    rule_code VARCHAR(32) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    focus_domain VARCHAR(32) NOT NULL,
    item_name VARCHAR(200),
    violation_amt DECIMAL(12,2) NOT NULL DEFAULT 0,
    dispatch_status VARCHAR(24) NOT NULL DEFAULT 'pending',
    doctor_feedback TEXT,
    feedback_at VARCHAR(32),
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================
-- 第二部分：AI 智能监管与运营协同核心表 (24 张)
-- ============================

CREATE TABLE IF NOT EXISTS ai_emr_cases (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_emr_fee_items (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_audit_batches (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_pregroup_sessions (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_pregroup_versions (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_portrait_drg_groups (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_portrait_trends (
    id VARCHAR(64) PRIMARY KEY,
    period_label VARCHAR(32) NOT NULL,
    ins_type VARCHAR(32) NOT NULL,
    pay_rate DOUBLE NOT NULL,
    profit_loss DOUBLE NOT NULL,
    case_count INT NOT NULL,
    total_fee DOUBLE NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_catalog_innovation_drugs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_catalog_consumables (
    id VARCHAR(64) PRIMARY KEY,
    seq_no INT NOT NULL,
    yb_code VARCHAR(64) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    approval_no VARCHAR(120) NOT NULL,
    enterprise_name VARCHAR(180) NOT NULL,
    icd_prefix VARCHAR(32) DEFAULT ''
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_catalog_negotiated_drugs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_imaging_exams (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_imaging_access_logs (
    id VARCHAR(64) PRIMARY KEY,
    exam_id VARCHAR(64) NOT NULL,
    case_id VARCHAR(64) NOT NULL,
    operator VARCHAR(64) NOT NULL,
    action VARCHAR(255) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_agents (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_agent_run_logs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_chat_sessions (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id VARCHAR(64) PRIMARY KEY,
    session_id VARCHAR(64) NOT NULL,
    seq_no INT NOT NULL,
    role VARCHAR(32) NOT NULL,
    content LONGTEXT NOT NULL,
    agent_code VARCHAR(64) DEFAULT '',
    agent_name VARCHAR(100) DEFAULT '',
    meta_json LONGTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_agent_tasks (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_adrg_groups (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_adrg_codings (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL,
    coding_type VARCHAR(32) NOT NULL,
    code VARCHAR(32) NOT NULL,
    name VARCHAR(160) NOT NULL,
    is_required TINYINT DEFAULT 0,
    remark VARCHAR(255) DEFAULT ''
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_adrg_rules (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL,
    rule_code VARCHAR(64) NOT NULL,
    rule_name VARCHAR(160) NOT NULL,
    track_type VARCHAR(64) NOT NULL,
    severity VARCHAR(32) NOT NULL,
    condition_desc TEXT NOT NULL,
    action_tip TEXT NOT NULL,
    enabled TINYINT DEFAULT 1
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_kb_documents (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_kb_chunks (
    id VARCHAR(64) PRIMARY KEY,
    doc_id VARCHAR(64) NOT NULL,
    chunk_index INT NOT NULL,
    content TEXT NOT NULL,
    tokens_json LONGTEXT NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_kb_milvus_config (
    id INT PRIMARY KEY,
    host VARCHAR(128) NOT NULL,
    port INT NOT NULL,
    collection_name VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    collection_exists TINYINT DEFAULT 1,
    last_message VARCHAR(255) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ai_generated_reports (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================
-- 第三部分：DRG 全成本核算 / 耗材控费 / 重点病种 / 采集配置扩展表 (5 张)
-- ============================

CREATE TABLE IF NOT EXISTS drg_cost_accounting (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_consumable_usage (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_key_disease_budget (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS drg_inapplicable_case (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setl_collect_rule (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================
-- 第四部分：综合绩效(国考/单病种) / 全院经济运营 / 急诊大屏 / 专科交班表 (5 张)
-- ============================

CREATE TABLE IF NOT EXISTS perf_national_indicator (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS perf_single_disease (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS econ_ops_monthly (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS er_realtime_snapshot (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS ent_handover_patient (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================
-- 第五部分：全库业务查询索引
-- ============================
CREATE INDEX idx_case_dept ON case_record (dscg_dept_code);
CREATE INDEX idx_case_drg ON case_record (drg_code);
CREATE INDEX idx_case_stage ON case_record (case_stage);
CREATE INDEX idx_case_year ON case_record (year_tag);
CREATE INDEX idx_case_diag_case ON case_diag (case_id, source_doc);
CREATE INDEX idx_case_oper_case ON case_oper (case_id, source_doc);
CREATE INDEX idx_case_fee_case ON case_fee_item (case_id);
CREATE INDEX idx_qc_issue_case ON qc_issue (case_id, domain);
CREATE INDEX idx_setl_list_status ON setl_list (audit_status, upload_status);
CREATE INDEX idx_audit_viol_dept ON audit_violation (dept_code, visit_type);
CREATE INDEX idx_viol_bill_src ON violation_bill (bill_source, dispatch_status);
CREATE INDEX idx_sc_res_plan ON self_check_result (plan_id);
CREATE INDEX idx_ai_fee_case_seq ON ai_emr_fee_items (case_id, seq_no);
CREATE INDEX idx_ai_audit_case ON ai_audit_batches (case_id, batch_no);
CREATE INDEX idx_ai_pg_ver_sess ON ai_pregroup_versions (session_id, version_no);
CREATE INDEX idx_ai_chat_msg_sess ON ai_chat_messages (session_id, seq_no);
CREATE INDEX idx_ai_kb_chunk_doc ON ai_kb_chunks (doc_id, chunk_index);
CREATE INDEX idx_ai_run_log_agent ON ai_agent_run_logs (agent_code, created_at);
CREATE INDEX idx_ai_innov_icd ON ai_catalog_innovation_drugs (icd_prefix);
CREATE INDEX idx_ai_cons_icd ON ai_catalog_consumables (icd_prefix);
CREATE INDEX idx_ai_neg_icd ON ai_catalog_negotiated_drugs (icd_prefix);
CREATE INDEX idx_cost_ym_dept ON drg_cost_accounting (year_tag, month_tag, dept_code);
CREATE INDEX idx_cost_drg ON drg_cost_accounting (drg_code, campus_code);
CREATE INDEX idx_cons_cat_dept ON drg_consumable_usage (cat_code, dept_code);
CREATE INDEX idx_cons_new ON drg_consumable_usage (is_new_this_year, campus_code);
CREATE INDEX idx_key_dis_drg ON drg_key_disease_budget (drg_code, campus_code);
CREATE INDEX idx_inapp_dept ON drg_inapplicable_case (dept_code, exclude_category);
CREATE INDEX idx_perf_ind_dim ON perf_national_indicator (year_tag, dimension);
CREATE INDEX idx_perf_sd_dis ON perf_single_disease (disease_code, campus_code);
CREATE INDEX idx_econ_ym_dept ON econ_ops_monthly (year_tag, month_tag, dept_code);
CREATE INDEX idx_econ_camp ON econ_ops_monthly (campus_code, month_tag);
CREATE INDEX idx_ent_team ON ent_handover_patient (team_name, bed_no);

SET FOREIGN_KEY_CHECKS = 1;
