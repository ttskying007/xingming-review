/**
 * B5119 —— 后台「端点清单」把一个**有鉴权的端点标成无鉴权**
 *
 * 现场（2026-11-26）：`server/routes/admin.ts` 的 `API_CATALOG`（后台 `ApiTab` 只读展示，
 * 给运维看“哪些接口是开放的”）里：
 * ```ts
 * { method: 'GET', path: '/api/customer-profile', guard: '-', ... }
 * ```
 * 而 `customer_profile.ts` 明明有 **router 级** 守卫：
 * ```ts
 * customerProfileRouter.use('/api/customer-profile', profileGuard);
 * ```
 * ⇒ 未配置 `profile.queryToken` 整条 **404**、令牌不符 **401**。
 * 把有守卫的接口标成「无鉴权」，会直接误导**曝露面评估**（这个清单的用途恰好就是这个）。
 *
 * 本锁：**凡有 router 级 `.use(prefix, guard)` 的路径，都不许在清单里写 `guard: '-'`**
 * （守卫自己的登录/握手端点显式豁免）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ADMIN = fs.readFileSync('server/routes/admin.ts', 'utf8');
const GUARDED_ROUTERS = [
  { file: 'server/routes/customer_profile.ts', prefix: '/api/customer-profile', guard: 'PROFILE_QUERY_TOKEN', allowDash: [] as string[] },
  { file: 'server/routes/knowledge_base.ts', prefix: '/api/knowledge', guard: 'PROFILE_QUERY_TOKEN', allowDash: [] as string[] },
  // /api/admin 下有一条例外：`/api/admin/login` 本身就在守卫之前注册（否则登录不可用）
  { file: 'server/routes/admin.ts', prefix: '/api/admin', guard: 'ADMIN_TOKEN', allowDash: ['/api/admin/login'] },
];

/** 从 API_CATALOG 里抽出 `{ path, guard }` */
function catalogRows(): { path: string; guard: string }[] {
  const rows: { path: string; guard: string }[] = [];
  for (const m of ADMIN.matchAll(/\{ method: '[A-Z]+', path: '([^']+)', guard: '([^']*)'/g)) {
    rows.push({ path: m[1], guard: m[2] });
  }
  return rows;
}

describe('B5119 端点清单的 guard 必须与实现一致', () => {
  it('① 前提：三处 router 级守卫都还在（本锁的前提没烂掉）', () => {
    for (const g of GUARDED_ROUTERS) {
      const src = fs.readFileSync(g.file, 'utf8');
      expect(src, `${g.file} 里找不到 .use('${g.prefix}', …)`).toMatch(
        new RegExp(`\\.use\\(\\s*'${g.prefix}',\\s*\\w+Guard\\s*\\)`),
      );
    }
  });

  it('② 凡被 router 守卫覆盖的路径，清单里**不许写 `guard: \'-\'`**', () => {
    const rows = catalogRows();
    expect(rows.length).toBeGreaterThan(50); // 清单没被清空
    const bad: string[] = [];
    for (const r of rows) {
      for (const g of GUARDED_ROUTERS) {
        const covered = r.path === g.prefix || r.path.startsWith(g.prefix + '/');
        if (!covered) continue;
        if (g.allowDash.includes(r.path)) continue;
        if (r.guard === '-') bad.push(`${r.path}（应 ${g.guard}）`);
      }
    }
    expect(bad, `清单把有守卫的接口标成无鉴权：${bad.join(', ')}`).toEqual([]);
  });

  it('③ 本批修的那条：`/api/customer-profile` 现在写的是 PROFILE_QUERY_TOKEN', () => {
    const row = catalogRows().find((r) => r.path === '/api/customer-profile');
    expect(row).toBeTruthy();
    expect(row!.guard).toBe('PROFILE_QUERY_TOKEN');
  });

  it('④ 反证·不是"全改成有鉴权"：登录/握手类仍为 `-`，且 admin 其余仍是 ADMIN_TOKEN', () => {
    const rows = catalogRows();
    for (const p of ['/api/auth/status', '/api/auth/login', '/api/auth/register', '/api/admin/login']) {
      const row = rows.find((r) => r.path === p);
      expect(row, `清单缺 ${p}`).toBeTruthy();
      expect(row!.guard, `${p} 本来就该无鉴权`).toBe('-');
    }
    const adminRows = rows.filter((r) => r.path.startsWith('/api/admin/') && r.path !== '/api/admin/login');
    expect(adminRows.length).toBeGreaterThan(10);
    expect(adminRows.every((r) => r.guard === 'ADMIN_TOKEN')).toBe(true);
  });
});
