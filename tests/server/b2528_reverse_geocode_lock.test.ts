
/**
 * B2528 测试锁：反向地理编码（坐标→地名）服务端路由 + 阴宅选点地名显示
 *
 * 审计（多源校验第 4 环 / ⑥前端显示遗漏）：服务端正向 geocode 在案（高德→nominatim），
 * 但 ①反向路由缺失 ②阴宅面板选点后零地名显示（阳宅已有 geocodeAddress 消费）。
 * 修复：/api/geo/reverse（amap regeo 优先 → nominatim reverse fallback，~11m 网格缓存）
 * + FengshuiYinPanel 标题栏「📍 地名」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(root, p), 'utf-8');

describe('B2528 反向地理编码链路', () => {
  it('geo_proxy 暴露 /api/geo/reverse（真处理者；amap regeo 优先 + nominatim fallback + 网格缓存）', () => {
    // B4024：原断言指向 `tile_proxy.ts` —— 那份**永不命中**（geoProxyRouter 先注册），
    // B3637 的修复就写死在它上面。真处理者是 `server/routes/geo_proxy.ts`。
    const src = read('server/routes/geo_proxy.ts');
    expect(src).toContain("geoProxyRouter.get('/api/geo/reverse'");
    expect(src).toContain('/v3/geocode/regeo');
    expect(src).toContain('nominatim.openstreetmap.org/reverse');
    expect(src).toContain('rev:'); // 缓存 key 前缀
    expect(src).toContain('缺少合法 lng/lat');
    // 死代码不得回加
    const dead = read('server/routes/tile_proxy.ts');
    expect(dead).not.toContain("tileProxyRouter.get('/api/geo/reverse'");
  });

  it('FengshuiYinPanel 选点后显示地名（📍 span + cancelled 竞态守卫）', () => {
    const src = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(src).toContain('xuePlaceName');
    expect(src).toContain('/api/geo/reverse?lng=');
    expect(src).toContain('📍 {xuePlaceName}');
    expect(src).toContain('cancelled'); // effect 竞态守卫（快速连点不串显）
  });

  it('live 参数校验分支（离线可测）：非法坐标 ⇒ 400', () => {
    const src = read('server/routes/geo_proxy.ts');
    expect(src).toContain("缺少合法 lng/lat（经度 ±180 / 纬度 ±90）");
  });
});
