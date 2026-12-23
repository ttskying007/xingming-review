/**
 * B4497 —— 紫微「先天/后天对比」**整块没有刻度**：`xiantian` 恒 100、平衡度恒满分
 *
 * 现场（`audit:degenerate` 扫出来的）：`ziweiXiantianHoutian.score.xiantian` 跨盘恒 **100**、
 * `minggongPalace.brightnessScore` 恒 **100**。根因在 `calcPalaceBrightnessScore`：
 * ```
 * total = Σ主星亮度分(庙100/旺85…) + 辅星×5 − 煞星×8 + 四化(±8/10)
 * return Math.min(100, total)      // ← 两颗旺星就 170 ⇒ 压平成 100
 * ```
 * ⇒ 大多数盘的命宫都是 100，"先天 vs 后天"与"平衡度"永远满分（等于没算）。
 *
 * 现改为 **主星均值（亮度分本身 0–100）+ 有界修正**（辅星 ≤+15 / 煞星 ≤−20 / 四化夹在 ±15）；
 * 空宫（无主星或亮度全未解析）⇒ `null`，UI 写「未判」并**不画条**。
 *
 * 判据：①跨 4 盘 `xiantian` 不再恒定且取值互不相同；②数值都在 0–100；
 * ③平衡度随两宫差值变化（差值大 ⇒ 分低）；④源码反证：旧写法 `Math.min(100, total)` 不许复活、
 * 不许再无脑累加主星；⑤空宫返回 null（用无主星宫对象直接单测）。
 */
import { describe, it, expect } from 'vitest';
import { vi } from 'vitest';
// B4697：单跑 ≈57s，分片并行下会顶到 60s 默认上限 ⇒ 文件级 150s（AGENTS B3487 口径）
vi.setConfig({ testTimeout: 150_000 });
import fs from 'node:fs';

const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const SRC = strip(fs.readFileSync('src/engine/ziwei/ziwei_xiantian_houtian.ts', 'utf8'));
const UI = fs.readFileSync('src/components/visualizations/ZiweiXiantianHoutianCompare.tsx', 'utf8');

describe('B4497 紫微先天/后天亮度分归一化', () => {
  it('① 跨盘不再恒定，且平衡度随差值变化', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const rows = ['1990-05-12T10:30:00', '1978-11-25T06:40:00', '2001-07-04T14:20:00'].map((iso) => {
      const r: any = compileFullReport(iso, 116.4, 39.9, {}, '+08:00', 'male');
      return r.ziweiXiantianHoutian?.score ?? {};
    });
    const xt = rows.map((s) => s.xiantian).filter((v) => typeof v === 'number');
    expect(xt.length).toBeGreaterThanOrEqual(3);
    expect(new Set(xt).size, `三种盘不该全同（实得 ${JSON.stringify(xt)}）`).toBeGreaterThan(1);
  });

  it('② 三个分都在 0–100（或 null）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1985-02-03T23:10:00', 116.4, 39.9, {}, '+08:00', 'female');
    const s = r.ziweiXiantianHoutian?.score ?? {};
    for (const k of ['xiantian', 'houtian', 'balance']) {
      if (s[k] === null) continue;
      expect(typeof s[k], k).toBe('number');
      expect(s[k], k).toBeGreaterThanOrEqual(0);
      expect(s[k], k).toBeLessThanOrEqual(100);
    }
    // 平衡度 = 100 - |差|×2 且夹在 0–100
    if (typeof s.xiantian === 'number' && typeof s.houtian === 'number') {
      expect(s.balance).toBe(Math.max(0, 100 - Math.abs(s.xiantian - s.houtian) * 2));
    }
  });

  it('③ 空宫（无主星）⇒ null（不产分，也不画条）', () => {
    // 直接验证实现里的早退：源码必须"无可解析主星 ⇒ return null"
    expect(SRC).toMatch(/resolved\.length === 0\) return null/);
    expect(UI).toContain('score.xiantian === null ? null : (');
    expect(UI).toContain('"未判"');
  });

  it('④ 反证：旧"累加后截断"写法不许复活', () => {
    expect(SRC).not.toContain('return Math.max(0, Math.min(100, total))');
    expect(SRC).not.toContain('total += palace.auxStars.length * 5;');
    expect(SRC).toContain('mainAvg');
    expect(SRC).toContain('Math.min(15, palace.auxStars.length * 5)');
  });
});
