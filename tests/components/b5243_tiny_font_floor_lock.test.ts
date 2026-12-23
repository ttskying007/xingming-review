/**
 * B5243 —— **字号棘轮的判据有洞：只禁 8|9px，而 7px/6px 存在且没被地板盖住**
 *
 * 现场：`src/index.css` 的地板只把 `.text-[8px]`/`[9px]` 覆盖成 11px（B5096），
 * `eslint` 的 `no-restricted-syntax` 也只禁 `text-[8px]`/`[9px]`。
 * 而源码里还有 **21 处 `text-[7px]` + 5 处 `text-[6px]`** ——
 * **比被禁的更小，反而没人管**：屏幕上就是 6–7px 的真字
 * （阴宅「最低项 N 分 为什么」的理由行正是 `text-[7px]`，B5242 刚动过那里）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/** 用**本地** eslint 二进制（`npx eslint` 会重新解析依赖，实测在本仓会加载出错） */
function localEslint(): string[] {
  // 直接 `node <eslint 入口>`：绕开 Windows 的 .cmd/shell 与 npx 重新解析依赖两个坑
  return [process.execPath, 'node_modules/eslint/bin/eslint.js'];
}

function srcFiles(): string[] {
  return execFileSync('git', ['ls-files', 'src'], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f.endsWith('.tsx') || f.endsWith('.ts') || f.endsWith('.css'));
}

describe('B5243 小字号地板与棘轮', () => {
  it('① 源码里不存在 text-[5px]~[7px]（已统一改 11px）', () => {
    const offenders: string[] = [];
    for (const f of srcFiles()) {
      const s = fs.readFileSync(f, 'utf8');
      for (const m of s.matchAll(/text-\[([0-9])px\]/g)) {
        if (Number(m[1]) <= 7) offenders.push(`${f}: text-[${m[1]}px]`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('② eslint 规则禁止 5~9px（不只是 8|9）', () => {
    const cfg = fs.readFileSync('eslint.config.mjs', 'utf8');
    expect(cfg).toContain('[5-9]px');
    expect(cfg).not.toContain('[89]px');
    expect(cfg).toContain('B5243');
  });

  it('③ CSS 地板覆盖 5~9px（纯防御：第三方/遗留标记落进来也仍可读）', () => {
    const css = fs.readFileSync('src/index.css', 'utf8');
    const BS = String.fromCharCode(92);
    for (const px of [5, 6, 7, 8, 9]) {
      expect(css, `缺 .text-\\[${px}px\\] 地板`).toContain(`.text-${BS}[${px}px${BS}]`);
    }
  });

  it('④ 反证·真跑 eslint：含 text-[7px] 的代码必须报「字号过小」', () => {
    const code = 'export const A = () => <span className="text-[7px]">x</span>;';
    let out = '';
    try {
      out = execFileSync(localEslint()[0], localEslint().slice(1).concat([ '--stdin', '--stdin-filename', 'src/__b5243_probe.tsx', '-f', 'stylish']), {
        encoding: 'utf8',
        timeout: 180_000,
        input: code,
      });
    } catch (e) {
      out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
    }
    expect(out).toContain('字号过小');
  });

  it('⑤ 反证·8px/9px 仍在禁止范围内（老口径没被放宽掉）', () => {
    for (const px of [8, 9]) {
      let out = '';
      try {
        out = execFileSync(localEslint()[0], localEslint().slice(1).concat([ '--stdin', '--stdin-filename', 'src/__b5243_probe.tsx', '-f', 'stylish']), {
          encoding: 'utf8',
          timeout: 180_000,
          input: `export const A = () => <span className="text-[${px}px]">x</span>;`,
        });
      } catch (e) {
        out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
      }
      expect(out, `text-[${px}px] 应仍被禁`).toContain('字号过小');
    }
  });
});
