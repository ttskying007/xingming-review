/**
 * B1223 永久测试：名墓形峦四层对照矩阵（第三层形峦逐项命中）
 *
 * 用 B1220 真实案例文本（mm-001 次泉公葬母：过峡/毡唇/掬抱/明堂/文星/水城/离龙）
 * 驱动矩阵，验证 hit/miss/na/partial 判定与诚实降档。
 *
 * 红线：audit-only 不评分；记载无→na；引擎缺→na；间接证据→partial。
 */
import { describe, it, expect } from 'vitest';
import { buildLuanzhangMatrix } from '../../src/engine/fengshui/yin/mingmu_luanzhang_matrix.ts';
import type { LuanzhangEngineInput } from '../../src/engine/fengshui/yin/mingmu_luanzhang_matrix.ts';
import { MINGMU_CASES } from '../../src/engine/fengshui/yin/mingmu_cases.ts';
import { MOUNTAIN_DEGREES } from '../../src/engine/fengshui/constants.ts';

/** mm-001 原文要素齐全的引擎输入（全部命中） */
const FULL_ENGINE: LuanzhangEngineInput = {
  classification: { gorgeSummary: {}, kaizhangSummary: null, bohuanSummary: {} },
  xueShape: '突',
  fourSymbols: { qinglong: { score: 70 }, baihu: { score: 65 } },
  mingTang: { level: '中明堂' },
  facingMountain: { nineStar: null },
  tableMountain: null,
  waterEntry: { flowType: '来水' },
  waterExit: { flowType: '去水' },
  dragonBearing: MOUNTAIN_DEGREES['午'],
};

describe('B1223 形峦对照矩阵', () => {
  it('mm-001（丁山癸向案例）：过峡/毡唇/掬抱/明堂/朝案/水城全记载 → 对应命中', () => {
    const text = MINGMU_CASES[0].text;
    const m = buildLuanzhangMatrix(text, FULL_ENGINE);
    const byKey = Object.fromEntries(m.rows.map(r => [r.key, r]));
    expect(byKey['gorge'].textHit).toBe(true);   // 「大断过峡」
    expect(byKey['gorge'].match).toBe('hit');
    expect(byKey['zhanlip'].match).toBe('partial'); // 毡唇→穴形间接证据，诚实降档
    expect(byKey['bohuan'].match).toBe('hit');   // 「掬抱」
    expect(byKey['mingtang'].match).toBe('hit'); // 「明堂宽平」
    expect(byKey['chaoan'].match).toBe('hit');   // 「文星正应」
    expect(byKey['water'].match).toBe('hit');    // 「水城绕带」
  });

  it('来龙方位：记载「离龙」vs 引擎 180°（午）→ 差 0°；偏 45° → 差 45°', () => {
    const text = MINGMU_CASES[0].text; // 含「离龙，扦丁山癸向」
    expect(buildLuanzhangMatrix(text, { ...FULL_ENGINE, dragonBearing: 180 }).longDeltaDeg).toBe(0);
    expect(buildLuanzhangMatrix(text, { ...FULL_ENGINE, dragonBearing: 225 }).longDeltaDeg).toBe(45);
  });

  it('引擎输入缺失 → 全部 na（诚实跳过不冒充）', () => {
    const m = buildLuanzhangMatrix(MINGMU_CASES[0].text, null);
    expect(m.summary.na).toBeGreaterThan(0);
    expect(m.summary.hit).toBe(0);
    expect(m.summary.miss).toBe(0);
  });

  it('记载无要素 → na；记载有而引擎无证据 → miss', () => {
    const m = buildLuanzhangMatrix('此地平平，无甚可观。', { xueShape: null, classification: {} });
    expect(m.summary.textHit).toBe(0);
    // 有记载无证据
    const m2 = buildLuanzhangMatrix('穴前明堂宽平。', { mingTang: null, classification: {} });
    expect(m2.rows.find(r => r.key === 'mingtang')!.match).toBe('miss');
  });

  it('矩阵结构：9 要素行齐备 + summary 计数自洽', () => {
    const m = buildLuanzhangMatrix(MINGMU_CASES[0].text, FULL_ENGINE);
    expect(m.rows).toHaveLength(9);
    const s = m.summary;
    expect(s.hit + s.miss + s.na + s.partial).toBe(9);
    // audit-only：行不含评分/概率字段
    for (const r of m.rows) {
      expect(Object.keys(r)).toEqual(expect.arrayContaining(['key', 'label', 'textHit', 'engineHit', 'match', 'detail']));
    }
  });
});
