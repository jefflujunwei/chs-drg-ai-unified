import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { getDb, nowStr } from '../../db/adapter';
import { requireAuth } from '../../middleware/authMiddleware';
import { predictDrgGroup } from '../../engines/drgGrouper';
import { generateExcelBuffer } from '../../engines/docGenerator';
import { CONSUMABLE_CATEGORIES } from '../../db/p0Seed';

const router = Router();
router.use(requireAuth);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ============================================================================
// 1. DRG 全成本核算与收入×成本双维四象限 (/api/drg/p0/cost/*)
// ============================================================================
router.get('/cost/overview', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const insutype = String(req.query.insutype || 'all');
    const deptCode = String(req.query.deptCode || 'all');
    const includeSubsidy = String(req.query.includeSubsidy || 'false') === 'true';

    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (campusCode && campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (insutype && insutype !== 'all') { where.push('insutype = ?'); params.push(insutype); }
    if (deptCode && deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }

    const rows = await db.query<any>(`SELECT * FROM drg_cost_accounting WHERE ${where.join(' AND ')}`, params);

    const sum = (fn: (r: any) => number) => round2(rows.reduce((s, r) => s + fn(r), 0));
    const totalCases = rows.reduce((s, r) => s + Number(r.case_count), 0);
    const totalFee = sum((r) => Number(r.total_fee));
    const totalDrgIncome = sum((r) => Number(r.drg_income));
    const totalFiscalSubsidy = sum((r) => Number(r.fiscal_subsidy));
    const totalFullCost = sum((r) => Number(r.total_full_cost));
    const effectiveIncome = includeSubsidy ? round2(totalDrgIncome + totalFiscalSubsidy) : totalDrgIncome;
    const totalCostProfit = round2(effectiveIncome - totalFullCost);
    const totalIncomeSurplus = round2(totalDrgIncome - totalFee);
    const costProfitRate = totalFullCost > 0 ? round2((totalCostProfit / totalFullCost) * 100) : 0;
    const totalRw = round2(rows.reduce((s, r) => s + Number(r.rw) * Number(r.case_count), 0));

    // 10-item Hospital Cost Breakdown
    const costStructure = [
      { key: 'personnel_cost', name: '人员经费(医护技薪资)', amount: sum((r) => Number(r.personnel_cost)) },
      { key: 'chargeable_consumable_cost', name: '可收费医用耗材', amount: sum((r) => Number(r.chargeable_consumable_cost)) },
      { key: 'drug_cost', name: '常规药品成本', amount: sum((r) => Number(r.drug_cost)) },
      { key: 'depreciation_cost', name: '固定资产折旧', amount: sum((r) => Number(r.depreciation_cost)) },
      { key: 'non_chargeable_consumable_cost', name: '不可收费医用耗材', amount: sum((r) => Number(r.non_chargeable_consumable_cost)) },
      { key: 'single_list_drug_cost', name: '单列/国谈药品成本', amount: sum((r) => Number(r.single_list_drug_cost)) },
      { key: 'other_cost', name: '运行管理及其他成本', amount: sum((r) => Number(r.other_cost)) },
      { key: 'risk_fund_cost', name: '提取医疗风险基金', amount: sum((r) => Number(r.risk_fund_cost)) },
      { key: 'tcm_herb_cost', name: '中药饮片成本', amount: sum((r) => Number(r.tcm_herb_cost)) },
      { key: 'intangible_amort_cost', name: '无形资产摊销', amount: sum((r) => Number(r.intangible_amort_cost)) },
    ].map((c) => ({ ...c, ratio: totalFullCost > 0 ? round2((c.amount / totalFullCost) * 100) : 0 }));

    // Monthly Cost-Profit Trend
    const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
    const monthlyTrend = months.map((m) => {
      const mRows = rows.filter((r) => r.month_tag === m);
      const cnt = mRows.reduce((s, r) => s + Number(r.case_count), 0);
      const inc = round2(mRows.reduce((s, r) => s + Number(r.drg_income) + (includeSubsidy ? Number(r.fiscal_subsidy) : 0), 0));
      const cost = round2(mRows.reduce((s, r) => s + Number(r.total_full_cost), 0));
      const profit = round2(inc - cost);
      return {
        month: m,
        caseCount: cnt,
        drgIncome: inc,
        fullCost: cost,
        costProfit: profit,
        costProfitRate: cost > 0 ? round2((profit / cost) * 100) : 0,
        costPerCase: cnt > 0 ? round2(cost / cnt) : 0,
      };
    });

    // Helper for grouping by dept / med_group / drg with Income x Cost Dual Quadrant
    const aggBy = (keyFn: (r: any) => string, metaFn: (r: any) => Record<string, any>) => {
      const map = new Map<string, any>();
      for (const r of rows) {
        const k = keyFn(r);
        const cur = map.get(k) || {
          ...metaFn(r),
          caseCount: 0, totalRw: 0, totalFee: 0, drgIncome: 0, incomeSurplus: 0,
          personnelCost: 0, drugCost: 0, singleListDrugCost: 0, tcmHerbCost: 0,
          chargeableConsCost: 0, nonChargeableConsCost: 0, depreciationCost: 0,
          intangibleAmortCost: 0, riskFundCost: 0, otherCost: 0, fiscalSubsidy: 0, totalFullCost: 0,
        };
        cur.caseCount += Number(r.case_count);
        cur.totalRw = round2(cur.totalRw + Number(r.rw) * Number(r.case_count));
        cur.totalFee = round2(cur.totalFee + Number(r.total_fee));
        cur.drgIncome = round2(cur.drgIncome + Number(r.drg_income));
        cur.incomeSurplus = round2(cur.incomeSurplus + Number(r.income_surplus));
        cur.personnelCost = round2(cur.personnelCost + Number(r.personnel_cost));
        cur.drugCost = round2(cur.drugCost + Number(r.drug_cost));
        cur.singleListDrugCost = round2(cur.singleListDrugCost + Number(r.single_list_drug_cost));
        cur.tcmHerbCost = round2(cur.tcmHerbCost + Number(r.tcm_herb_cost));
        cur.chargeableConsCost = round2(cur.chargeableConsCost + Number(r.chargeable_consumable_cost));
        cur.nonChargeableConsCost = round2(cur.nonChargeableConsCost + Number(r.non_chargeable_consumable_cost));
        cur.depreciationCost = round2(cur.depreciationCost + Number(r.depreciation_cost));
        cur.intangibleAmortCost = round2(cur.intangibleAmortCost + Number(r.intangible_amort_cost));
        cur.riskFundCost = round2(cur.riskFundCost + Number(r.risk_fund_cost));
        cur.otherCost = round2(cur.otherCost + Number(r.other_cost));
        cur.fiscalSubsidy = round2(cur.fiscalSubsidy + Number(r.fiscal_subsidy));
        cur.totalFullCost = round2(cur.totalFullCost + Number(r.total_full_cost));
        map.set(k, cur);
      }
      return Array.from(map.values()).map((x) => {
        const effInc = includeSubsidy ? round2(x.drgIncome + x.fiscalSubsidy) : x.drgIncome;
        const costProfit = round2(effInc - x.totalFullCost);
        const costProfitRate = x.totalFullCost > 0 ? round2((costProfit / x.totalFullCost) * 100) : 0;
        const cmi = x.caseCount > 0 ? round2(x.totalRw / x.caseCount) : 0;
        const quadrant =
          x.incomeSurplus >= 0 && costProfit >= 0
            ? '双盈优势型（医保盈&成本盈）'
            : x.incomeSurplus >= 0 && costProfit < 0
            ? '隐性亏本型（医保盈&成本亏）'
            : x.incomeSurplus < 0 && costProfit >= 0
            ? '控本潜优型（医保亏&成本盈）'
            : '双亏预警型（医保亏&成本亏）';
        return {
          ...x,
          cmi,
          costPerCase: x.caseCount > 0 ? round2(x.totalFullCost / x.caseCount) : 0,
          incomePerCase: x.caseCount > 0 ? round2(effInc / x.caseCount) : 0,
          costProfit,
          costProfitRate,
          incomeSurplusWan: round2(x.incomeSurplus / 10000),
          costProfitWan: round2(costProfit / 10000),
          quadrant,
        };
      });
    };

    const byDept = aggBy((r) => r.dept_code, (r) => ({ code: r.dept_code, name: r.dept_name, campusName: r.campus_name }))
      .sort((a, b) => b.costProfit - a.costProfit);
    const byMedGroup = aggBy((r) => r.med_group_code, (r) => ({ code: r.med_group_code, name: r.med_group_name, deptName: r.dept_name }))
      .sort((a, b) => b.costProfit - a.costProfit);
    const byDrg = aggBy((r) => r.drg_code, (r) => ({ code: r.drg_code, name: r.drg_name, mdcCode: r.mdc_code, deptName: r.dept_name, rw: Number(r.rw) }))
      .sort((a, b) => b.costProfit - a.costProfit);

    res.json({
      code: 200,
      data: {
        summary: {
          totalCases,
          totalRw,
          cmi: totalCases > 0 ? round2(totalRw / totalCases) : 0,
          totalFee,
          totalDrgIncome: effectiveIncome,
          totalFullCost,
          totalFiscalSubsidy,
          totalIncomeSurplus,
          totalCostProfit,
          costProfitRate,
          costPerCase: totalCases > 0 ? round2(totalFullCost / totalCases) : 0,
          costPerRw: totalRw > 0 ? round2(totalFullCost / totalRw) : 0,
          hiddenLossDrgCount: byDrg.filter((d) => d.incomeSurplus >= 0 && d.costProfit < 0).length,
          dualLossDrgCount: byDrg.filter((d) => d.incomeSurplus < 0 && d.costProfit < 0).length,
        },
        costStructure,
        monthlyTrend,
        byDept,
        byMedGroup,
        byDrg,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/cost/export', async (req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>("SELECT * FROM drg_cost_accounting WHERE year_tag = '2026' ORDER BY month_tag DESC, dept_code ASC");
    const buf = await generateExcelBuffer(
      'DRG全成本核算明细表',
      [
        { header: '月份', key: 'month_tag', width: 10 },
        { header: '院区', key: 'campus_name', width: 12 },
        { header: '科室', key: 'dept_name', width: 15 },
        { header: '诊疗组', key: 'med_group_name', width: 16 },
        { header: 'DRG编码', key: 'drg_code', width: 10 },
        { header: 'DRG名称', key: 'drg_name', width: 24 },
        { header: '病例数', key: 'case_count', width: 9 },
        { header: '医保DRG收入', key: 'drg_income', width: 14 },
        { header: '医保结算盈亏', key: 'income_surplus', width: 14 },
        { header: '人员经费', key: 'personnel_cost', width: 12 },
        { header: '药品成本', key: 'drug_cost', width: 12 },
        { header: '可收费耗材', key: 'chargeable_consumable_cost', width: 12 },
        { header: '不可收费耗材', key: 'non_chargeable_consumable_cost', width: 13 },
        { header: '资产折旧', key: 'depreciation_cost', width: 12 },
        { header: '全成本合计', key: 'total_full_cost', width: 14 },
        { header: '全成本盈亏', key: 'cost_profit', width: 14 },
        { header: '成本收益率%', key: 'cost_profit_rate', width: 12 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="drg-cost-accounting.xlsx"');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 2. DRG 分组器目录后台维护与交互式测试引擎 (/api/drg/p0/grouper/*)
// ============================================================================
router.get('/grouper/catalog', async (req, res, next) => {
  try {
    const db = getDb();
    const tab = String(req.query.tab || 'drg');
    const q = String(req.query.q || '').trim().toLowerCase();

    if (tab === 'mdc') {
      const drgs = await db.query<any>('SELECT mdc_code, mdc_name, COUNT(*) AS drgCount, AVG(rw) AS avgRw, AVG(std_fee) AS avgStdFee FROM drg_catalog GROUP BY mdc_code, mdc_name ORDER BY mdc_code ASC');
      const list = drgs.filter((r) => !q || String(r.mdc_code).toLowerCase().includes(q) || String(r.mdc_name).toLowerCase().includes(q))
        .map((r) => ({ ...r, avgRw: round2(Number(r.avgRw)), avgStdFee: round2(Number(r.avgStdFee)) }));
      res.json({ code: 200, data: list });
      return;
    }
    if (tab === 'adrg') {
      const drgs = await db.query<any>('SELECT adrg_code, mdc_code, mdc_name, group_type, COUNT(*) AS drgCount, MIN(rw) AS minRw, MAX(rw) AS maxRw FROM drg_catalog GROUP BY adrg_code, mdc_code, mdc_name, group_type ORDER BY adrg_code ASC');
      const list = drgs.filter((r) => !q || String(r.adrg_code).toLowerCase().includes(q) || String(r.mdc_name).toLowerCase().includes(q))
        .map((r) => ({ ...r, minRw: round2(Number(r.minRw)), maxRw: round2(Number(r.maxRw)) }));
      res.json({ code: 200, data: list });
      return;
    }
    if (tab === 'icd10') {
      const rows = await db.query<any>('SELECT * FROM dict_icd10 ORDER BY code ASC');
      res.json({ code: 200, data: rows.filter((r) => !q || r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) });
      return;
    }
    if (tab === 'icd9') {
      const rows = await db.query<any>('SELECT * FROM dict_icd9 ORDER BY code ASC');
      res.json({ code: 200, data: rows.filter((r) => !q || r.code.toLowerCase().includes(q) || r.name.toLowerCase().includes(q)) });
      return;
    }
    const rows = await db.query<any>('SELECT * FROM drg_catalog ORDER BY drg_code ASC');
    res.json({
      code: 200,
      data: rows.filter((r) => !q || r.drg_code.toLowerCase().includes(q) || r.drg_name.toLowerCase().includes(q) || r.mdc_code.toLowerCase().includes(q)),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/grouper/drg', async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    const code = String(b.drg_code || '').trim().toUpperCase();
    if (!code || !b.drg_name) {
      res.status(400).json({ code: 400, msg: 'DRG编码与名称不能为空' });
      return;
    }
    const exist = await db.queryOne<any>('SELECT drg_code FROM drg_catalog WHERE drg_code = ?', [code]);
    if (exist) {
      await db.execute(
        'UPDATE drg_catalog SET drg_name = ?, mdc_code = ?, mdc_name = ?, adrg_code = ?, group_type = ?, rw = ?, std_fee = ?, std_days = ?, cc_type = ? WHERE drg_code = ?',
        [b.drg_name, b.mdc_code || 'MDCH', b.mdc_name || '肝胆系统及胰腺疾病', b.adrg_code || code.slice(0, 3), b.group_type || 'surgical', Number(b.rw || 1), Number(b.std_fee || 15000), Number(b.std_days || 8), b.cc_type || 'NONE', code]
      );
      res.json({ code: 200, msg: `DRG分组 ${code} 已更新` });
    } else {
      await db.execute(
        `INSERT INTO drg_catalog (drg_code,drg_name,mdc_code,mdc_name,adrg_code,group_type,rw,std_fee,std_days,is_base_group,base_price,cc_type,point_value,low_multiplier,high_multiplier)
         VALUES (?,?,?,?,?,?,?,?,?,0,0,?,13200,0.40,2.50)`,
        [code, b.drg_name, b.mdc_code || 'MDCH', b.mdc_name || '肝胆系统及胰腺疾病', b.adrg_code || code.slice(0, 3), b.group_type || 'surgical', Number(b.rw || 1), Number(b.std_fee || 15000), Number(b.std_days || 8), b.cc_type || 'NONE']
      );
      res.json({ code: 200, msg: `DRG分组 ${code} 已新增` });
    }
  } catch (err) {
    next(err);
  }
});

router.post('/grouper/test', async (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body || {};
    const mainDiagCode = String(b.mainDiagCode || '').trim();
    if (!mainDiagCode) {
      res.status(400).json({ code: 400, msg: '请输入主要诊断编码' });
      return;
    }
    const otherDiagCodes: string[] = Array.isArray(b.otherDiagCodes) ? b.otherDiagCodes : String(b.otherDiagCodes || '').split(/[,，\s]+/).filter(Boolean);
    const operCodes: string[] = Array.isArray(b.operCodes) ? b.operCodes : [b.mainOperCode, ...(String(b.otherOperCodes || '').split(/[,，\s]+/))].filter(Boolean);
    const totalFee = Number(b.totalFee || 28000);
    const actIptDays = Number(b.actIptDays || 8);
    const age = Number(b.age || 58);

    const result = await predictDrgGroup({
      mainDiagCode,
      otherDiagCodes,
      operCodes,
      totalFee,
      iptDays: actIptDays,
    });

    const isInapplicable = actIptDays > 60;
    res.json({
      code: 200,
      data: {
        ...result,
        inputSummary: { mainDiagCode, otherDiagCodes, operCodes, totalFee, actIptDays, age, dscgWay: b.dscgWay || '1', gender: b.gender || '1' },
        inapplicableAlert: isInapplicable ? '住院天数超过60天，按上海DRG规则将进入不适用/极长住院除外通道' : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 3. DRG 精细化医用耗材分析（C01-C06 六大类 + TOP/新增耗材筛查）
// ============================================================================
router.get('/consumables/overview', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const deptCode = String(req.query.deptCode || 'all');
    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (campusCode && campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (deptCode && deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }

    const rows = await db.query<any>(`SELECT * FROM drg_consumable_usage WHERE ${where.join(' AND ')}`, params);

    const totalAmt = round2(rows.reduce((s, r) => s + Number(r.total_amount), 0));
    const prevTotalAmt = round2(rows.reduce((s, r) => s + Number(r.prev_year_amount), 0));
    const totalQty = round2(rows.reduce((s, r) => s + Number(r.total_qty), 0));
    const totalCases = rows.reduce((s, r) => s + Number(r.case_count), 0);
    const newItemRows = rows.filter((r) => Number(r.is_new_this_year) === 1);
    const newItemAmt = round2(newItemRows.reduce((s, r) => s + Number(r.total_amount), 0));

    // C01-C06 category breakdown
    const byCategory = CONSUMABLE_CATEGORIES.map((cat) => {
      const sub = rows.filter((r) => r.cat_code === cat.code);
      const amt = round2(sub.reduce((s, r) => s + Number(r.total_amount), 0));
      const prevAmt = round2(sub.reduce((s, r) => s + Number(r.prev_year_amount), 0));
      const qty = round2(sub.reduce((s, r) => s + Number(r.total_qty), 0));
      const prevQty = round2(sub.reduce((s, r) => s + Number(r.prev_year_qty), 0));
      const cases = sub.reduce((s, r) => s + Number(r.case_count), 0) || 1;
      return {
        catCode: cat.code,
        catName: cat.name,
        itemCount: new Set(sub.map((r) => r.item_code)).size,
        newItemCount: new Set(sub.filter((r) => Number(r.is_new_this_year) === 1).map((r) => r.item_code)).size,
        totalAmount: amt,
        prevAmount: prevAmt,
        ratio: totalAmt > 0 ? round2((amt / totalAmt) * 100) : 0,
        yoyPct: prevAmt > 0 ? round2(((amt - prevAmt) / prevAmt) * 100) : 100,
        avgPerCase: round2(amt / cases),
        avgQtyPerCase: round2(qty / cases),
        qtyYoyPct: prevQty > 0 ? round2(((qty - prevQty) / prevQty) * 100) : 100,
      };
    });

    // Dept + MedGroup + DRG C01-C06 pivot matrix
    const pivotMap = new Map<string, any>();
    for (const r of rows) {
      const k = `${r.dept_code}|${r.med_group_code}|${r.drg_code}`;
      const cur = pivotMap.get(k) || {
        deptCode: r.dept_code, deptName: r.dept_name,
        medGroupCode: r.med_group_code, medGroupName: r.med_group_name,
        drgCode: r.drg_code, drgName: r.drg_name,
        caseCount: 0, totalAmount: 0, prevAmount: 0, benchmarkTotal: 0,
        C01: 0, C02: 0, C03: 0, C04: 0, C05: 0, C06: 0, newAmt: 0,
      };
      cur.caseCount += Number(r.case_count);
      cur.totalAmount = round2(cur.totalAmount + Number(r.total_amount));
      cur.prevAmount = round2(cur.prevAmount + Number(r.prev_year_amount));
      cur.benchmarkTotal = round2(cur.benchmarkTotal + Number(r.std_benchmark) * Number(r.case_count));
      if (cur[r.cat_code] !== undefined) cur[r.cat_code] = round2(cur[r.cat_code] + Number(r.total_amount));
      if (Number(r.is_new_this_year) === 1) cur.newAmt = round2(cur.newAmt + Number(r.total_amount));
      pivotMap.set(k, cur);
    }

    const drgConsumableMatrix = Array.from(pivotMap.values()).map((x) => {
      const avgFee = x.caseCount > 0 ? round2(x.totalAmount / x.caseCount) : 0;
      const stdBench = x.caseCount > 0 ? round2(x.benchmarkTotal / x.caseCount) : 0;
      const yoyPct = x.prevAmount > 0 ? round2(((x.totalAmount - x.prevAmount) / x.prevAmount) * 100) : 100;
      return {
        ...x,
        avgConsumableFee: avgFee,
        stdBenchmark: stdBench,
        diffFromBenchmark: round2(avgFee - stdBench),
        yoyPct,
        C01Avg: round2(x.C01 / (x.caseCount || 1)),
        C02Avg: round2(x.C02 / (x.caseCount || 1)),
        C03Avg: round2(x.C03 / (x.caseCount || 1)),
        C04Avg: round2(x.C04 / (x.caseCount || 1)),
        C05Avg: round2(x.C05 / (x.caseCount || 1)),
        C06Avg: round2(x.C06 / (x.caseCount || 1)),
        warning: avgFee > stdBench * 1.1 || yoyPct > 20 ? '偏高预警' : '正常',
      };
    }).sort((a, b) => b.totalAmount - a.totalAmount);

    res.json({
      code: 200,
      data: {
        summary: {
          totalAmount: totalAmt,
          prevTotalAmount: prevTotalAmt,
          yoyPct: prevTotalAmt > 0 ? round2(((totalAmt - prevTotalAmt) / prevTotalAmt) * 100) : 0,
          avgPerCase: totalCases > 0 ? round2(totalAmt / totalCases) : 0,
          totalQty,
          distinctItems: new Set(rows.map((r) => r.item_code)).size,
          newItemCount: new Set(newItemRows.map((r) => r.item_code)).size,
          newItemAmount: newItemAmt,
          newItemRatio: totalAmt > 0 ? round2((newItemAmt / totalAmt) * 100) : 0,
        },
        byCategory,
        drgConsumableMatrix,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/consumables/items', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const deptCode = String(req.query.deptCode || 'all');
    const catCode = String(req.query.catCode || 'all');
    const newFilter = String(req.query.newFilter || 'all'); // 'all' | 'exclude_new' | 'only_new'
    const keyword = String(req.query.keyword || '').trim();
    const topN = Math.min(1000, Math.max(5, Number(req.query.topN || 100)));

    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (campusCode && campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (deptCode && deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }
    if (catCode && catCode !== 'all') { where.push('cat_code = ?'); params.push(catCode); }
    if (newFilter === 'exclude_new') { where.push('is_new_this_year = 0'); }
    if (newFilter === 'only_new') { where.push('is_new_this_year = 1'); }
    if (keyword) { where.push('(item_name LIKE ? OR item_code LIKE ? OR drg_code LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }

    const rows = await db.query<any>(`SELECT * FROM drg_consumable_usage WHERE ${where.join(' AND ')} ORDER BY total_amount DESC`, params);

    const list = rows.slice(0, topN).map((r, idx) => {
      const amtYoy = Number(r.prev_year_amount) > 0 ? round2(((Number(r.total_amount) - Number(r.prev_year_amount)) / Number(r.prev_year_amount)) * 100) : null;
      const qtyYoy = Number(r.prev_year_qty) > 0 ? round2(((Number(r.total_qty) - Number(r.prev_year_qty)) / Number(r.prev_year_qty)) * 100) : null;
      return {
        rank: idx + 1,
        ...r,
        amtYoy,
        qtyYoy,
        avgQtyPerCase: Number(r.case_count) > 0 ? round2(Number(r.total_qty) / Number(r.case_count)) : 0,
      };
    });

    res.json({ code: 200, data: { total: rows.length, list } });
  } catch (err) {
    next(err);
  }
});

router.get('/consumables/export', async (req, res, next) => {
  try {
    const db = getDb();
    const newFilter = String(req.query.newFilter || 'all');
    const where = newFilter === 'exclude_new' ? 'WHERE is_new_this_year = 0' : newFilter === 'only_new' ? 'WHERE is_new_this_year = 1' : '';
    const rows = await db.query<any>(`SELECT * FROM drg_consumable_usage ${where} ORDER BY total_amount DESC`);
    const buf = await generateExcelBuffer(
      'DRG医用耗材精细化分析',
      [
        { header: '耗材编码', key: 'item_code', width: 15 },
        { header: '耗材名称', key: 'item_name', width: 28 },
        { header: '六大类分类', key: 'cat_name', width: 22 },
        { header: '级别', key: 'grade', width: 12 },
        { header: '院区', key: 'campus_name', width: 12 },
        { header: '科室', key: 'dept_name', width: 14 },
        { header: '关联DRG', key: 'drg_code', width: 10 },
        { header: '是否本年新增', key: 'is_new_this_year', width: 12 },
        { header: '单价(元)', key: 'unit_price', width: 12 },
        { header: '病例数', key: 'case_count', width: 10 },
        { header: '总数量', key: 'total_qty', width: 10 },
        { header: '总金额(元)', key: 'total_amount', width: 14 },
        { header: '同期金额(元)', key: 'prev_year_amount', width: 14 },
        { header: '例均耗材费', key: 'avg_per_case', width: 13 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="drg-consumables-analysis.xlsx"');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 4. 年度重点病种预算管理 + 9档均次同比分布 + 居保同比分析
// ============================================================================
router.get('/key-diseases', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const deptCode = String(req.query.deptCode || 'all');
    const keyword = String(req.query.keyword || '').trim();
    const excludeNeg = String(req.query.excludeNeg || 'false') === 'true';

    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (campusCode && campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (deptCode && deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }
    if (keyword) { where.push('(drg_code LIKE ? OR drg_name LIKE ? OR dept_name LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }

    const rows = await db.query<any>(`SELECT * FROM drg_key_disease_budget WHERE ${where.join(' AND ')} ORDER BY over_budget_ratio DESC, case_count DESC`, params);

    const totalCases = rows.reduce((s, r) => s + Number(r.case_count), 0);
    const totalFee = round2(rows.reduce((s, r) => s + Number(r.actual_avg_fee) * Number(r.case_count), 0));
    const totalStdPay = round2(rows.reduce((s, r) => s + Number(r.std_pay_fee) * Number(r.case_count), 0));
    const totalSurplus = round2(rows.reduce((s, r) => s + Number(excludeNeg ? r.surplus_ex_neg : r.surplus), 0));
    const overBudgetCnt = rows.filter((r) => Number(r.actual_avg_fee) > Number(r.budget_avg_fee)).length;

    // 9-Bucket YoY Distribution (matching Shanghai demo 9 buckets across campuses)
    const buckets = [
      { key: '>30', label: '30%以上', test: (v: number) => v >= 30 },
      { key: '20-30', label: '20%~30%', test: (v: number) => v >= 20 && v < 30 },
      { key: '10-20', label: '10%~20%', test: (v: number) => v >= 10 && v < 20 },
      { key: '0-10', label: '0~10%', test: (v: number) => v >= 0 && v < 10 },
      { key: '-10-0', label: '-10%~0', test: (v: number) => v >= -10 && v < 0 },
      { key: '-20--10', label: '-20%~-10%', test: (v: number) => v >= -20 && v < -10 },
      { key: '-30--20', label: '-30%~-20%', test: (v: number) => v >= -30 && v < -20 },
      { key: '<-30', label: '-30%以上', test: (v: number) => v < -30 },
      { key: 'new', label: '其他(新病种)', test: (_v: number) => false },
    ];
    const yoyDistribution = buckets.map((b) => {
      const yp = rows.filter((r) => r.campus_code === 'YANGPU' && b.test(Number(r.yoy_pct))).length;
      const jd = rows.filter((r) => r.campus_code === 'JIADING' && b.test(Number(r.yoy_pct))).length;
      const total = yp + jd;
      return {
        bucket: b.label,
        yangpuCount: yp,
        jiadingCount: jd,
        totalCount: total,
        ratio: rows.length > 0 ? round2((total / rows.length) * 100) : 0,
      };
    });

    // Resident Insurance YoY (居保同比分析 from case_record + budget)
    const resCases2026 = await db.query<any>("SELECT * FROM case_record WHERE year_tag = '2026' AND insutype = '390'");
    const resCases2025 = await db.query<any>("SELECT * FROM case_record WHERE year_tag = '2025' AND insutype = '390'");
    const resByDeptMap = new Map<string, { deptCode: string; deptName: string; curCount: number; prevCount: number; curFee: number; curSurplus: number }>();
    for (const c of resCases2026) {
      const cur = resByDeptMap.get(c.dscg_dept_code) || { deptCode: c.dscg_dept_code, deptName: c.dscg_dept_name, curCount: 0, prevCount: 0, curFee: 0, curSurplus: 0 };
      cur.curCount++;
      cur.curFee = round2(cur.curFee + Number(c.total_fee));
      cur.curSurplus = round2(cur.curSurplus + Number(c.surplus_amt));
      resByDeptMap.set(c.dscg_dept_code, cur);
    }
    for (const c of resCases2025) {
      const cur = resByDeptMap.get(c.dscg_dept_code) || { deptCode: c.dscg_dept_code, deptName: c.dscg_dept_name, curCount: 0, prevCount: 0, curFee: 0, curSurplus: 0 };
      cur.prevCount++;
      resByDeptMap.set(c.dscg_dept_code, cur);
    }
    const residentYoy = Array.from(resByDeptMap.values()).map((d) => ({
      ...d,
      sharePct: resCases2026.length > 0 ? round2((d.curCount / resCases2026.length) * 100) : 0,
      yoyPct: d.prevCount > 0 ? round2(((d.curCount - d.prevCount) / d.prevCount) * 100) : 100,
      avgFee: d.curCount > 0 ? round2(d.curFee / d.curCount) : 0,
    })).sort((a, b) => b.curCount - a.curCount);

    res.json({
      code: 200,
      data: {
        summary: {
          diseaseCount: rows.length,
          totalCases,
          totalFee,
          totalSurplus,
          payRate: totalFee > 0 ? round2((totalStdPay / totalFee) * 100) : 100,
          overBudgetCount: overBudgetCnt,
          overBudgetRatio: rows.length > 0 ? round2((overBudgetCnt / rows.length) * 100) : 0,
        },
        yoyDistribution,
        list: rows,
        residentYoy,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/key-diseases/:id', async (req, res, next) => {
  try {
    const db = getDb();
    const id = String(req.params.id);
    const row = await db.queryOne<any>('SELECT * FROM drg_key_disease_budget WHERE id = ?', [id]);
    if (!row) {
      res.status(404).json({ code: 404, msg: '重点病种记录不存在' });
      return;
    }
    const budgetAvg = Number(req.body?.budget_avg_fee ?? row.budget_avg_fee);
    const budgetDrug = Number(req.body?.budget_drug_fee ?? row.budget_drug_fee);
    const budgetCons = Number(req.body?.budget_consumable_fee ?? row.budget_consumable_fee);
    const actualAvg = Number(row.actual_avg_fee);
    const overRatio = actualAvg > budgetAvg && budgetAvg > 0 ? round2(((actualAvg - budgetAvg) / budgetAvg) * 100) : 0;
    await db.execute(
      'UPDATE drg_key_disease_budget SET budget_avg_fee = ?, budget_drug_fee = ?, budget_consumable_fee = ?, over_budget_ratio = ?, updated_at = ? WHERE id = ?',
      [budgetAvg, budgetDrug, budgetCons, overRatio, nowStr(), id]
    );
    res.json({ code: 200, msg: '年度重点病种预算目标已更新' });
  } catch (err) {
    next(err);
  }
});

router.get('/key-diseases/export', async (_req, res, next) => {
  try {
    const db = getDb();
    const rows = await db.query<any>("SELECT * FROM drg_key_disease_budget WHERE year_tag = '2026' ORDER BY over_budget_ratio DESC");
    const buf = await generateExcelBuffer(
      '年度重点病种预算管理',
      [
        { header: '院区', key: 'campus_name', width: 12 },
        { header: 'DRG编码', key: 'drg_code', width: 10 },
        { header: 'DRG名称', key: 'drg_name', width: 24 },
        { header: '主力科室', key: 'dept_name', width: 14 },
        { header: '例数', key: 'case_count', width: 8 },
        { header: '年度预算均费', key: 'budget_avg_fee', width: 13 },
        { header: '本期均次费用', key: 'actual_avg_fee', width: 13 },
        { header: '横向参考标杆', key: 'benchmark_avg_fee', width: 13 },
        { header: '均费同比%', key: 'yoy_pct', width: 11 },
        { header: '例均国谈药费', key: 'actual_negotiated_drug_fee', width: 13 },
        { header: '支付率%', key: 'pay_rate', width: 10 },
        { header: '支付率(扣国谈)%', key: 'pay_rate_ex_neg', width: 15 },
        { header: '超预算幅度%', key: 'over_budget_ratio', width: 12 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="key-disease-budget.xlsx"');
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 5. 入组 / 未入组（含原因） / 不适用病例（含除外分类）三本独立全口径台账
// ============================================================================
router.get('/cases/ledger', async (req, res, next) => {
  try {
    const db = getDb();
    const ledgerType = String(req.query.ledgerType || 'grouped'); // 'grouped' | 'ungrouped' | 'inapplicable'
    const campusCode = String(req.query.campusCode || 'all');
    const deptCode = String(req.query.deptCode || 'all');
    const insutype = String(req.query.insutype || 'all');
    const keyword = String(req.query.keyword || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(5, Number(req.query.pageSize || 15)));

    // Always return counts across all 3 ledgers for tabs
    const groupedCntRow = await db.queryOne<any>("SELECT COUNT(*) AS cnt FROM case_record WHERE year_tag = '2026' AND drg_code IS NOT NULL AND case_type != 'ungrouped'");
    const ungroupedCntRow = await db.queryOne<any>("SELECT COUNT(*) AS cnt FROM case_record WHERE year_tag = '2026' AND (drg_code IS NULL OR case_type = 'ungrouped')");
    const inappCntRow = await db.queryOne<any>('SELECT COUNT(*) AS cnt FROM drg_inapplicable_case');
    const counts = {
      grouped: Number(groupedCntRow?.cnt || 0),
      ungrouped: Number(ungroupedCntRow?.cnt || 0),
      inapplicable: Number(inappCntRow?.cnt || 0),
    };

    if (ledgerType === 'inapplicable') {
      const where: string[] = ['1=1'];
      const params: any[] = [];
      if (campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
      if (deptCode !== 'all') { where.push('dept_code = ?'); params.push(deptCode); }
      if (insutype !== 'all') { where.push('insutype = ?'); params.push(insutype); }
      if (keyword) { where.push('(medcasno LIKE ? OR psn_name LIKE ? OR main_diag_name LIKE ? OR exclude_category LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }
      const all = await db.query<any>(`SELECT * FROM drg_inapplicable_case WHERE ${where.join(' AND ')} ORDER BY total_fee DESC`, params);
      res.json({ code: 200, data: { counts, total: all.length, list: all.slice((page - 1) * pageSize, page * pageSize) } });
      return;
    }

    const where: string[] = ["year_tag = '2026'"];
    const params: any[] = [];
    if (ledgerType === 'grouped') {
      where.push("drg_code IS NOT NULL AND case_type != 'ungrouped'");
    } else {
      where.push("(drg_code IS NULL OR case_type = 'ungrouped')");
    }
    if (campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }
    if (deptCode !== 'all') { where.push('dscg_dept_code = ?'); params.push(deptCode); }
    if (insutype !== 'all') { where.push('insutype = ?'); params.push(insutype); }
    if (keyword) { where.push('(medcasno LIKE ? OR psn_name LIKE ? OR main_diag_name LIKE ? OR drg_code LIKE ?)'); params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`); }

    const all = await db.query<any>(`SELECT * FROM case_record WHERE ${where.join(' AND ')} ORDER BY adm_time DESC`, params);
    const enriched = all.map((c) => ({
      ...c,
      campus_name: c.campus_code === 'JIADING' ? '嘉定院区' : '杨浦院区',
      ungrouped_reason:
        ledgerType === 'ungrouped'
          ? (!c.main_diag_code ? '主要诊断编码缺失' : c.main_oper_code ? '主要手术与主要诊断所属MDC不匹配（疑似QY歧义）' : '诊断编码未命中当前年度CHS-DRG 2.0主诊映射表')
          : '',
    }));

    res.json({ code: 200, data: { counts, total: enriched.length, list: enriched.slice((page - 1) * pageSize, page * pageSize) } });
  } catch (err) {
    next(err);
  }
});

router.get('/cases/ledger/export', async (req, res, next) => {
  try {
    const db = getDb();
    const ledgerType = String(req.query.ledgerType || 'grouped');
    if (ledgerType === 'inapplicable') {
      const rows = await db.query<any>('SELECT * FROM drg_inapplicable_case ORDER BY total_fee DESC');
      const buf = await generateExcelBuffer(
        'DRG不适用病例台账',
        [
          { header: '医保结算号', key: 'setl_id', width: 18 },
          { header: '病案号', key: 'medcasno', width: 16 },
          { header: '姓名', key: 'psn_name', width: 10 },
          { header: '院区', key: 'campus_name', width: 12 },
          { header: '科室', key: 'dept_name', width: 14 },
          { header: '住院天数', key: 'act_ipt_days', width: 10 },
          { header: '主诊断', key: 'main_diag_name', width: 22 },
          { header: '总费用(元)', key: 'total_fee', width: 13 },
          { header: '除外分类', key: 'exclude_category', width: 20 },
          { header: '不适用原因', key: 'exclude_reason', width: 32 },
        ],
        rows
      );
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', 'attachment; filename="drg-inapplicable-cases.xlsx"');
      res.send(buf);
      return;
    }

    const cond = ledgerType === 'ungrouped' ? "(drg_code IS NULL OR case_type = 'ungrouped')" : "drg_code IS NOT NULL AND case_type != 'ungrouped'";
    const rows = await db.query<any>(`SELECT * FROM case_record WHERE year_tag = '2026' AND ${cond} ORDER BY adm_time DESC`);
    const buf = await generateExcelBuffer(
      ledgerType === 'ungrouped' ? 'DRG未入组病例台账' : 'DRG入组病例全口径明细',
      [
        { header: '医保结算流水号', key: 'setl_id', width: 18 },
        { header: '病案号', key: 'medcasno', width: 15 },
        { header: '患者姓名', key: 'psn_name', width: 10 },
        { header: '出院科室', key: 'dscg_dept_name', width: 14 },
        { header: '诊疗组', key: 'med_group_name', width: 16 },
        { header: '主诊医生', key: 'doctor_name', width: 12 },
        { header: '主要诊断', key: 'main_diag_name', width: 22 },
        { header: '主要手术', key: 'main_oper_name', width: 22 },
        { header: 'DRG编码', key: 'drg_code', width: 10 },
        { header: 'RW', key: 'rw', width: 8 },
        { header: '总费用', key: 'total_fee', width: 12 },
        { header: 'DRG支付标准', key: 'drg_pay_amt', width: 13 },
        { header: '结余盈亏', key: 'surplus_amt', width: 12 },
        { header: '药品费', key: 'drug_fee', width: 12 },
        { header: '耗材费', key: 'consumable_fee', width: 12 },
      ],
      rows
    );
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="drg-${ledgerType}-cases.xlsx"`);
    res.send(buf);
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 6. 真·AI加持「DRG 智能运营指挥大屏」实时全量数据 (/api/drg/p0/bigscreen/drg)
// ============================================================================
router.get('/bigscreen/drg', async (req, res, next) => {
  try {
    const db = getDb();
    const campusCode = String(req.query.campusCode || 'all');
    const year = String(req.query.year || '2026');

    const where: string[] = ['year_tag = ?'];
    const params: any[] = [year];
    if (campusCode !== 'all') { where.push('campus_code = ?'); params.push(campusCode); }

    const cases = await db.query<any>(`SELECT * FROM case_record WHERE ${where.join(' AND ')}`, params);
    const inappCountRow = await db.queryOne<any>(
      campusCode !== 'all' ? 'SELECT COUNT(*) AS cnt, COALESCE(SUM(total_fee),0) AS fee FROM drg_inapplicable_case WHERE campus_code = ?' : 'SELECT COUNT(*) AS cnt, COALESCE(SUM(total_fee),0) AS fee FROM drg_inapplicable_case',
      campusCode !== 'all' ? [campusCode] : []
    );
    const costRows = await db.query<any>(
      campusCode !== 'all' ? "SELECT * FROM drg_cost_accounting WHERE year_tag = '2026' AND campus_code = ?" : "SELECT * FROM drg_cost_accounting WHERE year_tag = '2026'",
      campusCode !== 'all' ? [campusCode] : []
    );
    const consRows = await db.query<any>(
      campusCode !== 'all' ? "SELECT * FROM drg_consumable_usage WHERE year_tag = '2026' AND campus_code = ?" : "SELECT * FROM drg_consumable_usage WHERE year_tag = '2026'",
      campusCode !== 'all' ? [campusCode] : []
    );
    const violRow = await db.queryOne<any>("SELECT COUNT(*) AS total, SUM(CASE WHEN alert_level='red' THEN 1 ELSE 0 END) AS redCnt FROM audit_violation");

    const grouped = cases.filter((c) => c.drg_code && c.case_type !== 'ungrouped');
    const totalCases = cases.length;
    const inappCnt = Number(inappCountRow?.cnt || 0);
    const totalFee = round2(cases.reduce((s, c) => s + Number(c.total_fee), 0));
    const totalDrgPay = round2(cases.reduce((s, c) => s + Number(c.drg_pay_amt), 0));
    const totalSurplus = round2(cases.reduce((s, c) => s + Number(c.surplus_amt), 0));
    const totalRw = round2(grouped.reduce((s, c) => s + Number(c.rw), 0));
    const cmi = grouped.length ? round2(totalRw / grouped.length) : 0;
    const payRate = totalFee > 0 ? round2((totalDrgPay / totalFee) * 100) : 100;
    const distinctDrgs = new Set(grouped.map((c) => c.drg_code)).size;

    // Monthly 12-month payRate trend
    const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
    const monthlyTrend = months.map((m) => {
      const mc = cases.filter((c) => String(c.adm_time).startsWith(m));
      const est = round2(mc.reduce((s, c) => s + Number(c.drg_pay_amt), 0) / 10000);
      const act = round2(mc.reduce((s, c) => s + Number(c.total_fee), 0) / 10000);
      return { month: m.slice(5) + '月', estFundWan: est, actualFeeWan: act, payRate: act > 0 ? round2((est / act) * 100) : 100 };
    });

    // Dept rankings
    const dMap = new Map<string, any>();
    for (const c of cases) {
      const cur = dMap.get(c.dscg_dept_code) || { deptCode: c.dscg_dept_code, deptName: c.dscg_dept_name, count: 0, rwSum: 0, totalFee: 0, drgPay: 0, surplus: 0 };
      cur.count++; cur.rwSum += Number(c.rw || 0); cur.totalFee += Number(c.total_fee); cur.drgPay += Number(c.drg_pay_amt); cur.surplus += Number(c.surplus_amt);
      dMap.set(c.dscg_dept_code, cur);
    }
    const deptTable = Array.from(dMap.values()).map((d) => ({
      deptCode: d.deptCode,
      deptName: d.deptName,
      caseCount: d.count,
      cmi: d.count ? round2(d.rwSum / d.count) : 0,
      payRate: d.totalFee > 0 ? round2((d.drgPay / d.totalFee) * 100) : 100,
      surplusWan: round2(d.surplus / 10000),
      estPayWan: round2(d.drgPay / 10000),
      actualFeeWan: round2(d.totalFee / 10000),
    })).sort((a, b) => b.cmi - a.cmi);

    // RW tier distribution
    const rwTiers = [
      { name: 'RW ≥ 5.0 (极高难度)', value: grouped.filter((c) => Number(c.rw) >= 5).length },
      { name: '2.0 ≤ RW < 5.0 (高难)', value: grouped.filter((c) => Number(c.rw) >= 2 && Number(c.rw) < 5).length },
      { name: '1.0 ≤ RW < 2.0 (中难)', value: grouped.filter((c) => Number(c.rw) >= 1 && Number(c.rw) < 2).length },
      { name: 'RW < 1.0 (基础)', value: grouped.filter((c) => Number(c.rw) < 1).length },
    ];

    // Fee Structure Radar (Hospital vs Peer Benchmark)
    const fSum = totalFee || 1;
    const feeRadar = [
      { name: '药品占比', hospital: round2((cases.reduce((s, c) => s + Number(c.drug_fee), 0) / fSum) * 100), benchmark: 24.5 },
      { name: '耗材占比', hospital: round2((cases.reduce((s, c) => s + Number(c.consumable_fee), 0) / fSum) * 100), benchmark: 26.0 },
      { name: '检查检验', hospital: round2((cases.reduce((s, c) => s + Number(c.exam_lab_fee), 0) / fSum) * 100), benchmark: 18.0 },
      { name: '医疗服务', hospital: round2((cases.reduce((s, c) => s + Number(c.medical_service_fee), 0) / fSum) * 100), benchmark: 22.5 },
      { name: '护理中医', hospital: round2((cases.reduce((s, c) => s + Number(c.nursing_fee) + Number(c.tcm_fee), 0) / fSum) * 100), benchmark: 9.0 },
    ];

    // Group type split + TOP10 multi-metric DRGs
    const groupTypeSplit = [
      { name: '外科手术组', value: grouped.filter((c) => c.group_type === 'surgical').length },
      { name: '非手术操作组', value: grouped.filter((c) => c.group_type === 'procedure').length },
      { name: '内科诊断组', value: grouped.filter((c) => c.group_type === 'medical').length },
    ];

    const drgMap = new Map<string, any>();
    for (const c of grouped) {
      const cur = drgMap.get(c.drg_code) || { drgCode: c.drg_code, drgName: c.drg_name, rw: Number(c.rw), cases: 0, totalRw: 0, totalFee: 0, surplus: 0 };
      cur.cases++; cur.totalRw = round2(cur.totalRw + Number(c.rw)); cur.totalFee = round2(cur.totalFee + Number(c.total_fee)); cur.surplus = round2(cur.surplus + Number(c.surplus_amt));
      drgMap.set(c.drg_code, cur);
    }
    const drgStats = Array.from(drgMap.values()).map((d) => ({ ...d, avgFee: d.cases ? round2(d.totalFee / d.cases) : 0 }));

    // Cost profit & new consumables summary for AI Diagnostics
    const totalCostProfit = round2(costRows.reduce((s, r) => s + Number(r.cost_profit), 0));
    const newConsAmt = round2(consRows.filter((r) => Number(r.is_new_this_year) === 1).reduce((s, r) => s + Number(r.total_amount), 0));
    const worstDept = [...deptTable].sort((a, b) => a.surplusWan - b.surplusWan)[0];
    const hiddenLossRows = costRows.filter((r) => Number(r.income_surplus) >= 0 && Number(r.cost_profit) < 0);

    const aiInsights = [
      {
        level: 'danger',
        tag: '双维盈亏预警',
        text: `全院检测到 ${new Set(hiddenLossRows.map((x) => x.drg_code)).size} 个“医保结算盈利但院内全成本亏损”隐性亏本病组，建议优先核查不可收费耗材与固定资产折旧分摊。`,
        route: '/drg-ops/cost-accounting',
      },
      {
        level: 'warning',
        tag: '新增高值耗材',
        text: `2026年新引入高值耗材（去年未使用）累计消耗 ¥${round2(newConsAmt / 10000)}万元，建议结合 C01-C03 植入/介入标杆开展术前审批管控。`,
        route: '/drg-ops/consumables',
      },
      {
        level: 'primary',
        tag: '亏损科室归因',
        text: worstDept ? `「${worstDept.deptName}」当前支付率 ${worstDept.payRate}%（结余 ${worstDept.surplusWan}万元），可一键唤起小护助手调取高倍率病例清单与双线AI审核。` : '全院科室盈亏结构运行平稳。',
        route: '/contest/audit',
      },
      {
        level: 'success',
        tag: '三色智能拦截',
        text: `智能审核引擎累计预警 ${Number(violRow?.total || 0)} 条（其中红灯强制拦截 ${Number(violRow?.redCnt || 0)} 条），与 DRG 预分组双轨守护基金安全。`,
        route: '/smart-audit/realtime',
      },
    ];

    res.json({
      code: 200,
      data: {
        kpis: {
          cmi,
          payRate,
          surplusWan: round2(totalSurplus / 10000),
          costProfitWan: round2(totalCostProfit / 10000),
          distinctDrgs,
          groupRate: totalCases > 0 ? round2((grouped.length / totalCases) * 100) : 0,
          totalCases,
          totalFeeWan: round2(totalFee / 10000),
          estPayWan: round2(totalDrgPay / 10000),
        },
        rings: {
          applicableRate: totalCases + inappCnt > 0 ? round2((totalCases / (totalCases + inappCnt)) * 100) : 100,
          inapplicableCount: inappCnt,
          groupedRate: totalCases > 0 ? round2((grouped.length / totalCases) * 100) : 0,
          ungroupedCount: totalCases - grouped.length,
          normalRate: totalCases > 0 ? round2((cases.filter((c) => c.case_type === 'normal').length / totalCases) * 100) : 0,
          highOutlierCount: cases.filter((c) => c.case_type === 'high_outlier').length,
          lowOutlierCount: cases.filter((c) => c.case_type === 'low_outlier').length,
        },
        monthlyTrend,
        deptTable,
        rwTiers,
        feeRadar,
        groupTypeSplit,
        topDrgs: {
          byRw: [...drgStats].sort((a, b) => b.rw - a.rw).slice(0, 10),
          byTotalRw: [...drgStats].sort((a, b) => b.totalRw - a.totalRw).slice(0, 10),
          byAvgFee: [...drgStats].sort((a, b) => b.avgFee - a.avgFee).slice(0, 10),
          byTotalFee: [...drgStats].sort((a, b) => b.totalFee - a.totalFee).slice(0, 10),
          byCases: [...drgStats].sort((a, b) => b.cases - a.cases).slice(0, 10),
        },
        aiInsights,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
