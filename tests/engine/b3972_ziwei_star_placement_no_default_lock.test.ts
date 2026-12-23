/**
 * B3972 — 紫微安星位置兜底：各表 `?? 0 / ?? 3 / ?? 2 / ?? 4 / ?? 9`（星落错宫，B3902/B3910 同族）
 *
 * ```ts
 * // ziwei_engine（安星）
 * const zhiIdx = DIZHI_INDEX[yearZhi] ?? 0;                  // 未知年支 ⇒ 子位
 * const startStemIdx = WUHU_DUN_START[yearGan] ?? 0;          // 未知年干 ⇒ 甲（命宫干错 ⇒ 纳音/局数错）
 * placeStar(kuiyue.kui[yearGan] ?? 0, "天魁");  … 禄存/擎羊/陀罗 同理 `?? 0`
 * const hongluanPos = HONGLUAN_TABLE[zhiIdx] ?? 3;            // 红鸾兜卯位
 * const huoxingStart = HUOXING_START[tianmaGroup] ?? 2;
 * const lingxingStart = LINGXING_START[tianmaGroup] ?? 4;
 * placeStar(TIANDE_TABLE[zhiIdx] ?? 9, "天德");
 * // liuchangqu / dayun_enhanced
 * const liuLuan = HONGLUAN_TABLE[zhiIdx] ?? 3;  liuMa: TIANMA_TABLE[…] ?? 2
 * ```
 * 位置错了的结论比“少一颗星”严重得多 —— 用户看到的是“红鸾在卯、天魁在子”这种具体断言。
 *
 * 处置：
 * 1) **能推导就推导**：缺 `yearGan/yearZhi` 时先从 `lunarYear`（或 `year`）推导（B3919b）；推导不出才抛错；
 * 2) 安星表查不到 ⇒ `placeStarIfResolved`（不摆 + 登记），不再摆到 0/3/2/4/9；
 * 3) `calcLiuLuanXi` 契约改 `number | null` + `liuLuanXiSkips` 登记（与 `calcLiuChangQu` 同手法）；
 * 4) `calcLiunianShensha` 流年支未解析 ⇒ 整组流年神煞不落。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { calcLiuLuanXi } from '../../src/engine/ziwei/ziwei_liuchangqu';

const ENG = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');
const LCQ = fs.readFileSync('src/engine/ziwei/ziwei_liuchangqu.ts', 'utf8');
const DY = fs.readFileSync('src/engine/ziwei/ziwei_dayun_enhanced.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3972 紫微安星位置兜底', () => {
  it('锁1：源码不再把星摆到 0/3/2/4/9 的兜底位', () => {
    const e = code(ENG);
    for (const bad of [
      'kuiyue.kui[yearGan] ?? 0', 'kuiyue.yue[yearGan] ?? 0',
      'LUCUN_TABLE[yearGan] ?? 0', 'QINGYANG_TABLE[yearGan] ?? 0',
      'TUOLUO_TABLE[yearGan] ?? 0', 'TIANMA_TABLE[tianmaGroup] ?? 0',
      'HONGLUAN_TABLE[zhiIdx] ?? 3', 'HUOXING_START[tianmaGroup] ?? 2',
      'LINGXING_START[tianmaGroup] ?? 4', 'TIANDE_TABLE[zhiIdx] ?? 9',
      'DIZHI_INDEX[yearZhi] ?? 0', 'WUHU_DUN_START[yearGan] ?? 0',
    ]) {
      expect(e.includes(bad), `仍存在：${bad}`).toBe(false);
    }
    expect(code(LCQ).includes('HONGLUAN_TABLE[zhiIdx] ?? 3')).toBe(false);
    expect(code(LCQ).includes('TIANMA_TABLE[((zhiIdx % 4) + 4) % 4] ?? 2')).toBe(false);
    expect(code(DY).includes('HONGLUAN_TABLE[zhiIdx] ?? 3')).toBe(false);
  });

  it('锁2（行为）：繁体流鸾/流马 —— 年支非法 ⇒ null（不再兜卯位/辰位）', () => {
    const ok = calcLiuLuanXi('子');
    expect(typeof ok.liuLuan).toBe('number');
    expect(typeof ok.liuMa).toBe('number');
    const bad = calcLiuLuanXi('X');
    expect(bad).toEqual({ liuLuan: null, liuXi: null, liuMa: null });
  });

  it('锁3（行为）：缺 yearGan/yearZhi 但给农历年 ⇒ 从年推导（不拒排、也不按甲子年排）', () => {
    const derived = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 5, lunarDay: 15, hour: 6, gender: 'male',
    } as never);
    const explicit = calculateZiweiChart({
      lunarYear: 1984, lunarMonth: 5, lunarDay: 15, hour: 6,
      yearGan: '甲', yearZhi: '子', gender: 'male',
    });
    // 1984 农历年正是甲子年 ⇒ 两者盘面应一致（证明推导口径 == 显式口径）
    expect(derived.wuxingJu).toBe(explicit.wuxingJu);
    expect(derived.mingGong).toBe(explicit.mingGong);
    expect(derived.palaces.map((p) => p.mainStars.join('+'))).toEqual(
      explicit.palaces.map((p) => p.mainStars.join('+')),
    );
    // 另一年必须与甲子年不同（防止“推导”其实仍走默认值）
    const y2000 = calculateZiweiChart({
      lunarYear: 2000, lunarMonth: 5, lunarDay: 15, hour: 6, gender: 'male',
    } as never);
    expect(y2000.palaces.map((p) => p.mainStars.join('+'))).not.toEqual(
      explicit.palaces.map((p) => p.mainStars.join('+')),
    );
  });

  it('锁4（行为）：年份也无法解析 ⇒ 拒排（不再按甲子年静默排盘）', () => {
    expect(() => calculateZiweiChart({
      lunarMonth: 5, lunarDay: 15, hour: 6, gender: 'male',
    } as never)).toThrow(/紫微排盘失败/);
  });
});
