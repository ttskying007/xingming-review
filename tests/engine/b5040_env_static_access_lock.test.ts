import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B5040 —— **客户端环境变量必须用「字面量成员访问」**（动态 key 在产物里读不到）
 *
 * 实测依据（B5038 + 本轮）：
 * - `viteEnvValue('KEY')` 走 `import.meta.env[key]`（**动态下标**）⇒ Vite 不内联 ⇒ 生产恒为 `''`；
 * - 产物里 `VITE_DEM_ALLOW_OVERVIEW":` / `VITE_SUPABASE_URL":` **一个 chunk 都没有**（改前）；
 * - 改成 `import.meta.env?.KEY` 后，带值构建能验到字面量（`"1"` / `probe.example`）落进产物。
 *
 * ⇒ 后果此前是静默的：`DEM_ALLOW_OVERVIEW`（文档写"可用它放行概览层"）**恒 false**、
 *   `getSupabaseClient()` **永远 null**（不是"没配"，是"配了也读不到"）。
 */

const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p, out); continue; }
    if (/\.(ts|tsx)$/.test(e.name)) out.push(p.split(path.sep).join('/'));
  }
  return out;
};

describe('B5040 客户端 env 读取方式', () => {
  it('① 已修的两处都是字面量成员访问', () => {
    const dem = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    expect(dem).toContain('import.meta.env?.VITE_DEM_ALLOW_OVERVIEW');
    const sb = fs.readFileSync('src/services/supabase_client.ts', 'utf8');
    expect(sb).toContain('import.meta.env?.VITE_SUPABASE_URL');
    expect(sb).toContain('import.meta.env?.VITE_SUPABASE_ANON_KEY');
  });

  it('② 反证：src 里不许再出现常量字符串形式的 viteEnvValue 调用（动态下标读不到）', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      const s = fs.readFileSync(f, 'utf8');
      // 只查**代码行**（注释里举例不算）
      for (const line of s.split(String.fromCharCode(10))) {
        const t = line.trim();
        if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;
        if (/viteEnvValue\(\s*'[A-Z0-9_]+'/.test(line) || /viteEnvValue\(\s*"[A-Z0-9_]+"/.test(line)) bad.push(`${f}: ${t.slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('③ 保留的服务端用途仍在（`viteEnv()` 本身不能删，服务端 bundle 需要 try/catch）', () => {
    const s = fs.readFileSync('src/utils/vite_env.ts', 'utf8');
    expect(s).toContain('export function viteEnv');
    expect(s).toContain('catch');
  });

  it('④ 反证：判据不是恒真 —— 造一行动态用法必须被抓', () => {
    const fake = "const x = viteEnvValue('VITE_XX_YY');";
    expect(/viteEnvValue\(\s*'[A-Z0-9_]+'/.test(fake)).toBe(true);
  });
});
