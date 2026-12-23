/**
 * B5274 —— **服务端有、前端不调的端点必须分类**
 *
 * 由来：B5273 修好 `/api/rectify-time` 之后一查 —— **前端零引用**。同类的还有 14 个。
 * 它们不一定是缺陷（旧版单体系 / 运维 / 程序化入口），但"哪个是哪种"必须写清楚，
 * 否则下一个人会以为"这功能在 UI 上"。
 *
 * 实测：`server.ts` + `server/routes` 共 34 个端点，**15 个前端零引用，全部已分类**。
 * 其中 `/api/rectify-time` 是**已登记缺口**：确定性部分（12 候选）在引擎侧能跑，前端没入口。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const SRC = 'scripts/audit_api_client_orphans.mjs';

describe('B5274 端点可达性', () => {
  it('① 真跑：15 个零引用端点全部已分类（exit 0）', () => {
    const out = execFileSync(process.execPath, [SRC, '--gate'], { encoding: 'utf8', timeout: 120_000 });
    expect(out).toMatch(/前端零引用 \d+（均已分类 \d+）/);
    const m = /前端零引用 (\d+)（均已分类 (\d+)）/.exec(out);
    expect(Number(m![1])).toBe(Number(m![2]));
  });

  it('② 反证：造一个"未分类端点"的假 server ⇒ exit 1', () => {
    const r = execFileSync(process.execPath, ['-e', `
      const fs=require('fs');
      fs.mkdirSync('_tmp_b5274/server/routes',{recursive:true});
      fs.mkdirSync('_tmp_b5274/src',{recursive:true});
      fs.writeFileSync('_tmp_b5274/server.ts', 'app.post("/api/__tmp_orphan_x", (req,res)=>{});');
      fs.writeFileSync('_tmp_b5274/src/x.ts', 'export const a = 1;');
      fs.writeFileSync('_tmp_b5274/package.json','{"scripts":{}}');
    `], { encoding: 'utf8', cwd: process.cwd() });
    let code = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, [path.resolve(SRC), '--gate'], { encoding: 'utf8', cwd: `${process.cwd()}/_tmp_b5274`, timeout: 60_000 });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      out = String((e as { stdout?: string }).stdout ?? '') + String((e as { stderr?: string }).stderr ?? '');
    } finally {
      fs.rmSync('_tmp_b5274', { recursive: true, force: true });
    }
    expect(code).toBe(1);
    expect(out).toContain('/api/__tmp_orphan_x');
    void r;
  });

  it('③ rectify-time 必须被标成"已登记缺口"（不是悄悄没人用）', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    const i = src.indexOf("'/api/rectify-time'");
    expect(i).toBeGreaterThan(0);
    const line = src.slice(i, src.indexOf('\n', i));
    expect(line).toContain('缺口');
  });

  it('④ `--json` 出口可解析', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_api_client_orphans.mjs', '--json'], { encoding: 'utf8', timeout: 120_000 });
    const j = JSON.parse(out.slice(out.indexOf('{'))) as { orphans: number; unclassified: string[] };
    expect(j.unclassified).toEqual([]);
    expect(j.orphans).toBeGreaterThan(10);
  });
});
