/**
 * B4000 — 奇门：吉凶表缺项兜「平」（在择吉里 **白拿 1 分**）、用神门兜「开门」（吉门）
 *
 * ```ts
 * const starLuck = STAR_LUCK[star] ?? "平";     // 缺表 ⇒ 平 ⇒ LUCK_POINTS[平]=1 分（满分 10）
 * const doorLuck = DOOR_LUCK[door] ?? "平";
 * const yongshenDoor = QUESTION_DOOR_MAP[type] ?? '开门';   // 未知问题类型 ⇒ 直接取吉门
 * ```
 * 「平」在这里是**具体结论**（中性吉凶），不是“没有信息”；而「开门」是八门里最吉的门之一。
 *
 * 处置：择吉三处缺表 ⇒ **该分项不计分** + reason 写「吉凶未收录，不计分」；
 * 用神门未知类型 ⇒ 退回**值使门**（本局实际当值之门）而不是固定吉门；三处文案的缺表值改「未收录」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ZEJI = fs.readFileSync('src/engine/qimen/qimen_zeji.ts', 'utf8');
const ENG = fs.readFileSync('src/engine/qimen/qimen_engine.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B4000 奇门吉凶兜底', () => {
  it('锁1：择吉三处不再 `?? "平"`，改为不计分并注明', () => {
    const z = code(ZEJI);
    expect(z.includes('STAR_LUCK[star] ?? "平"')).toBe(false);
    expect(z.includes('DOOR_LUCK[door] ?? "平"')).toBe(false);
    expect(z.includes('DOOR_LUCK[zhiShiDoor] ?? "平"')).toBe(false);
    expect(ZEJI).toContain('吉凶未收录，不计分');
    // 反证：中五宫寄坤二「按平论」是有依据的规则，必须保留
    expect(ZEJI).toContain('door === "中" ? "平" : DOOR_LUCK[door]');
  });

  it('锁2：用神门不再兜「开门」，未知类型退回值使门', () => {
    const e = code(ENG);
    expect(e.includes("QUESTION_DOOR_MAP[questionType] ?? '开门'")).toBe(false);
    expect(ENG).toContain('QUESTION_DOOR_MAP[questionType]');
    expect(ENG).toContain('mappedDoor ?? (chart.zhiShi || EIGHT_DOORS[0])');
  });

  it('锁3：用神分析的三处吉凶文案缺表写「未收录」（不再混同「平」）', () => {
    expect(ENG).toContain("DOOR_LUCK[yongshenDoor] ?? '未收录'");
    expect(ENG).toContain("STAR_LUCK[yongshenStar] ?? '未收录'");
    expect(ENG).toContain("GOD_LUCK[yongshenGod] ?? '未收录'");
  });
});
