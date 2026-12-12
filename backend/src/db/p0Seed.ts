import { DbAdapter, nowStr } from './adapter';
import { ensureP0Schema } from './p0Schema';
import { SEED_DEPTS, SEED_DRG_CATALOG, SEED_MED_GROUPS } from './seedCatalogs';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function createRng(seed = 20261212) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const CONSUMABLE_CATEGORIES = [
  { code: 'C01', name: 'C01 手术器械材料' },
  { code: 'C02', name: 'C02 植入材料和人工器官' },
  { code: 'C03', name: 'C03 介入器械材料' },
  { code: 'C04', name: 'C04 医用材料及高分子生物材料' },
  { code: 'C05', name: 'C05 口腔及专科材料' },
  { code: 'C06', name: 'C06 其他一次性医疗器械' },
];

const CONSUMABLE_ITEMS = [
  { code: 'HC-C01-001', name: '一次性腔镜直线切割吻合器及钉匣', cat: 'C01', spec: '60mm蓝钉', grade: '高值耗材', price: 3280, dept: 'D01', drg: 'HB11', isNew: 0 },
  { code: 'HC-C01-002', name: '超声高频外科集成手术刀头', cat: 'C01', spec: '36cm剪式', grade: '高值耗材', price: 4150, dept: 'D02', drg: 'HB13', isNew: 0 },
  { code: 'HC-C01-003', name: '达芬奇机器人微创专用抓钳(2026新引入)', cat: 'C01', spec: '8mm单极', grade: '高值耗材', price: 6800, dept: 'D01', drg: 'HB11', isNew: 1 },
  { code: 'HC-C02-001', name: '后稳定型人工膝关节假体系统', cat: 'C02', spec: '钛合金+高交联聚乙烯', grade: '高值植入', price: 6420, dept: 'D07', drg: 'IB13', isNew: 0 },
  { code: 'HC-C02-002', name: '生物型人工全髋关节陶瓷内衬', cat: 'C02', spec: '36mm第四代陶对陶', grade: '高值植入', price: 7850, dept: 'D07', drg: 'IB15', isNew: 0 },
  { code: 'HC-C02-003', name: '3D打印多孔钽金属椎间融合器(2026新引入)', cat: 'C02', spec: 'TLIF-10mm', grade: '高值植入', price: 9600, dept: 'D07', drg: 'IB25', isNew: 1 },
  { code: 'HC-C02-004', name: '可降解镁合金胆道内支架(2026新引入)', cat: 'C02', spec: '8Fr×7cm', grade: '高值植入', price: 4320, dept: 'D03', drg: 'HC13', isNew: 1 },
  { code: 'HC-C03-001', name: '载药洗脱栓塞微球(DEB-TACE)', cat: 'C03', spec: '100-300μm/瓶', grade: '高值介入', price: 4860, dept: 'D04', drg: 'HB23', isNew: 0 },
  { code: 'HC-C03-002', name: '药物洗脱冠状动脉支架系统(集采)', cat: 'C03', spec: '3.0×24mm', grade: '集采介入', price: 790, dept: 'D09', drg: 'FM11', isNew: 0 },
  { code: 'HC-C03-003', name: '脉冲电场房颤消融导管(2026新引入)', cat: 'C03', spec: 'PFA-12极', grade: '高值介入', price: 14800, dept: 'D09', drg: 'FU13', isNew: 1 },
  { code: 'HC-C03-004', name: '超滑微导管及微导丝联合套装', cat: 'C03', spec: '2.4Fr/130cm', grade: '高值介入', price: 2450, dept: 'D04', drg: 'HB25', isNew: 0 },
  { code: 'HC-C03-005', name: '经皮胆道取石网篮及扩张球囊', cat: 'C03', spec: '12mm×4cm', grade: '高值介入', price: 1860, dept: 'D03', drg: 'HC29', isNew: 0 },
  { code: 'HC-C04-001', name: '可吸收生物止血流体明胶', cat: 'C04', spec: '8ml/支', grade: '生物材料', price: 1620, dept: 'D01', drg: 'HB15', isNew: 0 },
  { code: 'HC-C04-002', name: '中空纤维高通量血液透析器', cat: 'C04', spec: '1.8㎡聚砜膜', grade: '常规耗材', price: 195, dept: 'D08', drg: 'LL19', isNew: 0 },
  { code: 'HC-C04-003', name: '纳米银抗菌防粘连生物膜(2026新引入)', cat: 'C04', spec: '10×15cm', grade: '生物材料', price: 2180, dept: 'D02', drg: 'HB11', isNew: 1 },
  { code: 'HC-C05-001', name: '颅颌面微钛板及内固定螺钉套装', cat: 'C05', spec: '1.5mm L型', grade: '专科材料', price: 2680, dept: 'D07', drg: 'IB25', isNew: 0 },
  { code: 'HC-C05-002', name: '口腔/咽喉部防返流复合凝胶敷料', cat: 'C05', spec: '20g/支', grade: '专科材料', price: 340, dept: 'D05', drg: 'GJ11', isNew: 0 },
  { code: 'HC-C06-001', name: '一次性使用中心静脉穿刺置管包(三腔)', cat: 'C06', spec: '7Fr×20cm', grade: '常规耗材', price: 285, dept: 'D10', drg: 'TT11', isNew: 0 },
  { code: 'HC-C06-002', name: '呼吸机加热湿化一次性管路套装', cat: 'C06', spec: '成人双加热', grade: '常规耗材', price: 310, dept: 'D10', drg: 'EJ11', isNew: 0 },
  { code: 'HC-C06-003', name: '内镜下一次性高频电圈套器与钛夹', cat: 'C06', spec: '25mm可旋转', grade: '常规耗材', price: 460, dept: 'D05', drg: 'HJ13', isNew: 0 },
  { code: 'HC-C06-004', name: '无针正压密闭输液港蝶翼针', cat: 'C06', spec: '20G/25mm', grade: '常规耗材', price: 118, dept: 'D06', drg: 'RW16', isNew: 0 },
];

export async function seedP0Database(db: DbAdapter, force = false): Promise<void> {
  await ensureP0Schema(db);
  const existing = await db.queryOne<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM drg_cost_accounting');
  if (!force && existing && Number(existing.cnt) > 0) {
    return;
  }

  const rng = createRng(20261212);
  const now = nowStr();

  await db.transaction(async () => {
    if (force) {
      for (const t of ['drg_cost_accounting', 'drg_consumable_usage', 'drg_key_disease_budget', 'drg_inapplicable_case', 'setl_collect_rule']) {
        await db.execute(`DELETE FROM ${t}`);
      }
    }

    const deptMap = new Map(SEED_DEPTS.map((d) => [d.code, d]));
    const drgMap = new Map(SEED_DRG_CATALOG.map((g) => [g.drg_code, g]));
    const mgByDept = new Map<string, typeof SEED_MED_GROUPS>();
    for (const mg of SEED_MED_GROUPS) {
      const arr = mgByDept.get(mg.dept_code) || [];
      arr.push(mg);
      mgByDept.set(mg.dept_code, arr);
    }

    // 1. Seed DRG Cost Accounting (12 months x 14 key dept-DRG pairs = 168 records across YANGPU & JIADING, 310 & 390)
    const pairs: Array<{ dept: string; drg: string; costFactor: number; incomeFactor: number }> = [
      // 双盈优势型 (医保盈 + 成本盈)
      { dept: 'D01', drg: 'HB11', costFactor: 0.84, incomeFactor: 1.08 },
      { dept: 'D02', drg: 'HB13', costFactor: 0.88, incomeFactor: 1.06 },
      { dept: 'D03', drg: 'HC29', costFactor: 0.82, incomeFactor: 1.11 },
      { dept: 'D09', drg: 'FM11', costFactor: 0.85, incomeFactor: 1.07 },
      // 医保盈但成本亏 (隐藏成本陷阱：需严控不可收费耗材/人力折旧)
      { dept: 'D01', drg: 'HB15', costFactor: 1.09, incomeFactor: 1.05 },
      { dept: 'D07', drg: 'IB13', costFactor: 1.12, incomeFactor: 1.04 },
      { dept: 'D04', drg: 'HB23', costFactor: 1.07, incomeFactor: 1.03 },
      // 医保亏但成本盈 (医保定额偏紧但院内控本好，可申诉/特例单议)
      { dept: 'D03', drg: 'HC13', costFactor: 0.89, incomeFactor: 0.94 },
      { dept: 'D06', drg: 'RW16', costFactor: 0.91, incomeFactor: 0.95 },
      { dept: 'D08', drg: 'LL19', costFactor: 0.90, incomeFactor: 0.93 },
      // 双亏预警型 (医保亏 + 成本亏：重点整顿)
      { dept: 'D10', drg: 'TT11', costFactor: 1.19, incomeFactor: 0.88 },
      { dept: 'D07', drg: 'IB25', costFactor: 1.14, incomeFactor: 0.91 },
      { dept: 'D05', drg: 'HJ11', costFactor: 1.08, incomeFactor: 0.94 },
      { dept: 'D09', drg: 'FU13', costFactor: 1.11, incomeFactor: 0.92 },
    ];

    let costSeq = 1;
    for (let m = 1; m <= 12; m++) {
      const monthTag = `2026-${String(m).padStart(2, '0')}`;
      for (const p of pairs) {
        const dept = deptMap.get(p.dept) || SEED_DEPTS[0];
        const drg = drgMap.get(p.drg) || SEED_DRG_CATALOG[0];
        const mgs = mgByDept.get(p.dept) || [SEED_MED_GROUPS[0]];
        const mg = mgs[(m + costSeq) % mgs.length];
        const campusCode = dept.campus_code;
        const campusName = campusCode === 'JIADING' ? '嘉定院区' : '杨浦院区';
        const insutype = (m + costSeq) % 4 === 0 ? '390' : '310';
        const caseCount = 4 + Math.floor(rng() * 9);
        const stdFee = Number(drg.std_fee);
        const totalFee = round2(caseCount * stdFee * (0.94 + rng() * 0.14));
        const drgIncome = round2(totalFee * (p.incomeFactor + (rng() - 0.5) * 0.04));
        const incomeSurplus = round2(drgIncome - totalFee);

        // Full hospital cost accounting breakdown (40+ items condensed into 10 standard accounting categories)
        const baseCost = drgIncome * (p.costFactor + (rng() - 0.5) * 0.04);
        const personnelCost = round2(baseCost * (0.28 + rng() * 0.05));
        const drugCost = round2(baseCost * (0.17 + rng() * 0.04));
        const singleListDrugCost = round2(baseCost * (0.04 + rng() * 0.03));
        const tcmHerbCost = round2(baseCost * (0.015 + rng() * 0.01));
        const chargeableConsCost = round2(baseCost * (0.21 + rng() * 0.06));
        const nonChargeableConsCost = round2(baseCost * (0.045 + rng() * 0.02));
        const depreciationCost = round2(baseCost * (0.065 + rng() * 0.02));
        const intangibleAmortCost = round2(baseCost * 0.012);
        const riskFundCost = round2(baseCost * 0.018);
        const otherCost = round2(baseCost * (0.04 + rng() * 0.02));
        const fiscalSubsidy = round2(baseCost * 0.035);
        const totalFullCost = round2(
          personnelCost + drugCost + singleListDrugCost + tcmHerbCost +
          chargeableConsCost + nonChargeableConsCost + depreciationCost +
          intangibleAmortCost + riskFundCost + otherCost
        );
        const costProfit = round2(drgIncome - totalFullCost);
        const costProfitRate = totalFullCost > 0 ? round2((costProfit / totalFullCost) * 100) : 0;

        await db.execute(
          `INSERT INTO drg_cost_accounting (
            id,year_tag,month_tag,campus_code,campus_name,insutype,dept_code,dept_name,
            med_group_code,med_group_name,drg_code,drg_name,mdc_code,rw,case_count,
            total_fee,drg_income,income_surplus,personnel_cost,drug_cost,single_list_drug_cost,
            tcm_herb_cost,chargeable_consumable_cost,non_chargeable_consumable_cost,
            depreciation_cost,intangible_amort_cost,risk_fund_cost,other_cost,fiscal_subsidy,
            total_full_cost,cost_profit,cost_profit_rate,updated_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            `CA${String(costSeq++).padStart(4, '0')}`, '2026', monthTag, campusCode, campusName, insutype,
            dept.code, dept.name, mg.code, mg.name, drg.drg_code, drg.drg_name, drg.mdc_code, drg.rw,
            caseCount, totalFee, drgIncome, incomeSurplus, personnelCost, drugCost, singleListDrugCost,
            tcmHerbCost, chargeableConsCost, nonChargeableConsCost, depreciationCost, intangibleAmortCost,
            riskFundCost, otherCost, fiscalSubsidy, totalFullCost, costProfit, costProfitRate, now,
          ]
        );
      }
    }

    // 2. Seed DRG Consumable Usage (C01-C06 across Yangpu & Jiading)
    const catMap = new Map(CONSUMABLE_CATEGORIES.map((c) => [c.code, c.name]));
    let consSeq = 1;
    for (const item of CONSUMABLE_ITEMS) {
      const dept = deptMap.get(item.dept) || SEED_DEPTS[0];
      const drg = drgMap.get(item.drg) || SEED_DRG_CATALOG[0];
      const mgs = mgByDept.get(item.dept) || [SEED_MED_GROUPS[0]];
      const campuses = [
        { code: 'YANGPU', name: '杨浦院区', factor: 1.0 },
        { code: 'JIADING', name: '嘉定院区', factor: 0.62 },
      ];
      for (const camp of campuses) {
        const mg = mgs[consSeq % mgs.length];
        const caseCnt = Math.max(4, Math.round((12 + rng() * 36) * camp.factor));
        const qtyPerCase = 1 + Math.round(rng() * 1.8 * 10) / 10;
        const totalQty = round2(caseCnt * qtyPerCase);
        const totalAmt = round2(totalQty * item.price);
        const prevQty = item.isNew ? 0 : round2(totalQty * (0.78 + rng() * 0.36));
        const prevAmt = item.isNew ? 0 : round2(prevQty * item.price * (0.95 + rng() * 0.12));
        const avgPerCase = round2(totalAmt / caseCnt);
        const stdBench = round2(avgPerCase * (0.86 + rng() * 0.24));

        await db.execute(
          `INSERT INTO drg_consumable_usage (
            id,year_tag,campus_code,campus_name,dept_code,dept_name,med_group_code,med_group_name,
            drg_code,drg_name,cat_code,cat_name,item_code,item_name,spec,grade,
            case_count,total_qty,prev_year_qty,is_new_this_year,unit_price,total_amount,
            prev_year_amount,avg_per_case,std_benchmark,updated_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            `CONS${String(consSeq++).padStart(4, '0')}`, '2026', camp.code, camp.name,
            dept.code, dept.name, mg.code, mg.name, drg.drg_code, drg.drg_name,
            item.cat, catMap.get(item.cat) || item.cat, item.code, item.name, item.spec, item.grade,
            caseCnt, totalQty, prevQty, item.isNew, item.price, totalAmt, prevAmt, avgPerCase, stdBench, now,
          ]
        );
      }
    }

    // 3. Seed Annual Key Disease Budgets (18 DRG key diseases across 2 campuses = 36 rows spanning all 9 YoY buckets)
    const yoyOffsets = [34.5, 24.8, 15.2, 6.4, -4.2, -13.6, -22.5, -33.1, 18.4, 8.9, -7.5, 27.2, 3.1, -16.8, 12.6, -2.4, 31.8, -11.3];
    const keyDrgs = SEED_DRG_CATALOG.slice(0, 18);
    let kdSeq = 1;
    for (let i = 0; i < keyDrgs.length; i++) {
      const g = keyDrgs[i];
      const dept = SEED_DEPTS[i % SEED_DEPTS.length];
      for (const camp of [
        { code: 'YANGPU', name: '杨浦院区', mult: 1.0 },
        { code: 'JIADING', name: '嘉定院区', mult: 0.72 },
      ]) {
        const yoy = round2(yoyOffsets[(i + (camp.code === 'JIADING' ? 5 : 0)) % yoyOffsets.length]);
        const budgetAvg = round2(Number(g.std_fee) * 0.96);
        const prevAvg = round2(Number(g.std_fee) * (0.92 + rng() * 0.1));
        const actualAvg = round2(prevAvg * (1 + yoy / 100));
        const benchAvg = round2(Number(g.std_fee) * (0.94 + rng() * 0.08));
        const caseCnt = Math.max(8, Math.round((24 + rng() * 58) * camp.mult));
        const prevCnt = Math.max(6, Math.round(caseCnt * (0.85 + rng() * 0.3)));
        const budgetDrug = round2(budgetAvg * 0.24);
        const actualDrug = round2(actualAvg * 0.25);
        const actualNegDrug = round2(actualAvg * (0.045 + rng() * 0.055)); // 国谈新优药例均
        const budgetCons = round2(budgetAvg * 0.28);
        const actualCons = round2(actualAvg * (0.26 + rng() * 0.08));
        const actualExam = round2(actualAvg * 0.16);
        const actualLabor = round2(actualAvg * 0.22);
        const stdPay = Number(g.std_fee);
        const payRate = round2((stdPay / (actualAvg || 1)) * 100);
        const actualExNeg = Math.max(1000, actualAvg - actualNegDrug);
        const payRateExNeg = round2((stdPay / actualExNeg) * 100);
        const surplus = round2((stdPay - actualAvg) * caseCnt);
        const surplusExNeg = round2((stdPay - actualExNeg) * caseCnt);
        const overBudgetRatio = actualAvg > budgetAvg ? round2(((actualAvg - budgetAvg) / budgetAvg) * 100) : 0;

        await db.execute(
          `INSERT INTO drg_key_disease_budget (
            id,year_tag,campus_code,campus_name,dept_code,dept_name,drg_code,drg_name,group_type,
            case_count,prev_case_count,budget_avg_fee,actual_avg_fee,benchmark_avg_fee,prev_year_avg_fee,yoy_pct,
            budget_drug_fee,actual_drug_fee,actual_negotiated_drug_fee,budget_consumable_fee,actual_consumable_fee,
            actual_exam_fee,actual_labor_fee,std_pay_fee,pay_rate,pay_rate_ex_neg,surplus,surplus_ex_neg,
            over_budget_ratio,source_tag,updated_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            `KDB${String(kdSeq++).padStart(4, '0')}`, '2026', camp.code, camp.name, dept.code, dept.name,
            g.drg_code, g.drg_name, g.group_type, caseCnt, prevCnt, budgetAvg, actualAvg, benchAvg, prevAvg, yoy,
            budgetDrug, actualDrug, actualNegDrug, budgetCons, actualCons, actualExam, actualLabor, stdPay,
            payRate, payRateExNeg, surplus, surplusExNeg, overBudgetRatio,
            i < 6 ? '国家/市级重点监测病种' : i < 12 ? '院级年度高耗控费病种' : '学科标杆建设病种', now,
          ]
        );
      }
    }

    // 4. Seed DRG Inapplicable Cases (16 realistic excluded/per-diem/long-stay cases)
    const excludeTemplates = [
      { cat: '住院日>60天极长住院', reason: '实际住院天数超过60天，按上海市DRG规则转按床日/项目结算', days: 74, diag: 'K72.900', diagName: '肝功能衰竭(慢性重症)', oper: '96.7200', operName: '持续机械通气>96小时', dept: 'D10', fee: 168420 },
      { cat: '康复床日付费除外', reason: '术后转入康复医学科行功能康复治疗，适用按床日付费', days: 38, diag: 'Z50.800', diagName: '骨关节置换术后康复治疗', oper: '', operName: '', dept: 'D07', fee: 24860 },
      { cat: '极高值新技术单议除外', reason: '采用沪医保创新器械脉冲消融新技术，纳入除外支付通道', days: 9, diag: 'I48.900', diagName: '持续性心房颤动', oper: '37.3401', operName: '脉冲电场房颤消融术', dept: 'D09', fee: 94200 },
      { cat: '恶性肿瘤维持化疗日间除外', reason: '日间化疗中心当日出院，按日间/门诊大病特药政策结算', days: 1, diag: 'Z51.100', diagName: '恶性肿瘤术后维持化疗', oper: '99.2500', operName: '化学药物静脉输注', dept: 'D06', fee: 12640 },
      { cat: '临终安宁疗护床日除外', reason: '晚期肝胆肿瘤安宁疗护病区收治，适用按床日定额支付', days: 42, diag: 'C22.000', diagName: '原发性肝细胞癌(终末期)', oper: '', operName: '', dept: 'D06', fee: 31580 },
      { cat: '住院日>60天极长住院', reason: '重症脓毒症合并多器官功能障碍，住院68天触发极长除外', days: 68, diag: 'A41.900', diagName: '脓毒症伴感染性休克', oper: '96.7200', operName: '机械通气支持', dept: 'D10', fee: 189350 },
      { cat: '精神/长期护理除外', reason: '合并重度脑病认知障碍长期住院护理，不纳入常规DRG入组', days: 63, diag: 'K74.600', diagName: '失代偿期肝硬化伴肝性脑病', oper: '', operName: '', dept: 'D05', fee: 54210 },
      { cat: '跨年度在院切分除外', reason: '跨自然年度连续住院医保切分结算单，本段不独立参与DRG付费', days: 29, diag: 'C25.000', diagName: '胰头恶性肿瘤', oper: '52.7x00', operName: '胰十二指肠切除术', dept: 'D02', fee: 82400 },
    ];
    const names = ['陈*明', '周*华', '吴*兰', '郑*国', '孙*芳', '马*勇', '朱*敏', '胡*强', '林*萍', '郭*军', '何*英', '高*涛', '罗*静', '梁*伟', '宋*霞', '唐*刚'];
    for (let k = 0; k < 16; k++) {
      const tpl = excludeTemplates[k % excludeTemplates.length];
      const dept = deptMap.get(tpl.dept) || SEED_DEPTS[0];
      const mgs = mgByDept.get(tpl.dept) || [SEED_MED_GROUPS[0]];
      const mg = mgs[k % mgs.length];
      const campCode = k % 3 === 0 ? 'JIADING' : 'YANGPU';
      const fee = round2(tpl.fee * (0.9 + (k % 5) * 0.05));
      const fundPay = round2(fee * 0.72);
      const drugFee = round2(fee * 0.28);
      const consFee = round2(fee * 0.24);
      const m = String((k % 10) + 1).padStart(2, '0');
      await db.execute(
        `INSERT INTO drg_inapplicable_case (
          id,setl_id,medcasno,psn_name,gend,age,campus_code,campus_name,dept_code,dept_name,
          med_group_name,doctor_name,insutype,adm_time,dscg_time,act_ipt_days,
          main_diag_code,main_diag_name,main_oper_code,main_oper_name,
          total_fee,fund_pay,drug_fee,consumable_fee,exclude_category,exclude_reason,created_at
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          `INAPP${String(k + 1).padStart(4, '0')}`, `SETL_EX_2026${String(k + 1).padStart(4, '0')}`,
          `BA_EX_2026${String(k + 1).padStart(4, '0')}`, names[k], k % 2 === 0 ? '男' : '女', 48 + (k * 3) % 35,
          campCode, campCode === 'JIADING' ? '嘉定院区' : '杨浦院区', dept.code, dept.name,
          mg.name, mg.leader_name, k % 3 === 0 ? '390' : '310',
          `2026-${m}-02 09:20:00`, `2026-${String(Math.min(12, Number(m) + 1)).padStart(2, '0')}-15 10:30:00`,
          tpl.days + (k % 5), tpl.diag, tpl.diagName, tpl.oper, tpl.operName,
          fee, fundPay, drugFee, consFee, tpl.cat, tpl.reason, now,
        ]
      );
    }

    // 5. Seed Settlement/EMR Data Collection Rules (from zkxt2/cjgzpz)
    const collectRules = [
      { id: 'CR01', name: '住院职工医保结算清单自动采集', visit: '住院', insu: '职工医保 (310)', camp: 'ALL', freq: 4, mode: 'auto', cron: '0 0 8,12,16,20 * * ?', enabled: 1, remark: 'HIS结算完成后每6小时增量抽取入质控池' },
      { id: 'CR02', name: '住院城乡居民医保结算清单采集', visit: '住院', insu: '居民医保 (390)', camp: 'ALL', freq: 2, mode: 'auto', cron: '0 0 9,21 * * ?', enabled: 1, remark: '每日早晚两次同步居保结算清单与病案首页' },
      { id: 'CR03', name: '急诊留观/日间手术清单增量采集', visit: '急诊/日间', insu: '全险种', camp: 'YANGPU', freq: 2, mode: 'manual', cron: '0 30 17 * * ?', enabled: 1, remark: '杨浦院区急诊与日间化疗按需手工触发校验' },
      { id: 'CR04', name: '跨省异地就医直接结算清单采集', visit: '住院', insu: '异地就医', camp: 'JIADING', freq: 2, mode: 'auto', cron: '0 0 10,22 * * ?', enabled: 1, remark: '嘉定院区异地结算清单自动核验统筹区与主诊编码' },
    ];
    for (const r of collectRules) {
      await db.execute(
        `INSERT INTO setl_collect_rule (id,rule_name,visit_type,insutype_name,campus_code,freq_per_day,collect_mode,cron_expr,enabled,last_run_at,remark,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [r.id, r.name, r.visit, r.insu, r.camp, r.freq, r.mode, r.cron, r.enabled, now, r.remark, now]
      );
    }
  });

  console.log('[P0 Seed] Seeded DRG Cost Accounting, C01-C06 Consumables, Key Disease Budgets, Inapplicable Cases & Collect Rules.');
}
