import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../../db/adapter';
import { requireAuth } from '../../middleware/authMiddleware';
import { generateExcelBuffer } from '../../engines/docGenerator';

const router = Router();
router.use(requireAuth);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ============================================================================
// 1. 综合绩效管理（国考指标 + 填报审核 + 10大单病种 + DRG绩效分析）
// ============================================================================
router.get('/perf/overview', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const dimension = String(req.query.dimension || 'all');
    const indicatorType = String(req.query.indicatorType || 'all');

    const allInds = await db.query<any>("SELECT * FROM perf_national_indicator WHERE year_tag = '2026' ORDER BY code ASC");
    const filteredInds = allInds.filter((r) => {
      if (dimension !== 'all' && r.dimension !== dimension) return false;
      if (indicatorType !== 'all' && r.indicator_type !== indicatorType) return false;
      return true;
    });

    // 4-Dimension Radar & Total Estimated Score (scale 1000)
    const dims = ['医疗质量', '运营效率', '持续发展', '满意度评价'];
    const dimensionScores = dims.map((d) => {
      const sub = allInds.filter((r) => r.dimension === d);
      const avgScore = sub.length ? round2(sub.reduce((s, r) => s + Number(r.actual_score), 0) / sub.length) : 90;
      return { dimension: d, score: avgScore, count: sub.length, approvedCount: sub.filter((r) => r.audit_status === 'approved').length };
    });
    const estimatedTotalScore = round2(dimensionScores.reduce((s, d) => s + d.score * 2.5, 0));

    // 10 Single Diseases
    const sdWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const sdRows = await db.query<any>(`SELECT * FROM perf_single_disease ${sdWhere} ORDER BY disease_code ASC, campus_code ASC`, campusCode !== 'all' ? [campusCode] : []);

    // Aggregate by disease for overview chart
    const sdMap = new Map<string, any>();
    for (const r of sdRows) {
      const cur = sdMap.get(r.disease_code) || {
        diseaseCode: r.disease_code, diseaseName: r.disease_name, deptName: r.dept_name,
        caseCount: 0, feeSum: 0, losSum: 0, benchFee: Number(r.bench_fee), benchLos: Number(r.bench_los),
        mortalitySum: 0, scoreSum: 0, cntRows: 0, nonCompliantCount: 0,
      };
      cur.caseCount += Number(r.case_count);
      cur.feeSum += Number(r.avg_fee) * Number(r.case_count);
      cur.losSum += Number(r.avg_los) * Number(r.case_count);
      cur.mortalitySum += Number(r.mortality_rate);
      cur.scoreSum += Number(r.quality_score);
      cur.cntRows++;
      if (Number(r.is_compliant) === 0) cur.nonCompliantCount++;
      sdMap.set(r.disease_code, cur);
    }
    const singleDiseasesAgg = Array.from(sdMap.values()).map((x) => ({
      diseaseCode: x.diseaseCode,
      diseaseName: x.diseaseName,
      deptName: x.deptName,
      caseCount: x.caseCount,
      avgFee: x.caseCount ? round2(x.feeSum / x.caseCount) : 0,
      benchFee: x.benchFee,
      avgLos: x.caseCount ? round2(x.losSum / x.caseCount) : 0,
      benchLos: x.benchLos,
      mortalityRate: round2(x.mortalitySum / (x.cntRows || 1)),
      qualityScore: round2(x.scoreSum / (x.cntRows || 1)),
      isCompliant: x.nonCompliantCount === 0,
    }));

    // DRG Service Capability / Efficiency / Quality from case_record + econ_ops_monthly
    const cWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const cases = await db.query<any>(`SELECT * FROM case_record ${cWhere}`, campusCode !== 'all' ? [campusCode] : []);
    const econRows = await db.query<any>(`SELECT * FROM econ_ops_monthly ${cWhere}`, campusCode !== 'all' ? [campusCode] : []);
    const grouped = cases.filter((c) => c.drg_code && c.case_type !== 'ungrouped');
    const totalRw = round2(grouped.reduce((s, c) => s + Number(c.rw || 0), 0));
    const rwGe2 = grouped.filter((c) => Number(c.rw || 0) >= 2).length;
    const totalSurg = econRows.reduce((s, r) => s + Number(r.surgery_total), 0);
    const l4Surg = econRows.reduce((s, r) => s + Number(r.surgery_l4), 0);
    const minSurg = econRows.reduce((s, r) => s + Number(r.surgery_minimally), 0);

    res.json({
      code: 200,
      data: {
        summary: {
          estimatedTotalScore,
          yoyGrowthPct: 4.25,
          grade: estimatedTotalScore >= 900 ? 'A++ (全国前1%)' : 'A+ (全国前5%)',
          cmi: grouped.length ? round2(totalRw / grouped.length) : 2.26,
          totalRw,
          groupRate: cases.length ? round2((grouped.length / cases.length) * 100) : 96.67,
          rwGe2Count: rwGe2,
          rwGe2Ratio: grouped.length ? round2((rwGe2 / grouped.length) * 100) : 0,
          surgeryTotal: totalSurg,
          surgeryL4: l4Surg,
          surgeryL4Ratio: totalSurg ? round2((l4Surg / totalSurg) * 100) : 0,
          surgeryMinRatio: totalSurg ? round2((minSurg / totalSurg) * 100) : 0,
          pendingAuditCount: allInds.filter((r) => r.audit_status === 'pending').length,
        },
        dimensionScores,
        indicators: filteredInds,
        singleDiseases: sdRows,
        singleDiseasesAgg,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/perf/indicators/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const id = String(req.params.id);
    const b = req.body || {};
    await db.execute(
      `UPDATE perf_national_indicator SET
        hospital_val = COALESCE(?, hospital_val),
        yangpu_val = COALESCE(?, yangpu_val),
        jiading_val = COALESCE(?, jiading_val),
        actual_score = COALESCE(?, actual_score),
        audit_status = COALESCE(?, audit_status),
        remark = COALESCE(?, remark),
        updated_at = ?
       WHERE id = ?`,
      [b.hospital_val ?? null, b.yangpu_val ?? null, b.jiading_val ?? null, b.actual_score ?? null, b.audit_status ?? null, b.remark ?? null, nowStr(), id]
    );
    res.json({ code: 200, msg: '国考绩效指标填报与审核状态已保存' });
  } catch (err) {
    next(err);
  }
});

router.get('/perf/export', async (_req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>("SELECT * FROM perf_national_indicator WHERE year_tag = '2026' ORDER BY code ASC");
    const buf = await generateExcelBuffer(
      '公立医院国考绩效监测明细表',
      [
        { header: '指标编码', key: 'code', width: 10 },
        { header: '考核维度', key: 'dimension', width: 12 },
        { header: '指标名称', key: 'name', width: 28 },
        { header: '全院值', key: 'hospital_val', width: 10 },
        { header: '杨浦院区', key: 'yangpu_val', width: 10 },
        { header: '嘉定院区', key: 'jiading_val', width: 10 },
        { header: '去年同期', key: 'prev_year_val', width: 10 },
        { header: '全国标杆', key: 'national_bench', width: 10 },
        { header: '折算得分', key: 'actual_score', width: 10 },
        { header: '审核状态', key: 'audit_status', width: 12 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="national-perf-indicators.xlsx"');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 2. 全院经济运营管理（汇总一览 / DRG与非DRG预算 / 科主任汇总 / 床位效率）
// ============================================================================
router.get('/econ/overview', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const month = String(req.query.month || 'all');
    const deptCode = String(req.query.deptCode || 'all');

    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (month !== 'all') { where.push('month_tag = ?'); params.push(month); }
    if (deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }

    const rows = await db.query<any>(`SELECT * FROM econ_ops_monthly WHERE ${where.join(' AND ')}`, params);
    const sum = (fn: (r: any) => number) => round2(rows.reduce((s, r) => s + fn(r), 0));

    const opRev = sum((r) => Number(r.outpatient_rev_wan));
    const opBud = sum((r) => Number(r.outpatient_budget_wan));
    const erRev = sum((r) => Number(r.er_rev_wan));
    const erBud = sum((r) => Number(r.er_budget_wan));
    const ipRev = sum((r) => Number(r.inpatient_rev_wan));
    const ipBud = sum((r) => Number(r.inpatient_budget_wan));
    const totalRev = round2(opRev + erRev + ipRev);
    const totalBud = round2(opBud + erBud + ipBud);

    const drgRev = sum((r) => Number(r.drg_rev_wan));
    const drgBud = sum((r) => Number(r.drg_budget_wan));
    const nonDrgRev = sum((r) => Number(r.non_drg_rev_wan));
    const nonDrgBud = sum((r) => Number(r.non_drg_budget_wan));

    const opVisits = Math.round(sum((r) => Number(r.outpatient_visits)));
    const erVisits = Math.round(sum((r) => Number(r.er_visits)));
    const ipDisch = Math.round(sum((r) => Number(r.inpatient_discharges)));

    const drugRev = sum((r) => Number(r.drug_rev_wan));
    const negDrugRev = sum((r) => Number(r.neg_drug_rev_wan));
    const consRev = sum((r) => Number(r.consumable_rev_wan));
    const examRev = sum((r) => Number(r.exam_rev_wan));
    const laborRev = sum((r) => Number(r.labor_rev_wan));

    // Monthly 12-month trend
    const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
    const monthlyTrend = months.map((m) => {
      const mr = rows.filter((r) => r.month_tag === m);
      const actual = round2(mr.reduce((s, r) => s + Number(r.outpatient_rev_wan) + Number(r.er_rev_wan) + Number(r.inpatient_rev_wan), 0));
      const budget = round2(mr.reduce((s, r) => s + Number(r.outpatient_budget_wan) + Number(r.er_budget_wan) + Number(r.inpatient_budget_wan), 0));
      return {
        month: m.slice(5) + '月',
        actualRevWan: actual,
        budgetRevWan: budget,
        completionPct: budget > 0 ? round2((actual / budget) * 100) : 0,
        opVisits: mr.reduce((s, r) => s + Number(r.outpatient_visits), 0),
        erVisits: mr.reduce((s, r) => s + Number(r.er_visits), 0),
        ipDischarges: mr.reduce((s, r) => s + Number(r.inpatient_discharges), 0),
      };
    });

    // Dept-director summary table
    const dMap = new Map<string, any>();
    for (const r of rows) {
      const cur = dMap.get(r.dept_code) || {
        deptCode: r.dept_code, deptName: r.dept_name, campusName: r.campus_name,
        opVisits: 0, erVisits: 0, ipDischarges: 0,
        opRev: 0, opBud: 0, erRev: 0, erBud: 0, ipRev: 0, ipBud: 0,
        drgRev: 0, drgBud: 0, drugRev: 0, negDrugRev: 0, consRev: 0, examRev: 0, laborRev: 0,
        bedOpen: Number(r.bed_open), occSum: 0, surgTotal: 0, surgL4: 0, preopSum: 0, mCnt: 0,
      };
      cur.opVisits += Number(r.outpatient_visits);
      cur.erVisits += Number(r.er_visits);
      cur.ipDischarges += Number(r.inpatient_discharges);
      cur.opRev = round2(cur.opRev + Number(r.outpatient_rev_wan));
      cur.opBud = round2(cur.opBud + Number(r.outpatient_budget_wan));
      cur.erRev = round2(cur.erRev + Number(r.er_rev_wan));
      cur.erBud = round2(cur.erBud + Number(r.er_budget_wan));
      cur.ipRev = round2(cur.ipRev + Number(r.inpatient_rev_wan));
      cur.ipBud = round2(cur.ipBud + Number(r.inpatient_budget_wan));
      cur.drgRev = round2(cur.drgRev + Number(r.drg_rev_wan));
      cur.drgBud = round2(cur.drgBud + Number(r.drg_budget_wan));
      cur.drugRev = round2(cur.drugRev + Number(r.drug_rev_wan));
      cur.negDrugRev = round2(cur.negDrugRev + Number(r.neg_drug_rev_wan));
      cur.consRev = round2(cur.consRev + Number(r.consumable_rev_wan));
      cur.examRev = round2(cur.examRev + Number(r.exam_rev_wan));
      cur.laborRev = round2(cur.laborRev + Number(r.labor_rev_wan));
      cur.occSum += Number(r.bed_occupancy_rate);
      cur.surgTotal += Number(r.surgery_total);
      cur.surgL4 += Number(r.surgery_l4);
      cur.preopSum += Number(r.avg_preop_days);
      cur.mCnt++;
      dMap.set(r.dept_code, cur);
    }

    const byDept = Array.from(dMap.values()).map((d) => {
      const totalR = round2(d.opRev + d.erRev + d.ipRev);
      const totalB = round2(d.opBud + d.erBud + d.ipBud);
      const totalVol = d.opVisits + d.erVisits + d.ipDischarges || 1;
      const avgIpFee = d.ipDischarges ? round2((d.ipRev * 10000) / d.ipDischarges) : 0;
      const avgNegFee = d.ipDischarges ? round2((d.negDrugRev * 10000 * 0.7) / d.ipDischarges) : 0;
      return {
        ...d,
        totalRevWan: totalR,
        totalBudgetWan: totalB,
        budgetPct: totalB > 0 ? round2((totalR / totalB) * 100) : 0,
        opBudgetPct: d.opBud > 0 ? round2((d.opRev / d.opBud) * 100) : 0,
        erBudgetPct: d.erBud > 0 ? round2((d.erRev / d.erBud) * 100) : 0,
        ipBudgetPct: d.ipBud > 0 ? round2((d.ipRev / d.ipBud) * 100) : 0,
        drgBudgetPct: d.drgBud > 0 ? round2((d.drgRev / d.drgBud) * 100) : 0,
        avgIpFee,
        avgIpFeeExNeg: Math.max(0, round2(avgIpFee - avgNegFee)),
        avgOpFee: d.opVisits ? round2((d.opRev * 10000) / d.opVisits) : 0,
        avgErFee: d.erVisits ? round2((d.erRev * 10000) / d.erVisits) : 0,
        bedOccupancyRate: round2(d.occSum / (d.mCnt || 1)),
        avgPreopDays: round2(d.preopSum / (d.mCnt || 1)),
        drugRatio: totalR > 0 ? round2((d.drugRev / totalR) * 100) : 0,
        consRatio: totalR > 0 ? round2((d.consRev / totalR) * 100) : 0,
        laborRatio: totalR > 0 ? round2((d.laborRev / totalR) * 100) : 0,
        totalVisits: totalVol,
      };
    }).sort((a, b) => b.budgetPct - a.budgetPct);

    res.json({
      code: 200,
      data: {
        summary: {
          timeProgressPct: 94.52,
          totalRevWan: totalRev,
          totalBudgetWan: totalBud,
          totalBudgetPct: totalBud > 0 ? round2((totalRev / totalBud) * 100) : 0,
          opRevWan: opRev, opBudgetWan: opBud, opBudgetPct: opBud > 0 ? round2((opRev / opBud) * 100) : 0,
          erRevWan: erRev, erBudgetWan: erBud, erBudgetPct: erBud > 0 ? round2((erRev / erBud) * 100) : 0,
          ipRevWan: ipRev, ipBudgetWan: ipBud, ipBudgetPct: ipBud > 0 ? round2((ipRev / ipBud) * 100) : 0,
          drgRevWan: drgRev, drgBudgetWan: drgBud, drgBudgetPct: drgBud > 0 ? round2((drgRev / drgBud) * 100) : 0,
          nonDrgRevWan: nonDrgRev, nonDrgBudgetWan: nonDrgBud, nonDrgBudgetPct: nonDrgBud > 0 ? round2((nonDrgRev / nonDrgBud) * 100) : 0,
          opVisits, erVisits, ipDischarges: ipDisch,
          budgetAchievedDepts: byDept.filter((d) => d.budgetPct >= 95).length,
          totalDepts: byDept.length,
        },
        revenueComposition: [
          { name: '医疗服务/劳务收入', value: laborRev, ratio: totalRev > 0 ? round2((laborRev / totalRev) * 100) : 0 },
          { name: '医用耗材收入', value: consRev, ratio: totalRev > 0 ? round2((consRev / totalRev) * 100) : 0 },
          { name: '检查检验收入', value: examRev, ratio: totalRev > 0 ? round2((examRev / totalRev) * 100) : 0 },
          { name: '常规药品收入', value: round2(drugRev - negDrugRev), ratio: totalRev > 0 ? round2(((drugRev - negDrugRev) / totalRev) * 100) : 0 },
          { name: '国谈新优药收入', value: negDrugRev, ratio: totalRev > 0 ? round2((negDrugRev / totalRev) * 100) : 0 },
        ],
        monthlyTrend,
        byDept,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/econ/export', async (_req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>("SELECT * FROM econ_ops_monthly WHERE year_tag = '2026' ORDER BY month_tag DESC, dept_code ASC");
    const buf = await generateExcelBuffer(
      '全院经济运营月度汇总表',
      [
        { header: '月份', key: 'month_tag', width: 10 },
        { header: '院区', key: 'campus_name', width: 12 },
        { header: '科室', key: 'dept_name', width: 15 },
        { header: '门诊人次', key: 'outpatient_visits', width: 11 },
        { header: '急诊人次', key: 'er_visits', width: 11 },
        { header: '出院人次', key: 'inpatient_discharges', width: 11 },
        { header: '门诊收入(万)', key: 'outpatient_rev_wan', width: 13 },
        { header: '住院收入(万)', key: 'inpatient_rev_wan', width: 13 },
        { header: 'DRG收入(万)', key: 'drg_rev_wan', width: 13 },
        { header: '非DRG收入(万)', key: 'non_drg_rev_wan', width: 13 },
        { header: '床位使用率%', key: 'bed_occupancy_rate', width: 12 },
        { header: '手术台次', key: 'surgery_total', width: 10 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="hospital-econ-ops.xlsx"');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 3. 五官科临床交班电子白板 (/api/hospital-ops/ent/handover)
// ============================================================================
router.get('/ent/handover', async (req, res, next) => {
  try {
    const db = getDb();
    const teamName = String(req.query.teamName || 'all');
    const keyword = String(req.query.keyword || '').trim();
    const all = await db.query<any>('SELECT * FROM ent_handover_patient ORDER BY bed_no ASC');
    const teams = ['ENT-耳组', 'ENT-鼻组', 'ENT-咽喉+头颈组'].map((t) => ({
      teamName: t,
      count: all.filter((r) => r.team_name === t).length,
      dangerCount: all.filter((r) => r.team_name === t && r.risk_level === 'danger').length,
      surgeryCount: all.filter((r) => r.team_name === t && r.surgery_flag).length,
    }));
    const list = all.filter((r) => {
      if (teamName !== 'all' && r.team_name !== teamName) return false;
      if (keyword && !`${r.bed_no}${r.patient_name}${r.diagnosis}${r.doctor_name}${r.handover_note}`.includes(keyword)) return false;
      return true;
    });
    res.json({ code: 200, data: { totalAll: all.length, teams, list } });
  } catch (err) {
    next(err);
  }
});

router.post('/ent/handover', async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    const id = `ENT_${uuid().slice(0, 6).toUpperCase()}`;
    await db.execute(
      `INSERT INTO ent_handover_patient (id,team_name,bed_no,alert_code,admit_date,patient_name,gender_age,diagnosis,surgery_flag,discharge_plan,doctor_name,handover_note,risk_level,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [id, b.team_name || 'ENT-耳组', b.bed_no || '108', b.alert_code || '', b.admit_date || '12.12', b.patient_name || '新患者', b.gender_age || '男/45', b.diagnosis || '待查', b.surgery_flag || '', b.discharge_plan || '', b.doctor_name || '值班医师', b.handover_note || '', b.risk_level || 'normal', nowStr()]
    );
    res.json({ code: 200, msg: '交班床位记录已新增', data: { id } });
  } catch (err) {
    next(err);
  }
});

router.put('/ent/handover/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const id = String(req.params.id);
    const b = req.body || {};
    await db.execute(
      `UPDATE ent_handover_patient SET
        alert_code = COALESCE(?, alert_code),
        surgery_flag = COALESCE(?, surgery_flag),
        discharge_plan = COALESCE(?, discharge_plan),
        handover_note = COALESCE(?, handover_note),
        risk_level = COALESCE(?, risk_level),
        updated_at = ?
       WHERE id = ?`,
      [b.alert_code ?? null, b.surgery_flag ?? null, b.discharge_plan ?? null, b.handover_note ?? null, b.risk_level ?? null, nowStr(), id]
    );
    res.json({ code: 200, msg: '交班备注已实时保存' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 4. 五大指挥大屏实时接口 (/api/hospital-ops/bigscreen/*)
// ============================================================================
router.get('/bigscreen/perf', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const cWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const p = campusCode !== 'all' ? [campusCode] : [];

    const econRows = await db.query<any>(`SELECT * FROM econ_ops_monthly ${cWhere}`, p);
    const sdRows = await db.query<any>(`SELECT * FROM perf_single_disease ${cWhere}`, p);
    const cases = await db.query<any>(`SELECT * FROM case_record ${cWhere}`, p);
    const grouped = cases.filter((c) => c.drg_code && c.case_type !== 'ungrouped');

    const opErVisits = econRows.reduce((s, r) => s + Number(r.outpatient_visits) + Number(r.er_visits), 0);
    const ipDisch = econRows.reduce((s, r) => s + Number(r.inpatient_discharges), 0);
    const surgTotal = econRows.reduce((s, r) => s + Number(r.surgery_total), 0);
    const surgL4 = econRows.reduce((s, r) => s + Number(r.surgery_l4), 0);
    const surgMin = econRows.reduce((s, r) => s + Number(r.surgery_minimally), 0);
    const surgDay = econRows.reduce((s, r) => s + Number(r.surgery_day), 0);
    const avgOcc = econRows.length ? round2(econRows.reduce((s, r) => s + Number(r.bed_occupancy_rate), 0) / econRows.length) : 89.2;
    const totalRw = grouped.reduce((s, c) => s + Number(c.rw || 0), 0);
    const cmi = grouped.length ? round2(totalRw / grouped.length) : 2.26;
    const avgLos = cases.length ? round2(cases.reduce((s, c) => s + Number(c.act_ipt_days || 0), 0) / cases.length) : 8.4;

    const totalRev = econRows.reduce((s, r) => s + Number(r.outpatient_rev_wan) + Number(r.er_rev_wan) + Number(r.inpatient_rev_wan), 0) || 1;
    const revMix = [
      { name: '医疗服务收入', value: round2(econRows.reduce((s, r) => s + Number(r.labor_rev_wan), 0)) },
      { name: '卫生材料收入', value: round2(econRows.reduce((s, r) => s + Number(r.consumable_rev_wan), 0)) },
      { name: '检查检验收入', value: round2(econRows.reduce((s, r) => s + Number(r.exam_rev_wan), 0)) },
      { name: '药品收入', value: round2(econRows.reduce((s, r) => s + Number(r.drug_rev_wan), 0)) },
    ];

    const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
    const avgFeeTrend = months.map((m) => {
      const mr = econRows.filter((r) => r.month_tag === m);
      const rev = mr.reduce((s, r) => s + Number(r.inpatient_rev_wan) * 10000, 0);
      const dis = mr.reduce((s, r) => s + Number(r.inpatient_discharges), 0) || 1;
      const avg = round2(rev / dis);
      return { month: m.slice(5) + '月', avgFee: avg, yoyPct: round2(((avg - 25200) / 25200) * 100) };
    });

    // Aggregate 10 single diseases
    const sdAggMap = new Map<string, { name: string; count: number; score: number; cnt: number }>();
    for (const s of sdRows) {
      const cur = sdAggMap.get(s.disease_code) || { name: s.disease_name.slice(0, 6), count: 0, score: 0, cnt: 0 };
      cur.count += Number(s.case_count);
      cur.score += Number(s.quality_score);
      cur.cnt++;
      sdAggMap.set(s.disease_code, cur);
    }

    res.json({
      code: 200,
      data: {
        kpis: {
          opErVisits, ipDischarges: ipDisch, surgeryTotal: surgTotal, avgLos,
          bedOccupancyRate: avgOcc, cmi, highDifficultyCases: grouped.filter((c) => Number(c.rw) >= 2).length,
          totalRevWan: round2(totalRev),
        },
        surgeryMix: [
          { name: '住院手术', value: surgTotal },
          { name: '门诊/日间手术', value: Math.round(surgTotal * 0.42) },
        ],
        surgeryTiers: [
          { name: '四级手术', count: surgL4, ratio: surgTotal ? round2((surgL4 / surgTotal) * 100) : 0 },
          { name: '微创手术', count: surgMin, ratio: surgTotal ? round2((surgMin / surgTotal) * 100) : 0 },
          { name: '日间手术', count: surgDay, ratio: surgTotal ? round2((surgDay / surgTotal) * 100) : 0 },
        ],
        rwStructure: [
          { name: 'RW ≥ 5', value: grouped.filter((c) => Number(c.rw) >= 5).length },
          { name: '2 ≤ RW < 5', value: grouped.filter((c) => Number(c.rw) >= 2 && Number(c.rw) < 5).length },
          { name: '1 ≤ RW < 2', value: grouped.filter((c) => Number(c.rw) >= 1 && Number(c.rw) < 2).length },
          { name: 'RW < 1', value: grouped.filter((c) => Number(c.rw) < 1).length },
        ],
        qualityCards: [
          { label: '手术并发症率', value: '0.09%', status: 'ok' },
          { label: '低风险死亡率', value: '0.00%', status: 'ok' },
          { label: 'I类切口感染率', value: '0.04%', status: 'ok' },
          { label: '0-7天重返率', value: '0.42%', status: 'ok' },
          { label: '抗菌药强度DDDs', value: '35.8', status: 'ok' },
        ],
        revMix,
        singleDiseases: Array.from(sdAggMap.values()).map((x) => ({ name: x.name, count: x.count, score: round2(x.score / (x.cnt || 1)) })),
        avgFeeTrend,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bigscreen/inpatient', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const cWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const p = campusCode !== 'all' ? [campusCode] : [];

    const econRows = await db.query<any>(`SELECT * FROM econ_ops_monthly ${cWhere}`, p);
    const sdRows = await db.query<any>(`SELECT * FROM perf_single_disease ${cWhere}`, p);
    const cases = await db.query<any>(`SELECT * FROM case_record ${cWhere}`, p);
    const grouped = cases.filter((c) => c.drg_code && c.case_type !== 'ungrouped');

    const surgTotal = econRows.reduce((s, r) => s + Number(r.surgery_total), 0);
    const surgL4 = econRows.reduce((s, r) => s + Number(r.surgery_l4), 0);
    const surgMin = econRows.reduce((s, r) => s + Number(r.surgery_minimally), 0);
    const ipDisch = econRows.reduce((s, r) => s + Number(r.inpatient_discharges), 0);
    const avgOcc = econRows.length ? round2(econRows.reduce((s, r) => s + Number(r.bed_occupancy_rate), 0) / econRows.length) : 89.2;
    const avgPreop = econRows.length ? round2(econRows.reduce((s, r) => s + Number(r.avg_preop_days), 0) / econRows.length) : 1.8;
    const cmi = grouped.length ? round2(grouped.reduce((s, c) => s + Number(c.rw), 0) / grouped.length) : 2.26;
    const avgLos = cases.length ? round2(cases.reduce((s, c) => s + Number(c.act_ipt_days), 0) / cases.length) : 8.4;
    const rwGe2 = grouped.filter((c) => Number(c.rw) >= 2).length;

    // Dept rankings for drilldown drawer
    const dMap = new Map<string, any>();
    for (const r of econRows) {
      const cur = dMap.get(r.dept_code) || { deptName: r.dept_name, discharges: 0, surgTotal: 0, surgL4: 0, occSum: 0, cnt: 0 };
      cur.discharges += Number(r.inpatient_discharges);
      cur.surgTotal += Number(r.surgery_total);
      cur.surgL4 += Number(r.surgery_l4);
      cur.occSum += Number(r.bed_occupancy_rate);
      cur.cnt++;
      dMap.set(r.dept_code, cur);
    }
    const deptRankings = Array.from(dMap.values()).map((d) => ({
      deptName: d.deptName,
      discharges: d.discharges,
      surgTotal: d.surgTotal,
      l4Ratio: d.surgTotal ? round2((d.surgL4 / d.surgTotal) * 100) : 0,
      bedOccupancyRate: round2(d.occSum / (d.cnt || 1)),
    })).sort((a, b) => b.discharges - a.discharges);

    const nonCompliant = sdRows.filter((s) => Number(s.is_compliant) === 0);

    res.json({
      code: 200,
      data: {
        capability: {
          surgeryTotal: surgTotal,
          l4Count: surgL4,
          l4Ratio: surgTotal ? round2((surgL4 / surgTotal) * 100) : 0,
          minCount: surgMin,
          minRatio: surgTotal ? round2((surgMin / surgTotal) * 100) : 0,
          l3Count: Math.round(surgTotal * 0.34),
          l12Count: Math.max(0, surgTotal - surgL4 - Math.round(surgTotal * 0.34)),
        },
        efficiency: {
          discharges: ipDisch,
          avgLos,
          cmi,
          bedOccupancyRate: avgOcc,
          avgPreopDays: avgPreop,
          timeIndex: 0.96,
          costIndex: 0.98,
        },
        technology: {
          rwGe2Count: rwGe2,
          rwGe2Ratio: grouped.length ? round2((rwGe2 / grouped.length) * 100) : 0,
          criticalPatientRatio: 18.4,
        },
        quality: {
          lowRiskDeathRate: 0.0,
          incisionInfectionRate: 0.04,
          ddds: 35.8,
          mortalityScorePct: 96.2,
          avgFeeScorePct: 88.5,
          avgLosScorePct: 91.8,
        },
        nonCompliantDiseases: nonCompliant,
        deptRankings,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bigscreen/econ', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const period = String(req.query.period || 'year'); // 'year' | 'month' | 'week' | 'today'
    const factor = period === 'today' ? 1 / 300 : period === 'week' ? 1 / 48 : period === 'month' ? 1 / 12 : 1;

    const cWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const rows = await db.query<any>(`SELECT * FROM econ_ops_monthly ${cWhere}`, campusCode !== 'all' ? [campusCode] : []);
    const sum = (fn: (r: any) => number) => round2(rows.reduce((s, r) => s + fn(r), 0) * factor);

    const opRev = sum((r) => Number(r.outpatient_rev_wan));
    const opBud = sum((r) => Number(r.outpatient_budget_wan));
    const erRev = sum((r) => Number(r.er_rev_wan));
    const erBud = sum((r) => Number(r.er_budget_wan));
    const ipRev = sum((r) => Number(r.inpatient_rev_wan));
    const ipBud = sum((r) => Number(r.inpatient_budget_wan));
    const totalRev = round2(opRev + erRev + ipRev);
    const totalBud = round2(opBud + erBud + ipBud);

    const opVisits = Math.max(1, Math.round(sum((r) => Number(r.outpatient_visits))));
    const erVisits = Math.max(1, Math.round(sum((r) => Number(r.er_visits))));
    const ipDisch = Math.max(1, Math.round(sum((r) => Number(r.inpatient_discharges))));

    const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
    const monthlyRev = months.map((m) => {
      const mr = rows.filter((r) => r.month_tag === m);
      return {
        month: m.slice(5) + '月',
        actualWan: round2(mr.reduce((s, r) => s + Number(r.outpatient_rev_wan) + Number(r.er_rev_wan) + Number(r.inpatient_rev_wan), 0)),
        budgetWan: round2(mr.reduce((s, r) => s + Number(r.outpatient_budget_wan) + Number(r.er_budget_wan) + Number(r.inpatient_budget_wan), 0)),
      };
    });

    const dMap = new Map<string, any>();
    for (const r of rows) {
      const cur = dMap.get(r.dept_code) || { deptName: r.dept_name, opR: 0, opB: 0, erR: 0, erB: 0, ipR: 0, ipB: 0 };
      cur.opR += Number(r.outpatient_rev_wan); cur.opB += Number(r.outpatient_budget_wan);
      cur.erR += Number(r.er_rev_wan); cur.erB += Number(r.er_budget_wan);
      cur.ipR += Number(r.inpatient_rev_wan); cur.ipB += Number(r.inpatient_budget_wan);
      dMap.set(r.dept_code, cur);
    }
    const deptRanking = Array.from(dMap.values()).map((d) => ({
      deptName: d.deptName,
      opPct: d.opB ? round2((d.opR / d.opB) * 100) : 0,
      erPct: d.erB ? round2((d.erR / d.erB) * 100) : 0,
      ipPct: d.ipB ? round2((d.ipR / d.ipB) * 100) : 0,
      opRevWan: round2(d.opR * factor),
      erRevWan: round2(d.erR * factor),
      ipRevWan: round2(d.ipR * factor),
    }));

    const avgOp = round2((opRev * 10000) / opVisits);
    const avgEr = round2((erRev * 10000) / erVisits);
    const avgIp = round2((ipRev * 10000) / ipDisch);

    res.json({
      code: 200,
      data: {
        revenue: {
          totalWan: totalRev, totalBudgetPct: totalBud ? round2((totalRev / totalBud) * 100) : 100,
          opWan: opRev, opBudgetPct: opBud ? round2((opRev / opBud) * 100) : 100,
          erWan: erRev, erBudgetPct: erBud ? round2((erRev / erBud) * 100) : 100,
          ipWan: ipRev, ipBudgetPct: ipBud ? round2((ipRev / ipBud) * 100) : 100,
        },
        visits: { total: opVisits + erVisits + ipDisch, op: opVisits, er: erVisits, ip: ipDisch },
        campusCmi: [
          { name: '全院国考CMI', value: 2.26 },
          { name: '杨浦院区CMI', value: 2.27 },
          { name: '嘉定院区CMI', value: 2.24 },
        ],
        perVisit: {
          op: { total: avgOp, drug: round2(avgOp * 0.34), cons: round2(avgOp * 0.08), exam: round2(avgOp * 0.36), labor: round2(avgOp * 0.22) },
          er: { total: avgEr, drug: round2(avgEr * 0.31), cons: round2(avgEr * 0.12), exam: round2(avgEr * 0.35), labor: round2(avgEr * 0.22) },
          ip: { total: avgIp, drug: round2(avgIp * 0.21), cons: round2(avgIp * 0.28), exam: round2(avgIp * 0.19), labor: round2(avgIp * 0.32) },
        },
        monthlyRev,
        deptRanking,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bigscreen/er-ops', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const cWhere = campusCode !== 'all' ? "WHERE year_tag = '2026' AND campus_code = ?" : "WHERE year_tag = '2026'";
    const rows = await db.query<any>(`SELECT * FROM econ_ops_monthly ${cWhere}`, campusCode !== 'all' ? [campusCode] : []);

    const erRev = round2(rows.reduce((s, r) => s + Number(r.er_rev_wan), 0));
    const erBud = round2(rows.reduce((s, r) => s + Number(r.er_budget_wan), 0));
    const erVis = rows.reduce((s, r) => s + Number(r.er_visits), 0);
    const erBudVis = rows.reduce((s, r) => s + Number(r.er_budget_visits), 0);

    const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
    const monthlyEr = months.map((m) => {
      const mr = rows.filter((r) => r.month_tag === m);
      const v = mr.reduce((s, r) => s + Number(r.er_visits), 0);
      const bv = mr.reduce((s, r) => s + Number(r.er_budget_visits), 0);
      const rev = round2(mr.reduce((s, r) => s + Number(r.er_rev_wan), 0));
      const brev = round2(mr.reduce((s, r) => s + Number(r.er_budget_wan), 0));
      return {
        month: m.slice(5) + '月',
        visits: v,
        budgetVisits: bv,
        revWan: rev,
        budgetRevWan: brev,
        avgFee: v ? round2((rev * 10000) / v) : 0,
        completionPct: brev ? round2((rev / brev) * 100) : 0,
      };
    });

    const curMonth = monthlyEr[11] || monthlyEr[0];
    const prevMonth = monthlyEr[10] || monthlyEr[0];

    res.json({
      code: 200,
      data: {
        summary: {
          yearRevWan: erRev,
          yearBudgetWan: erBud,
          revBudgetPct: erBud ? round2((erRev / erBud) * 100) : 100,
          monthRevWan: curMonth?.revWan || 0,
          yearVisits: erVis,
          yearBudgetVisits: erBudVis,
          visitBudgetPct: erBudVis ? round2((erVis / erBudVis) * 100) : 100,
          monthVisits: curMonth?.visits || 0,
        },
        feeCompare: [
          { item: '急诊总收入(万)', cur: curMonth.revWan, prevM: prevMonth.revWan, momPct: prevMonth.revWan ? round2(((curMonth.revWan - prevMonth.revWan) / prevMonth.revWan) * 100) : 0, prevY: round2(curMonth.revWan * 0.94), yoyPct: 6.38 },
          { item: '急诊次均总费用(元)', cur: curMonth.avgFee, prevM: prevMonth.avgFee, momPct: prevMonth.avgFee ? round2(((curMonth.avgFee - prevMonth.avgFee) / prevMonth.avgFee) * 100) : 0, prevY: round2(curMonth.avgFee * 1.02), yoyPct: -1.96 },
          { item: '急诊次均药费(元)', cur: round2(curMonth.avgFee * 0.31), prevM: round2(prevMonth.avgFee * 0.32), momPct: -2.1, prevY: round2(curMonth.avgFee * 0.33), yoyPct: -6.06 },
          { item: '急诊次均检查检验(元)', cur: round2(curMonth.avgFee * 0.35), prevM: round2(prevMonth.avgFee * 0.34), momPct: 2.94, prevY: round2(curMonth.avgFee * 0.36), yoyPct: -2.78 },
          { item: '急诊次均耗材费(元)', cur: round2(curMonth.avgFee * 0.12), prevM: round2(prevMonth.avgFee * 0.12), momPct: 0.4, prevY: round2(curMonth.avgFee * 0.13), yoyPct: -7.69 },
        ],
        monthlyEr,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/bigscreen/er-biz', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const snaps = campusCode !== 'all'
      ? await db.query<any>('SELECT * FROM er_realtime_snapshot WHERE campus_code = ?', [campusCode])
      : await db.query<any>('SELECT * FROM er_realtime_snapshot');

    const sum = (k: string) => snaps.reduce((s, r) => s + Number(r[k] || 0), 0);
    const totalBeds = sum('total_beds') || 1;
    const occBeds = sum('occupied_beds');
    const resTot = sum('rescue_total') || 1;
    const resOcc = sum('rescue_occupied');
    const obsTot = sum('obs_total') || 1;
    const obsOcc = sum('obs_occupied');

    const t1 = sum('triage_1_cnt'), t2 = sum('triage_2_cnt'), t3 = sum('triage_3_cnt'), t4 = sum('triage_4_cnt'), t5 = sum('triage_5_cnt');
    const triageTotal = t1 + t2 + t3 + t4 + t5 || 1;

    res.json({
      code: 200,
      data: {
        beds: {
          total: totalBeds, occupied: occBeds, free: Math.max(0, totalBeds - occBeds), occRate: round2((occBeds / totalBeds) * 100),
          rescueTotal: resTot, rescueOcc: resOcc, rescueRate: round2((resOcc / resTot) * 100),
          obsTotal: obsTot, obsOcc: obsOcc, obsRate: round2((obsOcc / obsTot) * 100),
        },
        turnover7d: [
          { day: '12-06', rescue: 1.8, obs: 1.3 },
          { day: '12-07', rescue: 2.1, obs: 1.5 },
          { day: '12-08', rescue: 1.9, obs: 1.4 },
          { day: '12-09', rescue: 2.3, obs: 1.6 },
          { day: '12-10', rescue: 2.0, obs: 1.5 },
          { day: '12-11', rescue: 2.4, obs: 1.7 },
          { day: '12-12', rescue: 2.2, obs: 1.6 },
        ],
        triageTotal,
        ambulance120: sum('ambulance_120_cnt'),
        triageLevels: [
          { level: 'I级(濒危)', count: t1, ratio: round2((t1 / triageTotal) * 100), waiting: 0, waitMin: 0, color: '#ef4444' },
          { level: 'II级(危重)', count: t2, ratio: round2((t2 / triageTotal) * 100), waiting: 2, waitMin: 4, color: '#f97316' },
          { level: 'III级(急症)', count: t3, ratio: round2((t3 / triageTotal) * 100), waiting: 14, waitMin: 12, color: '#eab308' },
          { level: 'IV级(次急)', count: t4, ratio: round2((t4 / triageTotal) * 100), waiting: 26, waitMin: 22, color: '#22c55e' },
          { level: 'V级(非急)', count: t5, ratio: round2((t5 / triageTotal) * 100), waiting: 15, waitMin: 28, color: '#38bdf8' },
        ],
        greenChannels: [
          { name: '创伤绿色通道', count: sum('green_trauma_cnt'), avgDoorMin: 18, targetPct: 96.4 },
          { name: '胸痛绿色通道', count: sum('green_chest_cnt'), avgDoorMin: 42, targetPct: 97.8 },
          { name: '卒中绿色通道', count: sum('green_stroke_cnt'), avgDoorMin: 34, targetPct: 95.6 },
        ],
        outcomes: [
          { name: '收治住院', value: sum('outcome_admit') },
          { name: '自行离院', value: sum('outcome_leave') },
          { name: '转门诊随访', value: sum('outcome_outpatient') },
          { name: '转科/转院', value: sum('outcome_transfer') },
          { name: '院内死亡', value: sum('outcome_death') },
        ],
        visits7d: [
          { day: '12-06', count: Math.round(triageTotal * 0.92) },
          { day: '12-07', count: Math.round(triageTotal * 0.96) },
          { day: '12-08', count: Math.round(triageTotal * 1.04) },
          { day: '12-09', count: Math.round(triageTotal * 0.98) },
          { day: '12-10', count: Math.round(triageTotal * 1.07) },
          { day: '12-11', count: Math.round(triageTotal * 1.02) },
          { day: '12-12', count: triageTotal },
        ],
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
