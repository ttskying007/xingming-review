/**
 * B973 永久测试：死代码/表缺口扫描的**跨系护栏**（七政四余 / 紫微）
 *
 * 背景：B969/B970 在**八字**侧用「map 干值却与支比较」模式连出 3 处真死代码，
 * 并用「支值比干」「月支键不足」两类反例锁住误改风险。本批把同一方法**平移到
 * 七政四余与紫微**验证跨系有效性：
 *
 *   · 模式 A（干值表 vs 支比较）：七政命中 2 处，**均为合法** —— `qizheng_liunian_helpers`
 *     的干键表返回**支位**（`table[dayGan] || []` 等），属正确范式（同八字文昌/天乙）。
 *   · 模式 B（支键表键数 < 12）：七政/紫微**零命中**（无缺月表）。
 *   → 结论：**七政/紫微侧无缺陷**；方法可跨系平移且不产生噪音。
 *
 * 本测试把上述结论固化为护栏：日后若在七政/紫微引入同类死规则或残缺表，扫描即失败。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ZHI = [...'子丑寅卯辰巳午未申酉戌亥'];
const GAN = [...'甲乙丙丁戊己庚辛壬癸'];

function moduleSources(base: string): Array<[string, string]> {
  const dir = join(ROOT, base);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.ts'))
    .map((f) => [`${base}/${f}`, readFileSync(join(dir, f), 'utf8')] as [string, string]);
}

/** 模式 B：支键表（年/月/日支索引）键数 < 12 —— 缺月表（季节组等有意设计须显式豁免） */
function findIncompleteZhiTables(src: string): string[] {
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const m = /([A-Za-z_]\w*)\[(?:ctx\.)?(yearZhi|monthZhi|dayZhi)\]/.exec(lines[i]);
    if (!m) continue;
    const varName = m[1];
    if (seen.has(varName)) continue;
    const ctx = lines.slice(Math.max(0, i - 30), i + 1).join('\n');
    const dm = new RegExp(varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^=]*=\\s*\\{(.*?)\\}', 's').exec(ctx);
    if (!dm) continue;
    const keys = [...dm[1].matchAll(/"([^"]+)"\s*:/g)].map((x) => x[1]).filter((k) => ZHI.includes(k));
    if (keys.length && new Set(keys).size < 12) { seen.add(varName); out.push(`${varName}@L${i + 1}`); }
  }
  return out;
}

/** 模式 A：干值表被拿去比支（死规则类） */
function findGanTableVsZhi(src: string): string[] {
  const lines = src.split(/\r?\n/);
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /([A-Za-z_]\w*)\[(?:ctx\.)?(?:yearZhi|monthZhi|dayZhi)\]\s*(?:\|\|\s*\[\])?\.includes\((?:palaceZhi|zhi|branch)\)/.exec(lines[i]);
    if (!m) continue;
    const varName = m[1];
    const ctx = lines.slice(Math.max(0, i - 30), i + 1).join('\n');
    const dm = new RegExp(varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^=]*=\\s*\\{(.*?)\\}', 's').exec(ctx);
    if (!dm) continue;
    const vals = [...dm[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    if (vals.length && vals.every((v) => v.length === 1 && GAN.includes(v))) out.push(`${varName}@L${i + 1}`);
  }
  return out;
}

describe('B973 跨系护栏：七政四余 / 紫微', () => {
  it('七政/紫微 无「干值表 vs 支比较」死规则', () => {
    for (const base of ['src/engine/qizheng', 'src/engine/ziwei']) {
      for (const [path, src] of moduleSources(base)) {
        const hits = findGanTableVsZhi(src);
        expect(hits, `${path} 存在死规则：${hits.join(', ')}`).toEqual([]);
      }
    }
  });

  it('七政/紫微 无支键表缺月（表键 < 12）', () => {
    for (const base of ['src/engine/qizheng', 'src/engine/ziwei']) {
      for (const [path, src] of moduleSources(base)) {
        const hits = findIncompleteZhiTables(src);
        expect(hits, `${path} 存在缺月表：${hits.join(', ')}`).toEqual([]);
      }
    }
  });

  it('七政干键表返回支位属合法范式（抽样：qizheng_liunian_helpers）', () => {
    const src = readFileSync(join(ROOT, 'src/engine/qizheng/qizheng_liunian_helpers.ts'), 'utf8');
    // 该文件确有 table[dayGan] 形态
    expect(/table\[dayGan\]/.test(src)).toBe(true);
  });

  it('八字侧同类扫描护栏仍生效（B969/B970 结论不回退）', () => {
    const src = readFileSync(join(ROOT, 'src/engine/bazi/bazi_engine.ts'), 'utf8');
    expect(/\.includes\(palaceZhi\)/.test(src)).toBe(true); // 仍存在合法用法的 includes
    expect(findGanTableVsZhi(src), '八字宫层死规则须保持清零').toEqual([]);
  });
});
