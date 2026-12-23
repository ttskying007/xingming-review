/**
 * B970 / B973 / B979 永久测试：死代码扫描的**反例锁与盲区闭合**
 *
 * 背景链：
 *   · B969 用「map 干值却与支比较」模式在**八字**侧连出 3 处真死代码（不将/时阴/地囊）；
 *   · B970 把「支值比干」「支键不足 12」两类反例锁住（防误改，如 B966 的误改先例）；
 *   · B978 发现 B969 扫描**只覆盖 `VAR[...]` 形态**，漏了**内联数组** `["甲","乙"].includes(palaceZhi)`
 *     —— 宫层「四忌」即此形态（**真死规则**，已修复+实装）；
 *   · **B979（本文件）**：把内联数组与常量互斥两类形态并入永久护栏，并做**全仓复核**（结论：清零 ✓）。
 *
 * 另锁若干「看似缺陷实为有意设计」的事项：
 *   · 干键表返回支位 = 正确范式（文昌/天乙/金舆/流霞…）；
 *   · 天德四维表（4 键）属有意（干值八月由 `monthgan:tiande` 判）；
 *   · 七政/紫微侧同类扫描零命中（B973）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const ZHI = [...'子丑寅卯辰巳午未申酉戌亥'];
const GAN = [...'甲乙丙丁戊己庚辛壬癸'];

/** 模式 A：map 干值 vs 支比较（B969 类） */
function findGanVsZhiDeadRules(src: string): string[] {
  const lines = src.split(/\r?\n/);
  const hits: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const m = /([A-Za-z_]\w*)\[(?:ctx\.)?(monthZhi|yearZhi|dayZhi)\]\s*(?:\|\|\s*\[\])?\.includes\((?:palaceZhi|zhi)\)/.exec(l);
    if (!m) continue;
    const varName = m[1];
    const ctx = lines.slice(Math.max(0, i - 30), i + 1).join('\n');
    const dm = new RegExp(varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^=]*=\\s*\\{(.*?)\\}', 's').exec(ctx);
    if (!dm) continue;
    const vals = [...dm[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    if (vals.length && vals.every((v) => v.length === 1 && GAN.includes(v))) hits.push(`${varName} @L${i + 1}`);
  }
  return hits;
}

/** 模式 B（B979 扩展）：内联数组 / 常量互斥 两类域错配 */
function findInlineDomainMismatch(src: string): string[] {
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
  const ZHI_FIELD = '(?:palaceZhi|zhi|branch|monthZhi|yearZhi|dayZhi|hourZhi)';
  const GAN_FIELD = '(?:dayGan|yearGan|monthGan|hourGan)';
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    for (const m of l.matchAll(new RegExp('\\[([^\\]]{2,80})\\]\\s*\\.includes\\(\\s*' + ZHI_FIELD + '\\s*\\)', 'g'))) {
      const vals = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
      if (vals.length && vals.every((v) => v.length === 1 && GAN.includes(v))) out.push(`内联干组比支@L${i + 1}`);
    }
    for (const m of l.matchAll(new RegExp('\\[([^\\]]{2,80})\\]\\s*\\.includes\\(\\s*' + GAN_FIELD + '\\s*\\)', 'g'))) {
      const vals = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
      if (vals.length && vals.every((v) => v.length === 1 && ZHI.includes(v))) out.push(`内联支组比干@L${i + 1}`);
    }
    for (const m of l.matchAll(new RegExp(ZHI_FIELD + '\\s*===?\\s*"([^"]+)"', 'g'))) {
      if (GAN.includes(m[1])) out.push(`支字段比干常量@L${i + 1}`);
    }
    for (const m of l.matchAll(new RegExp(GAN_FIELD + '\\s*===?\\s*"([^"]+)"', 'g'))) {
      if (ZHI.includes(m[1])) out.push(`干字段比支常量@L${i + 1}`);
    }
  }
  return out;
}

function engineSources(): Array<[string, string]> {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(join(ROOT, dir))) {
      const rel = `${dir}/${e}`;
      if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
      else if (e.endsWith('.ts')) files.push(rel);
    }
  };
  walk('src/engine');
  return files.map((f) => [f, read(f)] as [string, string]);
}

describe('B970/B979 反例锁与盲区闭合', () => {
  it('① 干键表返回支位是正确范式（抽样）', () => {
    const src = read('src/engine/bazi/bazi_engine.ts');
    for (const varName of ['wenchangMap', 'tianyiMap', 'jinyuMap', 'liuxiaMap', 'hongyanMap']) {
      const dm = new RegExp(varName + '[^=]*=\\s*\\{(.*?)\\}', 's').exec(src);
      expect(dm, `${varName} 应存在`).toBeTruthy();
      const vals = [...dm![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
      expect(vals.filter((v) => v.length === 1 && ZHI.includes(v)).length).toBeGreaterThan(0);
    }
  });

  it('② 天德四维表属有意设计（防误补全为 12 键）', () => {
    const src = read('src/engine/bazi/bazi_engine.ts');
    for (const varName of ['tiandeMap3', 'tiandeMap', 'tiandeMap2']) {
      const dm = new RegExp(varName + '[^=]*=\\s*\\{(.*?)\\}', 's').exec(src);
      expect(dm, `${varName} 应存在`).toBeTruthy();
      const keys = [...dm![1].matchAll(/"([^"]+)"\s*:/g)].map((x) => x[1]).filter((k) => ZHI.includes(k));
      expect(keys.sort(), `${varName} 应恰为四维`).toEqual(['午', '卯', '子', '酉'].sort());
    }
    expect(src).toContain('monthgan:tiande');
  });

  it('③ 八字两文件：模式 A（map 干值 vs 支）零残留', () => {
    for (const f of ['src/engine/bazi/bazi_engine.ts', 'src/engine/bazi/shensha_calc.ts']) {
      const dead = findGanVsZhiDeadRules(read(f));
      expect(dead, `${f} 存在死规则：${dead.join(', ')}`).toEqual([]);
    }
  });

  it('④ 全仓：模式 B（内联数组 / 常量互斥）零残留（B979 闭合 B978 盲区）', () => {
    const offenders: string[] = [];
    for (const [f, src] of engineSources()) {
      const hits = findInlineDomainMismatch(src);
      if (hits.length) offenders.push(`${f}: ${hits.join(', ')}`);
    }
    expect(offenders, `存在域错配死规则：\n${offenders.join('\n')}`).toEqual([]);
  });

  it('⑤ 七政/紫微侧两类模式同样零残留', () => {
    const offenders: string[] = [];
    for (const [f, src] of engineSources()) {
      if (!/^src\/engine\/(qizheng|ziwei)\//.test(f)) continue;
      const a = findGanVsZhiDeadRules(src);
      const b = findInlineDomainMismatch(src);
      if (a.length || b.length) offenders.push(`${f}: ${[...a, ...b].join(', ')}`);
    }
    expect(offenders).toEqual([]);
  });

  it('⑥ 已知死规则类（B969/B978）确已清零且留注在案', () => {
    const src = read('src/engine/bazi/bazi_engine.ts');
    expect(src).toContain('B969 废置留注');
    expect(src).toContain('B978 废置留注');
    expect(src).not.toContain('["甲", "乙"].includes(palaceZhi)');
  });
});
