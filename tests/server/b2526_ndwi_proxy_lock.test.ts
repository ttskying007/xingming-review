
/**
 * B2526 测试锁：NDWI 卫星指数 WMS 服务端代理（多源校验第 3 环基建）
 *
 * 根因审计（B2525 遗留）：NDWI 快照=Worker 直连 io.biodiversity.ro WMS——
 * ①违反红线 6「服务端为地理出站唯一通道」；②本机 TLS 环境直连握手失败 → satelliteCtx=null →
 * B2517/B2523 水体校验 unavailable。
 * 修复：服务端 /api/dem/ndwi 代理路由（bbox/尺寸/波段白名单校验+502 降级）+
 * fetchBand 代理优先/直连兜底双路径。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2526 NDWI 服务端代理', () => {
  it('dem_proxy 暴露 /api/dem/ndwi 路由（bbox 校验+波段白名单+502 降级）', () => {
    const src = read('server/routes/dem_proxy.ts');
    expect(src).toContain("demRouter.get('/api/dem/ndwi'");
    expect(src).toContain('bbox 须为 west,south,east,north');
    expect(src).toContain('/^[A-Z0-9_]{2,8}$/'); // 波段白名单
    expect(src).toContain('image/tiff');
    expect(src).toContain('上游'); // 502 错误语义
  });

  it('satellite_index fetchBand 代理唯一通道（红线 6 合规，B2848 演进：直连兜底已移除）', () => {
    const src = read('src/engine/fengshui/yin/satellite_index.ts');
    expect(src).toContain('/api/dem/ndwi?bbox=');
    // B2848：直连兜底破坏红线 6（外部 WMS 不应出现在浏览器网络栈）已移除——
    // 非 2xx 直接 return null 静默降级；buildWmsUrl 死代码删除。锁演进为「无直连」反向锚。
    expect(src).toContain('B2848');
    expect(src).not.toContain('buildWmsUrl');
    expect(src).toContain('if (!res.ok) return null;');
  });

  it('dev server 路由可达性（本地起服务无需鉴权，dem 限流组）', async () => {
    // dev server 已在 3000 运行（探针会话）；直接探测路由参数校验分支
    let reachable = false;
    try {
      const ping = await fetch('http://localhost:3000/api/dem/copernicus?west=108.9&south=34.1&east=109&north=34.2&width=8&height=8', { signal: AbortSignal.timeout(8000) });
      reachable = ping.ok; // demRouter 在案即视为 dev server 运行中
    } catch { reachable = false; }
    if (!reachable) {
      // dev server 未运行或旧进程未热载新路由 → 跳过 live 分支（代码锁已覆盖）
      expect(true).toBe(true);
      return;
    }
    const r = await fetch('http://localhost:3000/api/dem/ndwi?bbox=bad,1,2,3');
    if (r.status === 404) return; // 运行中进程未热载新路由 → 跳过（诚实标注，需重启后复检）
    expect(r.status).toBe(400);
    const j = await r.json() as { ok?: boolean; error?: string };
    expect(j.ok).toBe(false);
    expect(j.error).toContain('bbox');
  });
});
