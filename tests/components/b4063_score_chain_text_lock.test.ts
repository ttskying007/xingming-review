/**
 * B4063 — 「加权 X → 硬否决压至 Y」的**文案逻辑**（纯函数，可真测）
 *
 * 为什么抽出来：该分支需要 `veto>0` 的穴位才渲染，而实测 **10 个历史名墓全部 veto=0/5**
 * （名墓选址本就优良，overall 74–99）⇒ 这条分支**永远拿不到实机证据**。
 * 按 B3856：**逻辑抽成纯函数测，位置用源码锁保证**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { formatScoreChain } from '../../src/components/panels/yin/score_chain_text';

const UI = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4063 评分链路文案', () => {
  it('锁1（行为）：有差异 ⇒ 「加权 X → 硬否决压至 Y」', () => {
    expect(formatScoreChain(69, 40)).toBe('加权 69 → 硬否决压至 40');
    expect(formatScoreChain(52.4, 40)).toBe('加权 52 → 硬否决压至 40');   // 四舍五入
  });

  it('锁2（防"永远显示"）：无差异 ⇒ null', () => {
    expect(formatScoreChain(40, 40)).toBeNull();
    expect(formatScoreChain(87, 87)).toBeNull();
    expect(formatScoreChain(86.6, 87)).toBeNull(); // 取整后相等
  });

  it('锁3（缺值）：缺任一 ⇒ null（不编造）', () => {
    expect(formatScoreChain(undefined, 40)).toBeNull();
    expect(formatScoreChain(69, undefined)).toBeNull();
    expect(formatScoreChain(NaN, 40)).toBeNull();
    expect(formatScoreChain(69, Infinity)).toBeNull();
  });

  it('锁4（面板接线）：面板用纯函数，不再内联条件 JSX', () => {
    expect(UI).toContain("import { formatScoreChain } from './score_chain_text';");
    expect(UI).toContain('const chain = formatScoreChain(bp?.rawWeightedScore, bp?.score);');
    // 反证：内联写法不许回来
    expect(UI).not.toContain('加权 {Math.round(bp.rawWeightedScore)} → 硬否决压至');
  });
});
