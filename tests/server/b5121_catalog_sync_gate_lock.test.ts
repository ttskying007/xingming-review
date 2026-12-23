/**
 * B5121 —— **「手工维护的清单 ↔ 代码真源」逐键对拍**（一个闸门管一类）
 *
 * 由来（同一天连撞两次）：
 * - B5119：后台 `API_CATALOG` 把 `/api/customer-profile` 标成 `guard: '-'`（实际有 router 级 `profileGuard`）；
 * - B5120：`RATE_LIMIT_DESC` 注释写「与 RATE_LIMITS 同步维护」，实际少 `roundtable`（11 vs 10）。
 *
 * 两次都是「清单靠人手同步、错了不会报错」。⇒ 抽成纯函数判据 + 一个可复用闸门。
 *
 * **本锁的重点是反证**：把三条判据分别喂“故意改坏的源码文本”，
 * 逐一确认它们**真的会红** —— 否则闸门只是装饰（B5080 的口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  checkApiCatalogGuard, checkRateLimitDesc, checkLicenseModules,
} from '../../scripts/lib/catalog_sync.mjs';

const read = (p: string) => fs.readFileSync(p, 'utf8');

const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of fs.readdirSync(dir)) {
    const p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(n)) out.push(p);
  }
  return out;
};

/** 当前真实树 */
function liveSources() {
  return {
    admin: read('server/routes/admin.ts'),
    routers: {
      'server/routes/customer_profile.ts': read('server/routes/customer_profile.ts'),
      'server/routes/knowledge_base.ts': read('server/routes/knowledge_base.ts'),
      'server/routes/admin.ts': read('server/routes/admin.ts'),
    },
    rateLimit: read('server/middleware/rateLimit.ts'),
    licenseCore: read('server/license_core.ts'),
    licenseStore: read('src/stores/licenseStore.ts'),
    gateFiles: walk('src').map((f) => read(f)),
  };
}

describe('B5121 手工清单 ↔ 代码真源', () => {
  it('① 真实树：三条判据全绿（端点守卫 / 限流快照 / 模块目录）', () => {
    const s = liveSources();
    for (const c of [checkApiCatalogGuard(s), checkRateLimitDesc(s), checkLicenseModules(s)]) {
      expect(c.problems, `${c.name}: ${c.problems.join('；')}`).toEqual([]);
      expect(c.rows, `${c.name} 行数为 0（解析没命中，判据等于关着）`).toBeGreaterThan(0);
    }
  });

  it('② 反证·限流快照少一个桶 ⇒ 必须红（B5120 的原样）', () => {
    const s = liveSources();
    s.rateLimit = s.rateLimit.replace("  roundtable: '6 次/分钟", "  // roundtable: '6 次/分钟");
    const c = checkRateLimitDesc(s);
    expect(c.problems.join('；')).toContain('roundtable');
  });

  it('②b 反证·限流数值被改 ⇒ 必须红（不只是键集）', () => {
    const s = liveSources();
    s.rateLimit = s.rateLimit.replace("geo: '120 次/分钟", "geo: '999 次/分钟");
    const c = checkRateLimitDesc(s);
    expect(c.problems.join('；')).toContain('geo');
  });

  it('③ 反证·有守卫的端点被标成 `-` ⇒ 必须红（B5119 的原样）', () => {
    const s = liveSources();
    s.admin = s.admin.replace(
      "{ method: 'GET', path: '/api/customer-profile', guard: 'PROFILE_QUERY_TOKEN'",
      "{ method: 'GET', path: '/api/customer-profile', guard: '-'",
    );
    const c = checkApiCatalogGuard(s);
    expect(c.problems.join('；')).toContain('/api/customer-profile');
  });

  it('④ 反证·前端大包表与后端不一致 ⇒ 必须红（买了用不了的那一类）', () => {
    const s = liveSources();
    s.licenseStore = s.licenseStore.replace(
      "mingli: ['bazi', 'ziwei', 'qizheng', 'shenshu']",
      "mingli: ['bazi', 'ziwei', 'qizheng']",
    );
    const c = checkLicenseModules(s);
    expect(c.problems.join('；')).toContain('MODULE_FAMILY.mingli');
  });

  it('④b 反证·`<ModuleGate module="foo">`（写错字母）⇒ 必须红', () => {
    const s = liveSources();
    s.gateFiles = [...s.gateFiles, '<ModuleGate module="shenshuu"><div/></ModuleGate>'];
    const c = checkLicenseModules(s);
    expect(c.problems.join('；')).toContain('shenshuu');
  });

  it('⑤ 脚本级反证：拷一份真源到临时根、改坏一处 ⇒ `--gate` 必须 exit 1；不改 ⇒ exit 0', async () => {
    const os = await import('node:os');
    const FILES = [
      'server/routes/admin.ts',
      'server/routes/customer_profile.ts',
      'server/routes/knowledge_base.ts',
      'server/middleware/rateLimit.ts',
      'server/license_core.ts',
      'src/stores/licenseStore.ts',
    ];
    const mkRoot = (mutate?: (p: string, src: string) => string) => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'b5121-'));
      for (const f of FILES) {
        const dst = path.join(root, f);
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        let src = fs.readFileSync(f, 'utf8');
        if (mutate) src = mutate(f, src);
        fs.writeFileSync(dst, src, 'utf8');
      }
      return root;
    };
    const run = (root: string) => {
      try {
        execFileSync(process.execPath, ['scripts/audit_catalog_sync.mjs', '--gate'], {
          encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, CATALOG_SYNC_ROOT: root },
        });
        return 0;
      } catch (e) {
        return (e as { status?: number }).status ?? 1;
      }
    };

    const clean = mkRoot();
    try {
      expect(run(clean)).toBe(0);
    } finally {
      fs.rmSync(clean, { recursive: true, force: true });
    }

    // 坏样例：把 roundtable 桶注释掉（= B5120 当时的真实形态）
    const broken = mkRoot((f, src) => (f.endsWith('rateLimit.ts')
      ? src.replace("  roundtable: '6 次/分钟", "  // roundtable: '6 次/分钟")
      : src));
    try {
      const code = run(broken);
      expect(code).toBe(1);
    } finally {
      fs.rmSync(broken, { recursive: true, force: true });
    }
  });

  it('⑦ --json 出口可解析（B5517：清单闸门把它计入 uncovered 棘轮）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_catalog_sync.mjs', '--json'], { encoding: 'utf8', timeout: 60_000 });
    const j = JSON.parse(out);
    expect(Array.isArray(j.checks)).toBe(true);
    expect(j.checks.length).toBeGreaterThan(0);
  });

  it('⑥ 接线：npm script 在位，且进了 preflight 代码卫生（否则只是“有个脚本”）', () => {
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['audit:catalog-sync']).toContain('scripts/audit_catalog_sync.mjs');
    const hygiene = read('scripts/preflight_code_hygiene.mjs');
    expect(hygiene).toContain('scripts/audit_catalog_sync.mjs');
  });
});
