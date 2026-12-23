/**
 * B4602 —— 三条风水/择日链**都不许**在面板层预过滤"没填值"的成员
 *
 * 由来：B4601 在择日链发现 `filter(m => m.birthDateTime || m.zodiac)` 让引擎的
 * `skipped → familyFit.unresolved` 通道从 UI 永远走不到；同族扫描发现**阴宅、阳宅各有一份相同写法**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const PANELS = [
  'src/components/panels/FengshuiYinPanel.tsx',
  'src/components/panels/FengshuiYangPanel.tsx',
  'src/components/panels/FengshuiOpenDatePanel.tsx',
];

describe('B4602 三链不预过滤空成员', () => {
  it('① 三处都不再有该 filter 写法', () => {
    for (const f of PANELS) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/\.filter\(\(m\) => \(m as \{ birthDateTime\?: string \}\)\.birthDateTime/);
      // 择日链的注释标的是 B4601（该链是首个发现的），其余两条标 B4602
      expect(src, f).toMatch(/B4601|B4602/);
    }
  });

  it('② 空值仍然传出（map 后直接作为 familyMembers）', () => {
    for (const f of PANELS) {
      const src = fs.readFileSync(f, 'utf8');
      const i = src.indexOf('familyMembers: familyMembers');
      expect(i, f).toBeGreaterThan(0);
      const seg = src.slice(i, i + 260);
      expect(seg, f).not.toContain('.filter(');
    }
  });

  it('③ 真机证据：阴宅加"未填属相"成员后出现「N 人资料不全」徽标', () => {
    const f = 'docs/evidence/_tmp_b4602_yin_unresolved.json';
    if (!fs.existsSync(f)) return;
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.added).toBe(true);
    expect(String(d.unresolvedText)).toContain('资料不全');
    expect(d.errs).toEqual([]);
  });

  it('④ 反证：把 filter 加回阴宅 ⇒ ① 必红', () => {
    const src = fs.readFileSync(PANELS[0], 'utf8');
    /**
     * B4939 —— 锚点换成**代码行**（`evaluatePoint:` 紧跟在 `.map(...)` 之后）。
     * 原锚点 `'      /**\n       * B4602'` 在 **CRLF** 文件上匹配不到（`/**` 后是 `\r`）⇒ `fake === src` 假红。
     */
    const NL = String.fromCharCode(10);
    const fake = src.replace(
      'evaluatePoint: evaluateMode',
      '.filter((m) => (m as { birthDateTime?: string }).birthDateTime || (m as { zodiac?: string }).zodiac),' + NL + '    evaluatePoint: evaluateMode',
    );
    expect(fake).not.toBe(src);
    expect(fake).toMatch(/\.filter\(\(m\) => \(m as \{ birthDateTime\?: string \}\)/);
  });
});
