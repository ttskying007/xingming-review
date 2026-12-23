/**
 * B3275 锁：日志窗 10-18 扫描器指纹白名单 + ndwi 400 双修复
 *
 * 1. scan_block 白名单宽化（B3197 域延续）：10-18 实录 22 类 4xx 全为扫描器指纹
 *    （config.json×11/settings/secrets/version/json/rsc/phpunit/admins 路径穿越等），
 *    scan_block.ts 新指纹表锁防误伤白名单。
 * 2. activityLog query 透传（/api/dem 系）：参数性 4xx 根因可诊断。
 * 3. satellite_index bbox 方向序+经纬界前端守卫（B2826 有限性守卫收紧）：
 *    对齐服务端 dem_proxy 400 判据（w<e && s<n && 界内），前端早拒零出站。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(__dirname, '../..');

describe('B3275 日志窗指纹 + ndwi 400 根因修复锁', () => {
  it('① activityLog 对 /api/dem 系透传 query（B3275 注记 + QUERY_LOG_PREFIXES）', () => {
    const s = readFileSync(resolve(ROOT, 'server/middleware/activityLog.ts'), 'utf-8');
    expect(s).toContain('QUERY_LOG_PREFIXES');
    expect(s).toContain("['/api/dem']");
    expect(s).toContain('B3275');
    // query 只在白名单命中时拼接
    expect(s).toContain('QUERY_LOG_PREFIXES.some');
  });

  it('② satellite_index bbox 守卫含方向序与经纬界（B3275 收紧注记）', () => {
    const s = readFileSync(resolve(ROOT, 'src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(s).toContain('B3275');
    expect(s).toContain('__bboxRaw[0] < __bboxRaw[2]');
    expect(s).toContain('__bboxRaw[1] < __bboxRaw[3]');
    // 经纬界对齐服务端 dem_proxy（-180/180, -85/85）
    expect(s).toContain('-180');
    expect(s).toContain('<= 85');
  });

  it('③ dem_proxy 服务端 400 判据锚（前端对齐的基准）', () => {
    const s = readFileSync(resolve(ROOT, 'server/routes/dem_proxy.ts'), 'utf-8');
    expect(s).toContain("west >= east || south >= north");
    expect(s).toContain('west < -180 || east > 180 || south < -85 || north > 85');
  });

  it('④ scan_block 白名单维持业务面（B3197 锁延续回归）', () => {
    const s = readFileSync(resolve(ROOT, 'server/middleware/scan_block.ts'), 'utf-8');
    // 扫描器指纹仍拦截
    expect(s).toContain('config.json');
    expect(s).toContain('phpunit');
  });
});
