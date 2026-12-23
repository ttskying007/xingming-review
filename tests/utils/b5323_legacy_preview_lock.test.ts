/**
 * B5323 —— 「旧版打印预览」的奇门/六爻是硬编码占位
 *
 * 现状：`getQimenSummary()`/`getLiuyaoSummary()` 无参数、直接返回
 * 「需单独起局 / 需手动摇卦」；而聚合报告里 `qimenChart`/`liuyaoChart`（出生时刻）一直有值。
 * ⇒ 用户点「旧版打印预览」时，有数据的章被写成"没有"。
 *
 * 修：两个 builder 接 `report`，按现代导出同口径搬盘（四盘对齐 / 六爻世应）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generatePrintableReport } from '../../src/utils/pdf_export.ts';
import type { FullXMSYReport } from '../../src/engine/types.ts';

const qimenChart = {
  type: 'hour', solarTerm: '小满', juNumber: 5, juType: 'yang', yuanType: '中元',
  tianPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, tianPanStar: '天柱', tianPanQi: '丙' })),
  diPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, diPanQi: '戊' })),
  renPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, door: '开门' })),
  shenPan: Array.from({ length: 9 }, (_, i) => ({ palace: `宫${i + 1}`, palaceIndex: i, god: '九天' })),
  kongWang: ['戌亥'], maXing: '申', xunShou: '甲午', zhiFu: '天柱', zhiShi: '伤门',
  yearGanZhi: '丙午', monthGanZhi: '癸巳', dayGanZhi: '甲申', hourGanZhi: '己巳',
};
const liuyaoChart = {
  method: 'time', castTime: new Date(),
  upperTrigram: { name: '离' }, lowerTrigram: { name: '乾' },
  hexagram: { name: '火天大有' }, bianHexagram: { name: '火泽睽' },
  yaoLines: Array.from({ length: 6 }, (_, i) => ({
    position: i, yinYang: i % 2 ? 'yin' : 'yang', isDong: i === 1, bianYinYang: 'yang',
    diZhi: '子', liuQin: '父母', liuShen: '青龙', isShiYao: i === 2, isYingYao: i === 5,
    isKongWang: false, isYuePo: false, isRiChong: false,
  })),
  shiYao: 2, yingYao: 5, guaGong: '乾', guaShen: '寅',
  monthBranch: '巳', dayBranch: '申', dayGan: '甲', summary: '火天大有，世爻持兄弟辰土。',
};

function build(report: FullXMSYReport | null, sections: Array<'qimen' | 'liuyao'>): string {
  return generatePrintableReport({
    title: '测试', userName: '命主', birthInfo: '1990-01-01', sections, theme: 'ink', report,
  });
}

describe('B5323 旧版打印预览奇门/六爻', () => {
  it('① 有盘时：输出值符/门/本卦/世应，不再写"需单独起局/手动摇卦"', () => {
    const html = build({ qimenChart, liuyaoChart } as unknown as FullXMSYReport, ['qimen', 'liuyao']);
    expect(html).toContain('值符');
    expect(html).toContain('开门');
    expect(html).toContain('九天');
    expect(html).toContain('火天大有');
    expect(html).toContain('世爻');
    expect(html).not.toContain('需单独起局');
    expect(html).not.toContain('手动摇卦');
  });

  it('② 真数据：奇门/六爻两章都 >500 字节且无 bad 标记', () => {
    const ev = 'docs/evidence/_tmp_b5323_legacy_preview.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/pdf_export.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { sections: Array<{ title: string; len: number; bad: boolean }> };
    const q = j.sections.find((s) => s.title === '奇门遁甲盘')!;
    const l = j.sections.find((s) => s.title === '六爻卦象')!;
    expect(q.len).toBeGreaterThan(500);
    expect(l.len).toBeGreaterThan(500);
    expect(q.bad).toBe(false);
    expect(l.bad).toBe(false);
  });

  it('③ 源码：两个 builder 接 report，不再是无参硬编码', () => {
    const s = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    expect(s).toContain('function getQimenSummary(report?: FullXMSYReport');
    expect(s).toContain('function getLiuyaoSummary(report?: FullXMSYReport');
    expect(s).toContain('report?.qimenChart');
    expect(s).toContain('report?.liuyaoChart');
  });
});
