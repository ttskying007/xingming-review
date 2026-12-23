/**
 * B1597 永久锁：寻龙点穴审计短板闭合复验
 *
 * 《全面审计报告_15项需求差距清单》两大寻龙短板的现行状态取证：
 * ①「龙脉 8 转折上限截断」→ 已由 mergeSameRidgeVeins 两阶段修复闭合
 *   （阶段1 包含去重吸收碎片、阶段2 端点衔接拼长主干，含过峡对嘴断口），
 *   行为锁 tests/engine/dragon_vein_merge.test.ts 在场；
 * ②「开帐间接检测」→ 已由 detectKaizhang 直接实装（横断面山字/帐幕形判定
 *   + kaizhangAngleDeg 中出档位 + kaizhangToken 三档 + kaizhangSummary UI 透出），
 *   行为锁 b1427_hanlong_jing_chanhu / b1428_chanhu_summary_display 在场。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(ROOT, p), 'utf-8');
const exists = (p: string) => { try { read(p); return true; } catch { return false; } };

const VEIN = read('src/engine/fengshui/yin/dragon_vein.ts');
const CLASSIFY = read('src/engine/fengshui/yin/dragon_classify.ts');
const SEL = read('src/engine/fengshui/yin/point_selection.ts');
const INDEX = read('src/engine/fengshui/yin/index.ts');

describe('B1597 寻龙点穴审计短板闭合复验锁', () => {
  it('锁1 短板①：转折截断闭合——两阶段合并实装+行为锁在场', () => {
    expect(VEIN).toContain('export function mergeSameRidgeVeins');
    expect(VEIN).toContain('阶段 1：包含去重');
    expect(VEIN).toContain('阶段 2：端点衔接');
    expect(exists('tests/engine/dragon_vein_merge.test.ts')).toBe(true);
  });

  it('锁2 短板②：开帐直接检测实装（非间接）+中出档位 token', () => {
    expect(CLASSIFY).toContain('export function detectKaizhang');
    expect(CLASSIFY).toContain('kaizhangAngleDeg');
    expect(SEL).toMatch(/kaizhangToken[\s\S]{0,120}kaizhang_center/); // ≤15° 中出档
    expect(CLASSIFY).toContain('kaizhangSummary');
  });

  it('锁3 全链透出：index token 注入 + UI 消费', () => {
    expect(INDEX).toContain('kaizhangToken');
    expect(INDEX).toContain('dragon_kaizhang');
    expect(read('src/components/panels/yin/YinResultsPanel.tsx')).toContain('kaizhangSummary');
  });
});
