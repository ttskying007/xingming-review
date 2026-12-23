import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4859 —— 审计脚本**不剥注释**导致"真零引用 1 → 0 是假的"
 *
 * 现场（本批收尾最后一项时抓到）：
 *   我在 `pdf_export.ts` 写了一句说明「同名的 `generateLimitReport()` 是 ASCII 文本版」
 *   → 审计脚本的 `indexCalls` 把**注释里的 `xxx(`** 也算调用
 *   → 零引用的 `generateLimitReport` 被判 `used` ⇒ 报告"真零引用 0"。
 *
 * 剥注释后真相：**有调用 2075 → 2058（−17）｜ 仅 barrel 117 → 119｜ 仅测试 183 → 194｜
 * 已知未接线 79 → 82｜ 真零引用 0 → 1（`recalculateAfterMove`）**。
 *
 * 那 1 个是真缺口（拖拽重算）但**接不上**：`ResidentialEditor` 只拿轻量 props，
 * 而 `recalculateAfterMove` 需要完整 `ResidentialLayoutDesign` ⇒ 标 `@unwired`（带理由）。
 */

const SCRIPT = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
const TMP = path.join(os.tmpdir(), `b4859_unused_${process.pid}.json`);

function run() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

describe('B4859 审计判据必须剥注释', () => {
  it('① 源码：`indexCalls` 里必须先剥块注释与整行注释', () => {
    expect(SCRIPT).toContain('const noBlock = s.replace(');
    expect(SCRIPT).toContain('const noComments = noBlock.replace(');
    // 剥注释那行必须在「抹定义头」之前（否则定义头里的名字仍在注释里）
    const noBlockIdx = SCRIPT.indexOf('const noBlock = s.replace(');
    const cleanedIdx = SCRIPT.indexOf('const cleaned = noComments.replace(');
    expect(noBlockIdx).toBeGreaterThan(-1);
    expect(cleanedIdx).toBeGreaterThan(noBlockIdx);
  });

  it('② **反证**：只剥**整行**注释（行尾有 URL 的 `https://` 不能碰）', () => {
    /**
     * 用字符码拼反斜杠（heredoc 会把 `\` 吃成 `\`，B3862/B4253 同坑）：
     * 目标片段 = `^[ 	]*\/\/.*$/gm`
     */
    const BS = String.fromCharCode(92);
    const target = '^[ ' + BS + 't]*' + BS + '/' + BS + '/.*$/gm';
    expect(SCRIPT, `源码应含整行注释正则 ${target}`).toContain(target);
    // 反证：该正则以 `^` 锚定（无锚点的写法会把 URL 后半截当注释删掉）
    const idx = SCRIPT.indexOf(target);
    expect(SCRIPT.slice(Math.max(0, idx - 20), idx)).toContain('replace(/');
  });

  it('③ **行为**：真仓库真零引用 = 0，且 `generateLimitReport` 归 `unwired-known`（不是 used）', () => {
    const j = run();
    expect(j.unused).toBeLessThanOrEqual(0);
    const row = (j.rows as Array<{ name: string; verdict: string }>).find((r) => r.name === 'generateLimitReport');
    expect(row, 'generateLimitReport 应在 rows 里').toBeTruthy();
    expect(row!.verdict).toBe('unwired-known');
  });

  it('④ **行为**：`recalculateAfterMove` 也是 `unwired-known`（剥注释后暴露的真缺口 + 已写理由）', () => {
    const j = run();
    const row = (j.rows as Array<{ name: string; verdict: string }>).find((r) => r.name === 'recalculateAfterMove');
    expect(row!.verdict).toBe('unwired-known');
    const src = fs.readFileSync('src/engine/fengshui/yang/residential_layout_engine.ts', 'utf8');
    expect(src).toContain('@unwired 已知未接线（B4859）');
    // 理由必须点到"编辑器拿不到入参"这个事实
    expect(src).toContain('ResidentialEditor');
  });

  it('⑤ **反证**：`b4016` 的反证已改 `-1`（归零后旧的"压到 0"恒绿，B4097 第 7 次）', () => {
    const b4016 = fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8');
    expect(b4016).toContain("expect(run({ UNUSED_EXPORT_BASELINE: '-1' })).toBe(1);");
    expect(b4016).not.toContain("expect(run({ UNUSED_EXPORT_BASELINE: '0' })).toBe(1);");
  });

  it('⑥ **反证**：`pdf_export.ts` 里那句注释仍在（它是本批的"证人"，不许被删掉）', () => {
    const pdf = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
    expect(pdf).toContain('generateLimitReport');
    expect(pdf).toContain('ASCII 文本版');
  });
});
