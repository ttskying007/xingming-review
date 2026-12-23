/**
 * B3590b 锁：批命子项目「提示词键名」契约
 *
 * 为什么值得锁：批命的系统提示词集中在 `批命/prompts.ts`，代码里以 `prompts.XXX` 取用。
 * 键名写错**不会** tsc 报错（对象是 `as const` 之外的普通对象 + any 取用路径很多），
 * 运行时只会得到 `undefined` → 拼接出 `"undefined\n任务：…"` → AI 输出跑偏，而界面看不出异常。
 * 这类"静默降质"只能靠从源码反推：**代码引用的每个键，prompts 里都必须存在**。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { prompts } from '../../批命/prompts.ts';

const ROOT = path.resolve(process.cwd(), '批命');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe('B3590b 批命提示词契约', () => {
  it('锁1：源码里引用的每个 prompts.KEY 都真实存在（typ o 会静默降质）', () => {
    const files = walk(ROOT);
    const used = new Map<string, string[]>();
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/prompts\.([A-Z0-9_]+)/g)) {
        const key = m[1];
        if (!used.has(key)) used.set(key, []);
        used.get(key)!.push(path.relative(ROOT, f));
      }
    }
    expect(used.size).toBeGreaterThan(0);
    const missing = [...used.entries()].filter(([k]) => !(k in (prompts as Record<string, unknown>)));
    expect(
      missing.map(([k, where]) => `${k}（引用自 ${[...new Set(where)].join(', ')}）`),
      '引用了不存在的提示词键',
    ).toEqual([]);
  });

  it('锁2：核心提示词非空且不是占位符（防"清空后忘补"）', () => {
    const keys = ['PROMPT_ROLE', 'PROMPT_LOGIC_STEP_1', 'PROMPT_LOGIC_STEP_2', 'PROMPT_LOGIC_DETAILED'];
    for (const k of keys) {
      const v = (prompts as Record<string, unknown>)[k];
      expect(typeof v, `${k} 必须是字符串`).toBe('string');
      expect((v as string).trim().length, `${k} 不能为空`).toBeGreaterThan(50);
      expect(v as string, `${k} 不该是占位符`).not.toMatch(/TODO|待补|placeholder/i);
    }
  });
});
