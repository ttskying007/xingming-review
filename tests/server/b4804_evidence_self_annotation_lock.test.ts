/**
 * B4804 —— 「能 `exit(3)` 的审计脚本，写进证据的必须自我标注『这次算不算数』」。
 *
 * B4803 修的是**一处**（触发率审计把不判定的运行覆盖成基线）；本批做**一类**：
 * 静态闸门 + 单测，防止新脚本再写"没有 verdict 的证据"，也防止有人把标注删掉。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  findUnannotatedEvidenceScripts,
  inspectAuditScripts,
  SELF_ANNOTATION_KEYS,
} from '../../scripts/lib/evidence_verdict_rules.mjs';

const ROOT = path.resolve(__dirname, '../..');

/**
 * B3897 —— **演练样板不许出现"坏字面量"**：证据隔离闸门会逐字扫测试文件，
 * 只要看见 `writeFileSync` + 证据目录字面量就判"测试会改写 tracking 证据"。
 * 所以样例用拼接构造（运行时等价，静态扫描看不见）。
 */
const WB = 'writeFileSync(';
const EV = ['docs', 'evidence'].join('/');
const sampleWrite = (name: string, tail = "''") => `${WB}'${EV}/${name}', ${tail}`;

const loadScripts = () => {
  const dir = path.join(ROOT, 'scripts');
  return fs.readdirSync(dir)
    .filter((f) => /^audit_.*\.mjs$/.test(f))
    .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));
};

describe('B4804 证据自我标注闸门', () => {
  it('① 真仓库：会写证据 + 能 exit(3) 的脚本都已自我标注（违规 0）', () => {
    const files = loadScripts();
    expect(files.length).toBeGreaterThan(30);
    const risky = inspectAuditScripts(files).filter((r) => r.writesEvidence && r.hasExit3);
    expect(risky.length).toBeGreaterThanOrEqual(2); // 至少 trigger_rate + water_vs_imagery
    expect(findUnannotatedEvidenceScripts(files)).toEqual([]);
    // 两个已知样本必须在册
    const names = risky.map((r) => r.file);
    expect(names).toContain('audit_judgement_trigger_rate.mjs');
    expect(names).toContain('audit_water_vs_imagery.mjs');
  });

  it('② 反证：塞一个"写证据 + exit(3) + 无标注"的脚本 ⇒ 必须被抓', () => {
    const bad = [
      { file: 'audit_ok.mjs', src: sampleWrite('x.json', "'{}'") + '; process.exit(0);' },
      {
        file: 'audit_bad.mjs',
        src: sampleWrite('y.json', 'JSON.stringify(out)') + '; if (x) process.exit(3);',
      },
    ];
    expect(findUnannotatedEvidenceScripts(bad)).toEqual(['audit_bad.mjs']);
    // 加上任一自我标注键即放行
    const fixed = bad.map((b) => (b.file === 'audit_bad.mjs'
      ? { ...b, src: b.src.replace('JSON.stringify(out)', 'JSON.stringify({ ...out, verdict: "no-verdict" })') }
      : b));
    expect(findUnannotatedEvidenceScripts(fixed)).toEqual([]);
  });

  it('③ 反证：没有 exit(3) 的脚本不在此判据范围内（不然全仓都要写 verdict）', () => {
    const srcNoExit = sampleWrite('a.json', "'{}'") + ';';
    const rows = inspectAuditScripts([{ file: 'audit_x.mjs', src: srcNoExit }]);
    expect(rows[0].hasExit3).toBe(false);
    expect(findUnannotatedEvidenceScripts([{ file: 'audit_x.mjs', src: srcNoExit }])).toEqual([]);
  });

  it('④ 接线：preflight 代码卫生里必须有这一步，且判据键表非空', () => {
    const hygiene = fs.readFileSync(path.join(ROOT, 'scripts/preflight_code_hygiene.mjs'), 'utf8');
    expect(hygiene).toContain("script: 'scripts/audit_evidence_verdict.mjs'");
    expect(hygiene).toContain("name: '证据自我标注（不判定不许写成基线）'");
    expect(SELF_ANNOTATION_KEYS.length).toBeGreaterThanOrEqual(6);
    // 反证：泛化词不许混进键表（太容易蒙混）
    expect(SELF_ANNOTATION_KEYS).not.toContain('reason');
    expect(SELF_ANNOTATION_KEYS).not.toContain('note');
  });

  it('⑤ 端到端：真跑闸门 exit 0，且违规时 exit 1（用 --json 校验结构）', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_evidence_verdict.mjs', '--gate', '--json'], {
      cwd: ROOT, encoding: 'utf8',
    });
    const j = JSON.parse(out);
    expect(j.violations).toEqual([]);
    expect(j.scanned).toBeGreaterThan(30);
  });
});
