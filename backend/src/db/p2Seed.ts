import { DbAdapter, nowStr } from './adapter';
import { ensureP2Schema } from './p2Schema';
import { SEED_DEPTS, SEED_MED_GROUPS } from './seedCatalogs';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function createRng(seed = 20261213) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export async function seedP2Database(db: DbAdapter, force = false): Promise<void> {
  await ensureP2Schema(db);
  const existing = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM perf_national_indicator');
  if (!force && existing && Number(existing.cnt) > 0) {
    return;
  }

  const rng = createRng(20261213);
  const now = nowStr();

  await db.transaction(async () => {
    if (force) {
      for (const t of ['perf_national_indicator', 'perf_single_disease', 'econ_ops_monthly', 'er_realtime_snapshot', 'ent_handover_patient']) {
        await db.execute(`DELETE FROM ${t}`);
      }
    }

    // 1. Seed 24 National Tertiary Public Hospital Performance Indicators (国考四大维度)
    const indicators = [
      // 医疗质量
      { dim: '医疗质量', type: 'exam', code: 'GK-01', name: '出院患者手术占比', unit: '%', dir: 'higher', full: 100, score: 98, h: 58.42, yp: 61.2, jd: 53.8, prev: 55.1, bench: 52.0 },
      { dim: '医疗质量', type: 'exam', code: 'GK-02', name: '出院患者微创手术占比', unit: '%', dir: 'higher', full: 100, score: 94, h: 31.65, yp: 33.4, jd: 28.9, prev: 28.4, bench: 26.5 },
      { dim: '医疗质量', type: 'exam', code: 'GK-03', name: '出院患者四级手术比例', unit: '%', dir: 'higher', full: 100, score: 92, h: 29.8, yp: 32.1, jd: 25.4, prev: 27.2, bench: 24.0 },
      { dim: '医疗质量', type: 'exam', code: 'GK-04', name: '病例组合指数 (CMI)', unit: '指数', dir: 'higher', full: 100, score: 96, h: 2.26, yp: 2.27, jd: 2.24, prev: 2.11, bench: 1.55 },
      { dim: '医疗质量', type: 'exam', code: 'GK-05', name: '手术患者并发症发生率', unit: '%', dir: 'lower', full: 100, score: 95, h: 0.09, yp: 0.08, jd: 0.11, prev: 0.12, bench: 0.20 },
      { dim: '医疗质量', type: 'exam', code: 'GK-06', name: 'I类切口手术部位感染率', unit: '%', dir: 'lower', full: 100, score: 100, h: 0.04, yp: 0.03, jd: 0.05, prev: 0.06, bench: 0.15 },
      { dim: '医疗质量', type: 'exam', code: 'GK-07', name: '低风险组病例死亡率', unit: '%', dir: 'lower', full: 100, score: 100, h: 0.00, yp: 0.00, jd: 0.00, prev: 0.01, bench: 0.03 },
      { dim: '医疗质量', type: 'exam', code: 'GK-08', name: '抗菌药物使用强度 (DDDs)', unit: 'DDD', dir: 'lower', full: 100, score: 91, h: 35.8, yp: 34.9, jd: 37.2, prev: 38.4, bench: 40.0 },
      { dim: '医疗质量', type: 'exam', code: 'GK-09', name: '电子病历应用功能水平分级', unit: '级', dir: 'higher', full: 100, score: 95, h: 5.0, yp: 5.0, jd: 5.0, prev: 5.0, bench: 4.0 },
      { dim: '医疗质量', type: 'monitor', code: 'GK-10', name: '门诊患者平均预约诊疗率', unit: '%', dir: 'higher', full: 100, score: 93, h: 86.4, yp: 88.2, jd: 83.6, prev: 81.9, bench: 75.0 },
      // 运营效率
      { dim: '运营效率', type: 'exam', code: 'GK-11', name: '医疗服务收入占医疗收入比例', unit: '%', dir: 'higher', full: 100, score: 89, h: 31.45, yp: 32.8, jd: 29.5, prev: 29.6, bench: 30.0 },
      { dim: '运营效率', type: 'exam', code: 'GK-12', name: '人员经费占比', unit: '%', dir: 'higher', full: 100, score: 88, h: 38.2, yp: 38.9, jd: 37.1, prev: 37.0, bench: 38.0 },
      { dim: '运营效率', type: 'exam', code: 'GK-13', name: '医疗盈余率', unit: '%', dir: 'higher', full: 100, score: 92, h: 3.18, yp: 3.45, jd: 2.74, prev: 2.62, bench: 2.0 },
      { dim: '运营效率', type: 'exam', code: 'GK-14', name: '百元医疗收入消耗卫生材料', unit: '元', dir: 'lower', full: 100, score: 84, h: 24.6, yp: 23.9, jd: 25.8, prev: 26.2, bench: 25.0 },
      { dim: '运营效率', type: 'exam', code: 'GK-15', name: '门诊次均费用增幅', unit: '%', dir: 'lower', full: 100, score: 90, h: -1.42, yp: -1.6, jd: -1.1, prev: 1.8, bench: 0.0 },
      { dim: '运营效率', type: 'exam', code: 'GK-16', name: '住院次均费用增幅', unit: '%', dir: 'lower', full: 100, score: 93, h: -2.85, yp: -3.1, jd: -2.4, prev: 0.9, bench: 0.0 },
      { dim: '运营效率', type: 'monitor', code: 'GK-17', name: 'DRG 时间消耗指数', unit: '指数', dir: 'lower', full: 100, score: 91, h: 0.96, yp: 0.94, jd: 0.99, prev: 1.03, bench: 1.0 },
      { dim: '运营效率', type: 'monitor', code: 'GK-18', name: 'DRG 费用消耗指数', unit: '指数', dir: 'lower', full: 100, score: 90, h: 0.98, yp: 0.96, jd: 1.01, prev: 1.04, bench: 1.0 },
      // 持续发展
      { dim: '持续发展', type: 'exam', code: 'GK-19', name: '卫生技术人员职称结构（高级占比）', unit: '%', dir: 'higher', full: 100, score: 94, h: 24.8, yp: 26.4, jd: 21.9, prev: 23.6, bench: 20.0 },
      { dim: '持续发展', type: 'exam', code: 'GK-20', name: '麻醉/儿科/重症/病理紧缺医师占比', unit: '%', dir: 'higher', full: 100, score: 89, h: 13.6, yp: 14.1, jd: 12.8, prev: 12.9, bench: 12.0 },
      { dim: '持续发展', type: 'exam', code: 'GK-21', name: '每百名卫生技术人员科研经费', unit: '万元', dir: 'higher', full: 100, score: 96, h: 685.4, yp: 742.0, jd: 580.0, prev: 612.0, bench: 420.0 },
      { dim: '持续发展', type: 'monitor', code: 'GK-22', name: '住院医师规范化培训首次通过率', unit: '%', dir: 'higher', full: 100, score: 98, h: 96.8, yp: 97.2, jd: 96.0, prev: 95.4, bench: 90.0 },
      // 满意度评价
      { dim: '满意度评价', type: 'exam', code: 'GK-23', name: '门诊及住院患者综合满意度', unit: '分', dir: 'higher', full: 100, score: 96, h: 94.8, yp: 95.2, jd: 94.1, prev: 93.4, bench: 90.0 },
      { dim: '满意度评价', type: 'exam', code: 'GK-24', name: '医务人员综合满意度', unit: '分', dir: 'higher', full: 100, score: 91, h: 89.6, yp: 90.4, jd: 88.3, prev: 87.8, bench: 85.0 },
    ];

    for (let i = 0; i < indicators.length; i++) {
      const x = indicators[i];
      await db.execute(
        `INSERT INTO perf_national_indicator (
          id,year_tag,dimension,indicator_type,code,name,unit,direction,full_score,actual_score,
          hospital_val,yangpu_val,jiading_val,prev_year_val,national_bench,audit_status,submitted_by,remark,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          `GKI${String(i + 1).padStart(3, '0')}`, '2026', x.dim, x.type, x.code, x.name, x.unit, x.dir,
          x.full, x.score, x.h, x.yp, x.jd, x.prev, x.bench, i === 13 ? 'pending' : 'approved',
          '医务部绩效办', '国家三级公立医院绩效监测口径', now,
        ]
      );
    }

    // 2. Seed 10 National Single Diseases across Yangpu & Jiading (20 rows)
    const singleDiseases = [
      { code: 'SD01', name: '急性心肌梗死 (STEMI)', dept: 'D09', fee: 36800, benchFee: 38500, los: 7.4, benchLos: 8.2, mort: 1.2, comp: 1 },
      { code: 'SD02', name: '心力衰竭 (HF)', dept: 'D09', fee: 16400, benchFee: 15800, los: 9.1, benchLos: 8.5, mort: 1.8, comp: 0 },
      { code: 'SD03', name: '肺炎（成人）', dept: 'D10', fee: 11200, benchFee: 11800, los: 8.2, benchLos: 8.6, mort: 0.6, comp: 1 },
      { code: 'SD04', name: '肺炎（儿童/青少年）', dept: 'D05', fee: 6850, benchFee: 7200, los: 5.8, benchLos: 6.2, mort: 0.0, comp: 1 },
      { code: 'SD05', name: '脑梗死 (AIS)', dept: 'D10', fee: 22600, benchFee: 21500, los: 10.6, benchLos: 9.8, mort: 0.9, comp: 0 },
      { code: 'SD06', name: '髋关节置换术', dept: 'D07', fee: 42500, benchFee: 44000, los: 8.5, benchLos: 9.2, mort: 0.0, comp: 1 },
      { code: 'SD07', name: '膝关节置换术', dept: 'D07', fee: 39800, benchFee: 38600, los: 9.4, benchLos: 8.8, mort: 0.0, comp: 0 },
      { code: 'SD08', name: '冠状动脉旁路移植术 (CABG)', dept: 'D09', fee: 84200, benchFee: 88000, los: 13.8, benchLos: 15.0, mort: 0.8, comp: 1 },
      { code: 'SD09', name: '原发性肝癌根治切除术(特色)', dept: 'D01', fee: 54600, benchFee: 58200, los: 10.2, benchLos: 11.5, mort: 0.3, comp: 1 },
      { code: 'SD10', name: '慢性阻塞性肺疾病 (COPD)', dept: 'D05', fee: 12900, benchFee: 13500, los: 8.7, benchLos: 9.0, mort: 0.5, comp: 1 },
    ];
    const deptMap = new Map(SEED_DEPTS.map((d) => [d.code, d]));
    const mgByDept = new Map<string, typeof SEED_MED_GROUPS>();
    for (const mg of SEED_MED_GROUPS) {
      const arr = mgByDept.get(mg.dept_code) || [];
      arr.push(mg);
      mgByDept.set(mg.dept_code, arr);
    }

    let sdSeq = 1;
    for (const sd of singleDiseases) {
      const dept = deptMap.get(sd.dept) || SEED_DEPTS[0];
      const mg = (mgByDept.get(sd.dept) || [SEED_MED_GROUPS[0]])[0];
      for (const camp of [
        { code: 'YANGPU', name: '杨浦院区', mult: 1.0 },
        { code: 'JIADING', name: '嘉定院区', mult: 0.68 },
      ]) {
        const cnt = Math.max(12, Math.round((45 + rng() * 95) * camp.mult));
        const avgFee = round2(sd.fee * (0.95 + rng() * 0.1));
        const avgLos = round2(sd.los * (0.94 + rng() * 0.12));
        const compliant = avgFee <= sd.benchFee * 1.03 && avgLos <= sd.benchLos * 1.04 ? 1 : 0;
        await db.execute(
          `INSERT INTO perf_single_disease (
            id,year_tag,campus_code,campus_name,dept_code,dept_name,med_group_name,
            disease_code,disease_name,case_count,avg_fee,bench_fee,avg_los,bench_los,
            mortality_rate,quality_score,is_compliant,updated_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            `PSD${String(sdSeq++).padStart(3, '0')}`, '2026', camp.code, camp.name, dept.code, dept.name,
            mg.name, sd.code, sd.name, cnt, avgFee, sd.benchFee, avgLos, sd.benchLos,
            sd.mort, compliant ? round2(92 + rng() * 6) : round2(78 + rng() * 8), compliant, now,
          ]
        );
      }
    }

    // 3. Seed Economic Operations Monthly (12 months x 10 departments = 120 rows across Yangpu & Jiading)
    let econSeq = 1;
    for (let m = 1; m <= 12; m++) {
      const monthTag = `2026-${String(m).padStart(2, '0')}`;
      const seasonFactor = m === 2 ? 0.84 : m >= 10 ? 1.08 : 0.96 + (m % 4) * 0.03;
      for (const dept of SEED_DEPTS) {
        const campCode = dept.campus_code;
        const campName = campCode === 'JIADING' ? '嘉定院区' : '杨浦院区';
        const isSurg = dept.dept_category === 'surgical';
        const opVisits = Math.round((3600 + rng() * 2400) * seasonFactor);
        const opBudgetVisits = Math.round(opVisits * (0.94 + rng() * 0.12));
        const erVisits = Math.round((dept.code === 'D10' || dept.code === 'D09' || dept.code === 'D07' ? 1450 : 520) * seasonFactor * (0.9 + rng() * 0.2));
        const erBudgetVisits = Math.round(erVisits * (0.95 + rng() * 0.1));
        const ipDisch = Math.round((dept.bed_count * 3.1 + rng() * 45) * seasonFactor);
        const ipBudgetDisch = Math.round(ipDisch * (0.95 + rng() * 0.1));

        const opRev = round2((opVisits * (420 + rng() * 160)) / 10000);
        const opBud = round2(opRev * (0.93 + rng() * 0.14));
        const erRev = round2((erVisits * (680 + rng() * 240)) / 10000);
        const erBud = round2(erRev * (0.94 + rng() * 0.13));
        const ipRev = round2((ipDisch * (isSurg ? 34000 : 18500) * (0.9 + rng() * 0.2)) / 10000);
        const ipBud = round2(ipRev * (0.94 + rng() * 0.12));

        const drgRev = round2(ipRev * 0.78);
        const drgBud = round2(ipBud * 0.76);
        const nonDrgRev = round2(opRev + erRev + ipRev * 0.22);
        const nonDrgBud = round2(opBud + erBud + ipBud * 0.24);

        const totalRev = opRev + erRev + ipRev;
        const drugRev = round2(totalRev * (0.21 + rng() * 0.04));
        const negDrugRev = round2(drugRev * 0.22);
        const consRev = round2(totalRev * (isSurg ? 0.31 : 0.16));
        const examRev = round2(totalRev * 0.21);
        const laborRev = round2(Math.max(10, totalRev - drugRev - consRev - examRev));

        const surgTotal = isSurg ? Math.round(ipDisch * 0.76) : Math.round(ipDisch * 0.18);
        const surgL4 = isSurg ? Math.round(surgTotal * 0.42) : Math.round(surgTotal * 0.15);
        const surgMin = isSurg ? Math.round(surgTotal * 0.48) : Math.round(surgTotal * 0.28);
        const surgDay = Math.round(surgTotal * 0.18);

        await db.execute(
          `INSERT INTO econ_ops_monthly (
            id,year_tag,month_tag,campus_code,campus_name,dept_code,dept_name,
            outpatient_visits,outpatient_budget_visits,er_visits,er_budget_visits,
            inpatient_discharges,inpatient_budget_discharges,
            outpatient_rev_wan,outpatient_budget_wan,er_rev_wan,er_budget_wan,
            inpatient_rev_wan,inpatient_budget_wan,drg_rev_wan,drg_budget_wan,
            non_drg_rev_wan,non_drg_budget_wan,drug_rev_wan,neg_drug_rev_wan,
            consumable_rev_wan,exam_rev_wan,labor_rev_wan,bed_open,bed_occupancy_rate,
            surgery_total,surgery_l4,surgery_minimally,surgery_day,avg_preop_days,updated_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            `EC${String(econSeq++).padStart(4, '0')}`, '2026', monthTag, campCode, campName, dept.code, dept.name,
            opVisits, opBudgetVisits, erVisits, erBudgetVisits, ipDisch, ipBudgetDisch,
            opRev, opBud, erRev, erBud, ipRev, ipBud, drgRev, drgBud, nonDrgRev, nonDrgBud,
            drugRev, negDrugRev, consRev, examRev, laborRev, dept.bed_count, round2(82 + rng() * 16),
            surgTotal, surgL4, surgMin, surgDay, round2(1.2 + rng() * 1.4), now,
          ]
        );
      }
    }

    // 4. Seed ER Realtime Snapshots (Yangpu & Jiading)
    const erSnaps = [
      { id: 'ER_YP', code: 'YANGPU', name: '杨浦院区', beds: 180, occ: 118, rTot: 48, rOcc: 31, oTot: 72, oOcc: 46, t1: 16, t2: 54, t3: 186, t4: 242, t5: 108, a120: 41, tr: 26, ch: 22, st: 18, adm: 96, lv: 238, trf: 19, op: 162 },
      { id: 'ER_JD', code: 'JIADING', name: '嘉定院区', beds: 120, occ: 74, rTot: 32, rOcc: 18, oTot: 48, oOcc: 29, t1: 9, t2: 34, t3: 122, t4: 168, t5: 76, a120: 25, tr: 18, ch: 14, st: 12, adm: 62, lv: 158, trf: 11, op: 108 },
    ];
    for (const s of erSnaps) {
      await db.execute(
        `INSERT INTO er_realtime_snapshot (
          id,campus_code,campus_name,total_beds,occupied_beds,rescue_total,rescue_occupied,
          obs_total,obs_occupied,triage_1_cnt,triage_2_cnt,triage_3_cnt,triage_4_cnt,triage_5_cnt,
          ambulance_120_cnt,green_trauma_cnt,green_chest_cnt,green_stroke_cnt,
          outcome_admit,outcome_leave,outcome_transfer,outcome_outpatient,outcome_death,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)`,
        [
          s.id, s.code, s.name, s.beds, s.occ, s.rTot, s.rOcc, s.oTot, s.oOcc,
          s.t1, s.t2, s.t3, s.t4, s.t5, s.a120, s.tr, s.ch, s.st, s.adm, s.lv, s.trf, s.op, now,
        ]
      );
    }

    // 5. Seed ENT Handover Board (五官科交班: ENT-耳组 / ENT-鼻组 / ENT-咽喉+头颈组, 30 beds)
    const entRows = [
      // ENT-耳组 (12 beds)
      { team: 'ENT-耳组', bed: '005', alert: '2132', date: '12.06', name: '陆*国', ga: '男/58', diag: '右侧慢性化脓性中耳炎伴胆脂瘤', surg: '明日手术', out: '', doc: '周海峰', risk: 'warning', note: '术前颞骨高分辨CT已回报，备耳显微镜' },
      { team: 'ENT-耳组', bed: '008', alert: '危重', date: '12.07', name: '沈*梅', ga: '女/64', diag: '双侧极重度感音神经性耳聋', surg: '术后D2', out: '', doc: '周海峰', risk: 'danger', note: '人工耳蜗植入术后，监测面神经功能正常，无眩晕' },
      { team: 'ENT-耳组', bed: '011', alert: '', date: '12.08', name: '顾*华', ga: '男/42', diag: '左侧突发性耳聋（全聋型）', surg: '', out: '', doc: '陈晓敏', risk: 'normal', note: '鼓室内激素注射第3次，复查纯音测听改善15dB' },
      { team: 'ENT-耳组', bed: '015', alert: '', date: '12.09', name: '钱*芬', ga: '女/51', diag: '梅尼埃病（左侧III期）', surg: '术后D1', out: '', doc: '陈晓敏', risk: 'normal', note: '内淋巴囊减压术后，生命体征平稳' },
      { team: 'ENT-耳组', bed: '019', alert: '2108', date: '12.09', name: '施*强', ga: '男/37', diag: '右外耳道良性肿瘤', surg: '今日手术', out: '', doc: '周海峰', risk: 'warning', note: '全麻下行外耳道肿物切除，预计15:00回病房' },
      { team: 'ENT-耳组', bed: '023', alert: '', date: '12.10', name: '潘*芳', ga: '女/29', diag: '先天性耳前瘘管伴感染', surg: '术后D2', out: '明日出院', doc: '李文静', risk: 'normal', note: '切口干燥无渗液，拟明早换药后出院' },
      { team: 'ENT-耳组', bed: '026', alert: '', date: '12.10', name: '范*涛', ga: '男/49', diag: '右侧鼓膜穿孔（外伤性）', surg: '明日手术', out: '', doc: '李文静', risk: 'normal', note: '耳内镜下鼓室成形术，术前讨论已完成' },
      { team: 'ENT-耳组', bed: '031', alert: '', date: '12.11', name: '姚*兰', ga: '女/68', diag: '左耳听神经瘤术后随访', surg: '', out: '今日出院', doc: '周海峰', risk: 'normal', note: '复查增强MRI无残留，今日办理出院结算' },
      { team: 'ENT-耳组', bed: '035', alert: '', date: '12.11', name: '方*明', ga: '男/55', diag: '双侧分泌性中耳炎', surg: '术后D1', out: '', doc: '陈晓敏', risk: 'normal', note: '双侧鼓膜置管术后，听力自觉明显改善' },
      { team: 'ENT-耳组', bed: '041', alert: '', date: '12.12', name: '俞*杰', ga: '男/33', diag: '右耳廓假性囊肿', surg: '', out: '', doc: '李文静', risk: 'normal', note: '新入院，完善术前抽血与心电图检查' },
      // ENT-鼻组 (10 beds)
      { team: 'ENT-鼻组', bed: '046', alert: '2145', date: '12.07', name: '曹*军', ga: '男/61', diag: '右侧鼻腔鼻窦内翻性乳头状瘤', surg: '术后D2', out: '', doc: '林建伟', risk: 'warning', note: '鼻内镜下鼻腔外侧壁切除，严密观察鼻腔渗血' },
      { team: 'ENT-鼻组', bed: '051', alert: '', date: '12.08', name: '严*丽', ga: '女/44', diag: '慢性鼻窦炎伴鼻息肉（双侧）', surg: '术后D3', out: '明日出院', doc: '林建伟', risk: 'normal', note: '今晨拔除纳吸棉，通气顺畅，无活动性出血' },
      { team: 'ENT-鼻组', bed: '055', alert: '危重', date: '12.09', name: '金*生', ga: '男/71', diag: '顽固性后鼻道大出血伴高血压', surg: '术后D1', out: '', doc: '张志远', risk: 'danger', note: '蝶腭动脉电凝止血术后，血压控制135/80mmHg，持续心电监护' },
      { team: 'ENT-鼻组', bed: '058', alert: '', date: '12.10', name: '魏*敏', ga: '女/26', diag: '鼻中隔偏曲伴变应性鼻炎', surg: '今日手术', out: '', doc: '张志远', risk: 'normal', note: '鼻内镜下鼻中隔矫正+翼管神经分支阻断' },
      { team: 'ENT-鼻组', bed: '062', alert: '', date: '12.10', name: '陶*勇', ga: '男/39', diag: '左侧上颌窦真菌球', surg: '术后D1', out: '', doc: '林建伟', risk: 'normal', note: '鼻内镜下泪前隐窝入路清除彻底，无面部麻木' },
      { team: 'ENT-鼻组', bed: '066', alert: '', date: '12.11', name: '姜*霞', ga: '女/52', diag: '右侧脑脊液鼻漏修补术后', surg: '术后D4', out: '', doc: '林建伟', risk: 'warning', note: '绝对卧床半卧位，避免咳嗽用力，无清亮液流出' },
      { team: 'ENT-鼻组', bed: '070', alert: '', date: '12.12', name: '谢*伟', ga: '男/31', diag: '外伤性鼻骨骨折伴鼻中隔血肿', surg: '明日手术', out: '', doc: '张志远', risk: 'normal', note: '已完成三维CT重建，拟明日鼻骨复位术' },
      { team: 'ENT-鼻组', bed: '073', alert: '', date: '12.12', name: '邹*燕', ga: '女/47', diag: '双侧慢性肥厚性鼻炎', surg: '', out: '', doc: '张志远', risk: 'normal', note: '新入院待手术排程' },
      // ENT-咽喉+头颈组 (10 beds)
      { team: 'ENT-咽喉+头颈组', bed: '078', alert: '危重', date: '12.05', name: '韩*忠', ga: '男/67', diag: '喉恶性肿瘤（声门型T3N1M0）', surg: '术后D4', out: '', doc: '王德明', risk: 'danger', note: '支撑喉镜+颈淋巴结清扫术后，气管套管通畅，加强雾化吸痰' },
      { team: 'ENT-咽喉+头颈组', bed: '082', alert: '2156', date: '12.07', name: '冯*红', ga: '女/54', diag: '甲状腺右侧叶乳头状癌', surg: '术后D2', out: '', doc: '王德明', risk: 'warning', note: '喉返神经监测仪保护完好，复查血钙正常，引流量18ml' },
      { team: 'ENT-咽喉+头颈组', bed: '086', alert: '', date: '12.08', name: '董*平', ga: '男/38', diag: '重度阻塞性睡眠呼吸暂停(OSAHS)', surg: '术后D2', out: '', doc: '刘志刚', risk: 'normal', note: '悬雍垂腭咽成形术后，夜间SpO2维持96%以上' },
      { team: 'ENT-咽喉+头颈组', bed: '090', alert: '', date: '12.09', name: '袁*梅', ga: '女/45', diag: '右侧腮腺多形性腺瘤', surg: '术后D1', out: '', doc: '王德明', risk: 'normal', note: '腮腺浅叶切除+面神经解剖，无口角歪斜' },
      { team: 'ENT-咽喉+头颈组', bed: '094', alert: '', date: '12.10', name: '邓*军', ga: '男/41', diag: '双侧声带息肉', surg: '术后D1', out: '明日出院', doc: '刘志刚', risk: 'normal', note: '严格禁声休养，雾化吸入布地奈德bid' },
      { team: 'ENT-咽喉+头颈组', bed: '098', alert: '2160', date: '12.11', name: '许*亮', ga: '男/62', diag: '下咽恶性肿瘤（梨状窝）', surg: '明日手术', out: '', doc: '王德明', risk: 'warning', note: '多学科MDT讨论完毕，备游离皮瓣修复及ICU床位' },
      { team: 'ENT-咽喉+头颈组', bed: '101', alert: '', date: '12.11', name: '曾*珍', ga: '女/34', diag: '慢性扁桃体炎伴腺样体肥大', surg: '今日手术', out: '', doc: '刘志刚', risk: 'normal', note: '低温等离子扁桃体切除术，术后予冰敷与流质饮食' },
      { team: 'ENT-咽喉+头颈组', bed: '102', alert: '', date: '12.12', name: '彭*凯', ga: '男/50', diag: '颈部甲状舌管囊肿', surg: '', out: '', doc: '刘志刚', risk: 'normal', note: '新入院，完善颈部彩超及甲状腺功能检查' },
    ];
    for (let i = 0; i < entRows.length; i++) {
      const e = entRows[i];
      await db.execute(
        `INSERT INTO ent_handover_patient (
          id,team_name,bed_no,alert_code,admit_date,patient_name,gender_age,
          diagnosis,surgery_flag,discharge_plan,doctor_name,handover_note,risk_level,updated_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          `ENT${String(i + 1).padStart(3, '0')}`, e.team, e.bed, e.alert, e.date, e.name, e.ga,
          e.diag, e.surg, e.out, e.doc, e.note, e.risk, now,
        ]
      );
    }
  });

  console.log('[P2 Seed] Seeded National Perf (24 indicators + 10 Single Diseases), Economic Ops (120 rows), ER Snapshots & ENT Handover (26 beds).');
}
