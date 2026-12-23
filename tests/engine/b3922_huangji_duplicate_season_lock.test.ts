/**
 * B3922 — 皇极里 `calcSeasonalModifier` 有**两份实现**：B3865 只修了 dayun 那份
 *
 * `huangji_engine.ts` 里那份仍在用 `seasonMap[month] || '土'` ⇒ 月份越界（0/13/NaN）时季节恒为「土」，
 * 若卦气也是土就 **+8**（越界输入反而加分）；这正是 B3865 修过、但只修了另一份的老 bug。
 * 同批：`huangji_yinyang` 的 `dirMap[卦] || '中'` 把"查不到"当成方位「中」（中心不是方位）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ENGINE = fs.readFileSync('src/engine/huangji/huangji_engine.ts', 'utf8');
const DAYUN = fs.readFileSync('src/engine/huangji/huangji_dayun.ts', 'utf8');
const YINYANG = fs.readFileSync('src/engine/huangji/huangji_yinyang.ts', 'utf8');

/**
 * 去注释后再查：dayun 的注释里**引用**了旧写法做说明，直接 includes 会把注释当代码
 * （同族：B3905 注释里的旧字面量、B3897 演练样板自抓、B3922 首版假红）。
 */
function stripComments(src: string): string {
  const noBlock = src
    .split('/*')
    .map((chunk, i) => (i === 0 ? chunk : chunk.slice(chunk.indexOf('*/') + 2)))
    .join('');
  return noBlock
    .split(String.fromCharCode(10))
    .filter((l) => !l.trim().startsWith('//'))
    .join(String.fromCharCode(10));
}

describe('B3922 皇极季节性兜底（第二份实现）', () => {
  it('锁1：B3923 起已收敛为单一真源 —— 两个消费方都不再自带实现，真源里保留"查不到返回 0"', () => {
    const season = fs.readFileSync('src/engine/huangji/huangji_season.ts', 'utf8');
    const code = stripComments(season);
    expect(code.includes('seasonMap[month] || ')).toBe(false);
    expect(code).toContain('if (!seasonElement) return 0;');
    for (const [name, src] of [
      ['engine', ENGINE],
      ['dayun', DAYUN],
    ] as const) {
      expect(/function calcSeasonalModifier\s*\(/.test(src), `${name} 又自带了一份实现`).toBe(false);
      expect(src).toContain("from './huangji_season'");
    }
  });

  it('锁2：本批的两份实现问题在真源文件里留有来历说明（避免后人又复制一份）', () => {
    const season = fs.readFileSync('src/engine/huangji/huangji_season.ts', 'utf8');
    expect(season).toContain('B3923');
    expect(season).toContain('huangji_dayun.ts');
    expect(season).toContain('修一处、漏一处');
  });

  it('锁3：阴阳消长不再把"未知卦"当方位「中」', () => {
    const code = stripComments(YINYANG);
    expect(code.includes("dirMap[upperTrigram] || '中'")).toBe(false);
    expect(code.includes("dirMap[lowerTrigram] || '中'")).toBe(false);
    expect(code).toContain('dirMap[upperTrigram] ??');
  });
});
