import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * B883：页面停留上报接线守门（R15 stay 类型——服务端白名单就绪+前端提供方就绪，App 级挂载）
 */
describe('B883 initPageStayTracking 接线守门', () => {
  it('App.tsx 已挂载 initPageStayTracking 且依赖 activePanel', () => {
    const app = readFileSync('src/App.tsx', 'utf-8');
    expect(app).toContain('initPageStayTracking(activePanel || "main")');
    expect(app).toContain('from "./services/telemetry.ts"');
  });

  it('服务端 stay 类型在白名单内（接线两端契约对齐）', () => {
    const srv = readFileSync('server/routes/telemetry.ts', 'utf-8');
    expect(srv).toContain("'stay'");
  });

  it('telemetry.ts 提供方签名不变（page 参数 + cleanup 返回）', () => {
    const svc = readFileSync('src/services/telemetry.ts', 'utf-8');
    expect(svc).toContain('export function initPageStayTracking(page: string): () => void');
  });
});
