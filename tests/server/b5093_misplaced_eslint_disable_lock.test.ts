/**
 * B5093 —— **「墙上的豁免」：`eslint-disable-next-line` 写在代码后面 = 一点也没豁免**
 *
 * 现场（2026-11-25，`QiFieldSimView.tsx:267`）：
 * ```ts
 * useEffect(() => { draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps *\/ }, [layers, …]);
 * ```
 * `disable-next-line` 的语义是"**下一行**"——写在行尾时它管的是**下一行**，不是自己这一行。
 * 结果有两层，第二层更毒：
 * 1. 该行的 `exhaustive-deps`（`draw`）照报 ⇒ 豁免没生效；
 * 2. 它**实际豁免掉了下一行**（`clearTrail` 的那个 effect）⇒ 那条警告被**静默压住**，
 *    谁也不知道它存在（本轮修好位置后它立刻浮出来）。
 * 而 ESLint **不会**把它报成 unused ⇒ 代码看起来"已豁免"（B5083 同族：墙上的豁免比没豁免更危险）。
 *
 * 判据是**结构**的：行内出现 `eslint-disable` 时，注释之前只允许空白。
 */
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
// B5094c：判据已抽到**无副作用**模块 —— 从脚本文件 import 会顺带跑一遍 eslint（40s）
import { findMisplacedSuppressions } from '../../scripts/lib/eslint_suppressions.mjs';

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'b5093-'));
const write = (dir: string, name: string, body: string) => {
  const p = path.join(dir, name);
  fs.writeFileSync(p, body, 'utf8');
  return p;
};

/**
 * B5097 —— 本文件要**真跑一遍 eslint**（~50–95s）外加两次 spawn；默认 60s 必假红。
 * 超时与断言失败是**两种红**（B4961）：这几条的断言一直是对的，只是被默认 60s 卡住。
 */
vi.setConfig({ testTimeout: 300_000 });

describe('B5093 eslint-disable 未独占一行 ⇒ 不生效', () => {
  it('锁1：写在代码后面 ⇒ 被抓到（行号正确）', () => {
    const dir = tmpDir();
    const p = write(dir, 'a.ts', [
      'const x = 1;',
      'useEffect(() => { draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);',
    ].join(String.fromCharCode(10)));
    const hits = findMisplacedSuppressions([p]);
    expect(hits).toHaveLength(1);
    expect(hits[0].line).toBe(2);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁2（反证·不许冤枉好人）：独占一行的 `//` / 块注释 `/*` / 块注释续行 `*` 都不算', () => {
    const dir = tmpDir();
    const p = write(dir, 'b.ts', [
      '// eslint-disable-next-line react-hooks/exhaustive-deps',
      'useEffect(() => { draw(); }, []);',
      '/* eslint-disable-next-line react-hooks/exhaustive-deps */',
      'useEffect(() => { draw2(); }, []);',
      '/**',
      ' * 说明里引用 `eslint-disable-next-line` 这种写法也是合法的',
      ' */',
    ].join(String.fromCharCode(10)));
    expect(findMisplacedSuppressions([p])).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁3：反引号里的只是**文字引用**（本仓注释大量引用指令名）⇒ 不算', () => {
    const dir = tmpDir();
    const p = write(dir, 'c.ts', [
      'const note = "把 `eslint-disable-next-line` 写到独占一行才行";',
    ].join(String.fromCharCode(10)));
    expect(findMisplacedSuppressions([p])).toEqual([]);
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('锁4（真实树）：当前 0 处未独占一行', () => {
    // B3897：该脚本是**证据写手** —— 测试里跑它必须把落点指到 fixtures，否则会改写 git 跟踪的证据
    const out = execFileSync(process.execPath, ['scripts/audit_lint_errors.mjs', '--json'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      timeout: 900_000,
      env: { ...process.env, LINT_EVIDENCE: 'tests/fixtures/_audit_b5093/lint.json' },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.misplacedCount, JSON.stringify(j.misplacedSuppressions)).toBe(0);
  });

  it('锁5（接线·本批修的那处）：`draw` 与 `clearTrail` 各有一条独占一行的豁免', () => {
    const src = fs.readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf8').split(String.fromCharCode(10));
    const find = (needle: string) => src.findIndex((l) => l.includes(needle) && l.includes('useEffect('));
    const drawLine = find('draw(); }, [layers, hour, year, inlets, selectedId, scale]');
    const clearLine = find('clearTrail(); }, [canvasSize.w, canvasSize.h]');
    expect(drawLine).toBeGreaterThan(0);
    expect(clearLine).toBeGreaterThan(0);
    // 两条各有一条 disable 紧贴其上一行
    for (const ln of [drawLine, clearLine]) {
      expect(src[ln - 1].trim()).toBe('// eslint-disable-next-line react-hooks/exhaustive-deps');
    }
    // 旧的行尾写法不许复活
    expect(src.some((l) => l.includes('draw(); /* eslint-disable'))).toBe(false);
  });
});
