import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeKaoFuNi } from '../../src/engine/qizheng/qizheng_guanxing_mifa';

/**
 * B3359 — 果老《观星要诀》第 17 线「考伏逆」
 *
 * 语证（L1130）：「但凡迟留伏逆，在于庙旺受生之地，恩情之度，不相克战，又在君前，礼不相拘，
 *  反能为吉；若迟留伏逆，在于克泄鬼制之宫，相战相克之度，又在君后死绝之地，不祥之甚。」
 *
 * 判据：迟/留/伏/逆（第 3 线同口径）× 庙旺受生 vs 克泄鬼制 × 君前/君后。
 * 诚：吉侧须君前、凶侧须君后，交叉不注；四余不参与；度级死绝未引入。
 */

const SRC = readFileSync(join(__dirname, '../../src/engine/qizheng/qizheng_guanxing_mifa.ts'), 'utf8');

describe('B3359 考伏逆（观星要诀第 17 线）', () => {
  it('锁1：庙旺受生 + 君前 → 吉（反能为吉）', () => {
    expect(judgeKaoFuNi('木', '木', true, '伏')).toBe('吉');   // 旺
    expect(judgeKaoFuNi('木', '水', true, '逆')).toBe('吉');   // 水生木=受生
  });

  it('锁2：克泄鬼制 + 君后 → 凶（不祥之甚）', () => {
    expect(judgeKaoFuNi('木', '金', false, '留')).toBe('凶');  // 金克木
    expect(judgeKaoFuNi('木', '火', false, '迟')).toBe('凶');  // 木生火=泄
  });

  it('锁3：吉侧但君后 / 凶侧但君前 → 交叉不注', () => {
    expect(judgeKaoFuNi('木', '木', false, '伏')).toBeNull();
    expect(judgeKaoFuNi('木', '金', true, '逆')).toBeNull();
  });

  it('锁4：无关五行（生克皆非）→ 不注', () => {
    expect(judgeKaoFuNi('木', '土', true, '迟')).toBeNull(); // 木克土（我克，非受生非受克）
  });

  it('锁5：空输入与主引擎接线、头注 18 线', () => {
    expect(judgeKaoFuNi('', '木', true, '伏')).toBeNull();
    expect(SRC).toContain("rule: '考伏逆'");
    expect(SRC).toContain('judgeKaoFuNi(el, mansionElOfK(star.mansionName), diff < 180, state)');
    expect(SRC).toContain('扩到 **19 线**');
    expect(SRC).toContain('❌ 克命度 / 煞迭煞 / 鬼见鬼 / 三灭关（4）');
  });
});
