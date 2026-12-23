import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';

/**
 * B4999 —— **B4998 的结论要能复跑**（台账里不许留占位符命令）
 *
 * B4998 写了体积普查的结论（75.6MB / PNG 占 96% / 未引用 JSON 仅 0.4MB ⇒ 不清理），
 * 但复跑命令是内联 `node -e "..."` 的省略写法 —— 等于**下次没人能重现**（B4418/B4963 的同一条：
 * 文档里的命令必须真实可执行）。本批把它做成脚本 + npm 入口。
 */

const SRC = 'scripts/audit_evidence_size.mjs';

describe('B4999 证据体积审计工具', () => {
  it('① 真跑 --json：给出文件数、总量、按扩展名分组（含引用计数）', () => {
    const out = execFileSync(process.execPath, [SRC, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.files).toBeGreaterThan(100);
    expect(j.totalMb).toBeGreaterThan(1);
    expect(j.byExt.length).toBeGreaterThan(2);
    const png = j.byExt.find((r: { ext: string }) => r.ext === '.png');
    expect(png, 'PNG 分组必须存在（B4998 的主角）').toBeTruthy();
    expect(png.n).toBeGreaterThan(10);
    // 引用计数是"人眼 vs 机器"的分界，必须有
    expect(typeof png.referenced).toBe('number');
    expect(png.referenced).toBeLessThan(png.n); // 未引用截图确实存在（B4998：它们是人眼唯一的证据）
  });

  it('② 判据不是"未引用就红"——B4998 的结论是"不清理"', () => {
    const out = execFileSync(process.execPath, [SRC, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.ok).toBe(true);          // 有未引用文件，但仍判 ok
    expect(j.unrefMb).toBeGreaterThan(0);
    expect(j.limitMb).toBeGreaterThan(j.totalMb);
  });

  it('③ 未知参数 exit 2（不静默吞掉 —— B3947/B4461）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, [SRC, '--bogus'], { encoding: 'utf8', stdio: 'pipe' });
    } catch (e) {
      code = (e as { status?: number }).status ?? -1;
    }
    expect(code).toBe(2);
  });

  it('④ 反证：阀值极小 ⇒ --gate 必须红（否则"阀值"是摆设）', () => {
    let code = 0;
    try {
      execFileSync(process.execPath, [SRC, '--gate'], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, EVIDENCE_SIZE_LIMIT_MB: '1' } });
    } catch (e) {
      code = (e as { status?: number }).status ?? -1;
    }
    expect(code).toBe(1);
  });

  it('⑤ `docs/evidence` 的 PNG 确实占大头（结论的理由要可复算）', () => {
    const out = execFileSync(process.execPath, [SRC, '--json'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const j = JSON.parse(out);
    const pngMb = j.byExt.find((r: { ext: string }) => r.ext === '.png').mb;
    expect(pngMb / j.totalMb).toBeGreaterThan(0.7); // B4998：96%
  });
});
