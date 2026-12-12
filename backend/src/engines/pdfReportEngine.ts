import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { env } from '../config/env';

function findChineseFont(): string | null {
  const candidates = [
    path.join(env.fontsDir, 'NotoSansSC-Regular.ttf'),
    path.join(env.fontsDir, 'simhei.ttf'),
    'C:\\Windows\\Fonts\\simhei.ttf',
    'C:\\Windows\\Fonts\\msyh.ttc',
    'C:\\Windows\\Fonts\\simkai.ttf',
    'C:\\Windows\\Fonts\\STXIHEI.TTF',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export interface ReportPdfPayload {
  reportId: string;
  category: string;
  title: string;
  subtitle: string;
  targetRole: string;
  versionTag: string;
  generatedBy: string;
  generatedAt: string;
  kpis: Array<{ label: string; value: string }>;
  sections: Array<{ heading: string; paragraphs: string[]; bullets?: string[] }>;
}

export async function generateReportPdfFile(payload: ReportPdfPayload): Promise<{ fileName: string; filePath: string }> {
  fs.mkdirSync(env.reportDir, { recursive: true });
  const safeName = `${payload.reportId}.pdf`;
  const filePath = path.join(env.reportDir, safeName);

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 46,
      info: {
        Title: payload.title,
        Author: '大病保险AI智能运营综合管理系统（DRG-AI监管+运营协同）',
      },
    });
    const out = fs.createWriteStream(filePath);
    doc.pipe(out);
    out.on('finish', resolve);
    out.on('error', reject);
    doc.on('error', reject);

    const fontPath = findChineseFont();
    if (fontPath) {
      doc.registerFont('CJK', fontPath);
      doc.font('CJK');
    }

    // Header Banner
    doc.rect(0, 0, doc.page.width, 96).fill('#0F3B78');
    doc.fillColor('#FFFFFF').fontSize(17).text(payload.title, 46, 26, { width: doc.page.width - 92 });
    doc
      .fillColor('#BFD7FF')
      .fontSize(9.5)
      .text(
        `大病保险AI智能运营综合管理系统（DRG-AI监管+运营协同） | ${payload.category} | 版本 ${payload.versionTag}`,
        46,
        56
      );
    doc
      .fillColor('#DCEBFF')
      .fontSize(8.5)
      .text(
        `适用对象：${payload.targetRole}    生成人：${payload.generatedBy}    生成时间：${payload.generatedAt}    编号：${payload.reportId}`,
        46,
        74
      );

    doc.y = 114;
    doc.fillColor('#334155').fontSize(10).text(payload.subtitle, { lineGap: 4 });
    doc.moveDown(0.7);

    // KPI Grid
    if (payload.kpis.length > 0) {
      const startX = 46;
      const boxW = (doc.page.width - 92 - 24) / Math.min(4, payload.kpis.length);
      const startY = doc.y;
      payload.kpis.slice(0, 4).forEach((k, idx) => {
        const x = startX + idx * (boxW + 8);
        doc.roundedRect(x, startY, boxW, 50, 6).fillAndStroke('#F1F6FD', '#CBDDF6');
        doc.fillColor('#475569').fontSize(8.5).text(k.label, x + 10, startY + 8, { width: boxW - 20 });
        doc.fillColor('#174F9B').fontSize(13).text(k.value, x + 10, startY + 24, { width: boxW - 20 });
      });
      doc.y = startY + 66;
    }

    // Sections
    for (const sec of payload.sections) {
      if (doc.y > doc.page.height - 130) doc.addPage();
      doc.fillColor('#174F9B').fontSize(12).text(`▌ ${sec.heading}`);
      doc
        .moveTo(46, doc.y + 2)
        .lineTo(doc.page.width - 46, doc.y + 2)
        .strokeColor('#D9E6F7')
        .lineWidth(1)
        .stroke();
      doc.moveDown(0.45);

      doc.fillColor('#1E293B').fontSize(9.5);
      for (const p of sec.paragraphs) {
        doc.text(p, { lineGap: 4 });
        doc.moveDown(0.35);
      }
      if (sec.bullets && sec.bullets.length > 0) {
        for (const b of sec.bullets) {
          if (doc.y > doc.page.height - 80) doc.addPage();
          doc.fillColor('#334155').fontSize(9.2).text(`•  ${b}`, 54, doc.y, {
            width: doc.page.width - 100,
            lineGap: 3.5,
          });
          doc.moveDown(0.25);
        }
      }
      doc.moveDown(0.6);
    }

    // Compliance disclaimer footer
    if (doc.y > doc.page.height - 90) doc.addPage();
    doc.moveDown(0.5);
    doc.roundedRect(46, doc.y, doc.page.width - 92, 42, 4).fill('#FFF7ED');
    doc
      .fillColor('#9A3412')
      .fontSize(8.5)
      .text(
        '合规与安全声明：本报告由 DRG-AI监管+运营协同平台基于医院结构化快照与规则引擎生成，所有患者敏感信息已脱敏；审核、分组与运营决策结论须由临床医师及医保管理人员最终复核确认。',
        56,
        doc.y + 10,
        { width: doc.page.width - 112, lineGap: 3 }
      );

    doc.end();
  });

  return { fileName: safeName, filePath };
}
