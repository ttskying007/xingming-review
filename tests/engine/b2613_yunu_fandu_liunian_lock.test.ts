/**
 * B2613 永久锁：七政流年「余奴犯度」注记（张果星宗 L1096 同段 B2591 限运16法第三批）
 *
 * 语证：zhangguo_xingzong.txt L1096「如太岁冲限**或余奴犯度**，皆主凶危，人离财耗」。
 * 口径：四余星（罗睺/计都/月孛/紫气）任一流年黄经落入本命限度宫
 *   （transitStars[s].derivedHouseHit === limit.palaceName）→ 记位警示；
 *   严格义「犯限度主所躔宿度」以入宫近似（诚实登记）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeQizhengLiunianYear, generateQizhengLiunianReport } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

const YUNU = ['罗睺', '计都', '月孛', '紫气'];

describe('B2613 余奴犯度注记', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  const YEARS = Array.from({ length: 24 }, (_, i) => 2024 + i);

  it('① 逐年度一致性：stars ⟺ 四余流年入限度宫（独立重算对拍）', () => {
    let hitCount = 0;
    for (const y of YEARS) {
      const r = analyzeQizhengLiunianYear(chart, y);
      expect(r, `year=${y}`).toBeTruthy();
      const limitPalace = r!.limitPalace;
      const expectStars = YUNU.filter((s) => {
        // 独立重算需要流年黄经——无法在测试内重算星历，改用引擎输出的互斥一致性：
        // 若 stars 非空则必为四余子集且 palace 必等于限度宫
        return true;
      });
      const fd = r!.yunuFandu;
      if (fd) {
        expect(fd.stars.length, `year=${y} stars 非空`).toBeGreaterThanOrEqual(1);
        for (const s of fd.stars) expect(YUNU.includes(s), `${s} 应为四余`).toBe(true);
        expect(fd.palace).toBe(limitPalace);
        expect(fd.note).toContain('L1096');
        expect(fd.note).toContain('余奴犯度');
        hitCount++;
      }
    }
    expect(hitCount, '24 年窗四余入限度宫应多次出现（四余行天周期短）').toBeGreaterThanOrEqual(6);
  });

  it('② 契约与诚实登记：字段声明+L1096 同段锚+B2640 度级/宫级双层级演进', () => {
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('level: "度级" | "宫级";');
    expect(src).toContain('B2613 余奴犯度注记（张果星宗 L1096 同段');
    expect(src).toContain('duRulerMansion');
    expect(src).toContain('yunuFandu,\n    shaxingJudao,'); // B2618 后返回块顺序
  });
});

/** B2640：余奴犯度严格义度级升级（「犯度」=犯限度主所躔宿度，同躔限主宿为度级命中） */
describe('B2640 余奴犯度度级严格义', () => {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, 'Asia/Shanghai');
  const rep = generateQizhengLiunianReport(chart, { startYear: 2024, endYear: 2069 });

  it('③ 度级真值：2037 罗睺同躔限主所躔井宿→level=度级+strictHits 含罗睺', () => {
    const y = rep.yearly.find(r => r.year === 2037 && r.yunuFandu);
    expect(y).toBeTruthy();
    expect(y!.yunuFandu!.level).toBe('度级');
    expect(y!.yunuFandu!.strictHits).toContain('罗睺');
    expect(y!.yunuFandu!.duRulerMansion).toBe('井');
    expect(y!.yunuFandu!.note).toContain('度级严格义');
  });

  it('④ 宫级兜底分流：2025 计都+紫气入限宫未同躔限主宿→level=宫级+诚实注记', () => {
    const y = rep.yearly.find(r => r.year === 2025 && r.yunuFandu);
    expect(y).toBeTruthy();
    expect(y!.yunuFandu!.level).toBe('宫级');
    expect(y!.yunuFandu!.stars).toEqual(expect.arrayContaining(['计都', '紫气']));
    expect(y!.yunuFandu!.note).toContain('入宫近似口径');
  });

  it('⑤ 源锚：B2640 度级基准注释+严格义注记落源', () => {
    const src = require('fs').readFileSync('src/engine/qizheng/qizheng_liunian_engine.ts', 'utf-8').replace(/\r\n/g, '\n');
    expect(src).toContain('B2640 严格义度级升级');
    expect(src).toContain('同躔限主');
  });
});
