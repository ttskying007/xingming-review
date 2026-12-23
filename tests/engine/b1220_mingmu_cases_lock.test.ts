/**
 * B1220 永久测试：名墓真值库 + 坐向解析对比工具
 *
 * 数据源：《人子须知》语料抽取的 34 条名墓案例（mingmu_cases.ts，坐向+形峦+地名+应验）。
 * 对应 docs/阴宅风水深度迭代总台账_B1219_20260927.md N6 专项 B1220 批。
 *
 * 红线：解析只做角度换算；无评分判定；null 字段诚实跳过。
 */
import { describe, it, expect } from 'vitest';
import { MINGMU_CASES } from '../../src/engine/fengshui/yin/mingmu_cases.ts';
import {
  parseZuoxiang,
  parseLongGuanBearing,
  angleDelta,
  compareWithCase,
  mingmuCaseSummary,
  TRIGRAM_BEARING,
} from '../../src/engine/fengshui/yin/mingmu_compare.ts';
import { MOUNTAIN_DEGREES, TWENTY_FOUR_MOUNTAINS } from '../../src/engine/fengshui/constants.ts';

describe('B1220 名墓真值库与坐向解析', () => {
  it('案例库：34 条，字段结构完整（坐山/向山必在 24 山内）', () => {
    expect(MINGMU_CASES.length).toBe(34);
    for (const c of MINGMU_CASES) {
      expect(c.id).toMatch(/^mm-\d{3}$/);
      expect((TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(c.zuoShan)).toBe(true);
      expect((TWENTY_FOUR_MOUNTAINS as readonly string[]).includes(c.xiangShan)).toBe(true);
      expect(c.text.length).toBeGreaterThan(20);
    }
  });

  it('抽样锚点：mm-001 丁山癸向（次泉公葬母，嘉靖癸丑进士）解析 195°/15° 正向', () => {
    const c = MINGMU_CASES[0];
    expect(c.zuoShan).toBe('丁');
    expect(c.xiangShan).toBe('癸');
    const p = parseZuoxiang(c.zuoShan, c.xiangShan)!;
    expect(p.sittingDeg).toBe(195); // 丁山中线
    expect(p.facingDeg).toBe(15);   // 癸山中线
    expect(p.isDirectFacing).toBe(true);
    expect(c.verifyRecord).toContain('进士');
  });

  it('全表坐向均解析成功且正向占比超九成（单字记载默认正向口径）', () => {
    const parsed = MINGMU_CASES.map(c => parseZuoxiang(c.zuoShan, c.xiangShan)!);
    expect(parsed.every(p => p != null)).toBe(true);
    const direct = parsed.filter(p => p.isDirectFacing).length;
    expect(direct / parsed.length).toBeGreaterThan(0.9);
  });

  it('来龙解析：离龙=180°（离→午）、艮龙=45°、癸龙=15°（24 山单字直查）', () => {
    expect(parseLongGuanBearing('离')).toBe(TRIGRAM_BEARING['离']);
    expect(parseLongGuanBearing('离')).toBe(MOUNTAIN_DEGREES['午']);
    expect(parseLongGuanBearing('艮')).toBe(45);
    expect(parseLongGuanBearing('癸')).toBe(15);
    expect(parseLongGuanBearing(null)).toBeNull();
  });

  it('角差换算：跨 0° 正确（355° vs 5° = 10°）', () => {
    expect(angleDelta(355, 5)).toBe(10);
    expect(angleDelta(195, 15)).toBe(180);
  });

  it('对比函数：正向案例轴差量化 + 缺失维度诚实标注跳过', () => {
    const c = MINGMU_CASES[0]; // 丁山癸向 195/15
    const cmp = compareWithCase(c, { sittingDeg: 195, facingDeg: 15 });
    expect(cmp).not.toBeNull();
    expect(cmp!.axisDeltaDeg).toBe(0);
    expect(cmp!.notes.some(n => n.includes('兼线'))).toBe(true);
    // 引擎偏 10°
    expect(compareWithCase(c, { sittingDeg: 195, facingDeg: 25 })!.axisDeltaDeg).toBe(10);
    // 引擎无龙输出且案例无龙记载 → longDelta null + 诚实标注
    const cmpNoLong = compareWithCase(c, { sittingDeg: 195, facingDeg: 15 });
    expect(cmpNoLong!.longDeltaDeg).toBeNull();
    expect(cmpNoLong!.notes.some(n => n.includes('龙向差跳过'))).toBe(true);
  });

  it('完整度摘要：withVerify/withLong/withPlace 计数与直读一致（诚实呈现）', () => {
    const s = mingmuCaseSummary();
    expect(s.total).toBe(34);
    expect(s.withVerify).toBe(MINGMU_CASES.filter(c => c.verifyRecord != null).length);
    expect(s.withLong).toBe(MINGMU_CASES.filter(c => c.longGuan != null).length);
    expect(s.withPlace).toBe(MINGMU_CASES.filter(c => c.placeName != null).length);
  });
});
