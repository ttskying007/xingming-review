/**
 * B5118 —— **审计脚本不许是孤儿**（写好了但没人跑 = 没有闸门，B5080 的教训）
 *
 * 现场（2026-11-26）：`scripts/` 下 75 个 `audit_` / `check_` 开头的脚本里，
 * **9 个既不是 npm script，也没被任何执行器调用** —— 只能靠“记得路径”手跑。
 * 其中两个（`audit_yin_details_consumption` / `audit_yang_details_consumption`）
 * 正是覆盖面文档里「阴宅/阳宅 details 字段无读者 = 0」那两条结论的依据，
 * 而它们连入口都没有 ⇒ 结论一旦需要复核，没人找得到怎么跑。
 *
 * 更隐蔽的一层：`audit_gate_coverage` **只枚举 npm scripts**，所以孤儿在它那里**根本不存在**
 * —— “未覆盖 0” 是真的，但它没在看这 9 个。
 *
 * 本批：①9 个全部注册成 npm script；②`audit:client-api-routes` 修掉误报后**接进 preflight**；
 * ③其余 8 个进 `MANUAL_OK` 并逐条写明“为什么不进 preflight”。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PKG = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const PKG_TEXT = JSON.stringify(PKG.scripts);

const scriptFiles = fs.readdirSync('scripts').filter((f) => /^(audit|check)_.*\.mjs$/.test(f));
const scriptTexts: Record<string, string> = {};
for (const f of fs.readdirSync('scripts')) {
  if (/\.(mjs|ts)$/.test(f)) scriptTexts[f] = fs.readFileSync(path.join('scripts', f), 'utf8');
}

/** 是否有“可执行”引用（npm script 或 被别的脚本调用）——docs/evidence 里的历史提及不算 */
function reachable(file: string): boolean {
  if (PKG_TEXT.includes(file)) return true;
  return Object.entries(scriptTexts).some(([k, v]) => k !== file && v.includes(file));
}

describe('B5118 审计脚本不许是孤儿', () => {
  it('① `scripts/audit_` / `check_` 开头的脚本没有一个「零可执行引用」', () => {
    const orphans = scriptFiles.filter((f) => !reachable(f));
    expect(orphans, `这些脚本只能靠记得路径手跑：${orphans.join(', ')}`).toEqual([]);
  });

  it('② 9 个此前孤儿已注册为 npm script（名字可核对）', () => {
    const expected: Record<string, string> = {
      'audit:bazi-source-quotes': 'scripts/audit_bazi_source_quotes.mjs',
      'audit:client-api-routes': 'scripts/audit_client_api_routes.mjs',
      'audit:report-payload': 'scripts/audit_report_payload.mjs',
      'audit:water-valley': 'scripts/audit_water_valley_alignment.mjs',
      'audit:ziwei-pattern-anchors': 'scripts/audit_ziwei_pattern_anchors.mjs',
      'audit:yin-details-consumption': 'scripts/audit_yin_details_consumption.mjs',
      'audit:yang-details-consumption': 'scripts/audit_yang_details_consumption.mjs',
      'check:llm-endpoints': 'scripts/check_llm_endpoints.mjs',
      'check:local-http-no-proxy': 'scripts/check_local_http_no_proxy.mjs',
    };
    for (const [name, file] of Object.entries(expected)) {
      expect(PKG.scripts[name], `缺 npm script ${name}`).toContain(file);
    }
  });

  it('③ `audit:client-api-routes` 进了 preflight 自动执行器（0.6s、纯静态，够便宜）', () => {
    const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');
    expect(hygiene).toContain('scripts/audit_client_api_routes.mjs');
  });

  it('④ 反证·那个审计的误报已修：注释里的 `/api/health.*` 不再被当路由', () => {
    const src = fs.readFileSync('scripts/audit_client_api_routes.mjs', 'utf8');
    expect(src).toContain("import { stripCommentLines } from './lib/comment_strip.mjs'");
    expect(src).toContain('stripCommentLines(readFileSync(f');
    // 且它现在真的通过（61 个客户端路径全命中）
    const { execFileSync } = require('node:child_process');
    // B5576：证据落点进临时目录（否则跑一次测试就改写仓库内跟踪证据）
    const out = execFileSync(process.execPath, ['scripts/audit_client_api_routes.mjs'], {
      encoding: 'utf8',
      env: { ...process.env, XMSY_EVIDENCE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'b5118-evidence-')) },
    });
    const j = JSON.parse(out.slice(out.indexOf('{')));
    expect(j.ok).toBe(true);
    expect(j.unmatched).toEqual([]);
  });

  it('⑤ 其余 8 个都在 `MANUAL_OK` 里有理由（不是“挂个名”）', () => {
    const cov = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');
    for (const name of [
      'audit:bazi-source-quotes', 'audit:report-payload', 'audit:water-valley',
      'audit:ziwei-pattern-anchors', 'audit:yin-details-consumption',
      'audit:yang-details-consumption', 'check:llm-endpoints', 'check:local-http-no-proxy',
    ]) {
      const i = cov.indexOf(`'${name}':`);
      expect(i, `MANUAL_OK 缺 ${name}`).toBeGreaterThan(-1);
      const line = cov.slice(i, cov.indexOf('\n', i));
      // 理由必须够长（写清“为什么”，而不是“按需”两个字）
      expect(line.length, `${name} 的理由太短：${line}`).toBeGreaterThan(60);
    }
  });
});
