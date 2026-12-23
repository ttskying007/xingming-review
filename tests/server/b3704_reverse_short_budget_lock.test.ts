/**
 * B3704 锁：**没有高德 key 时，nominatim 只给很短的机会**（别让每次分析白等 3 秒）
 *
 * 由来（B3703 资源耗时分解，秦始皇陵一轮）：
 *   `/api/geo/reverse`  dur **3,004ms** / size 0 —— 每次分析白等 3 秒，最后仍是 404，
 *   前端随后用本地城市点兜底（B3650「近西安 约33km」）。
 * 原因：`public/geo_keys.json` 不存在（无高德 key）→ 只剩 nominatim，而它本机连通超时。
 * 既然已有本地兜底，这 3 秒是纯浪费；但也不能不试（换网络可能就好）→ 无 key 时给它 800ms。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

// B4024c：真处理者是 geo_proxy.ts（tile_proxy 里那份**永不命中**，B3704 的优化线上从未生效）
const SRC = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'geo_proxy.ts'), 'utf8');

describe('B3704 反向地理编码的短预算', () => {
  it('锁1：新增无 key 预算旋钮（默认 800ms，可环境变量覆盖）', () => {
    expect(SRC).toContain('process.env.REVERSE_TIMEOUT_NO_KEY_MS ?? 800');
    expect(SRC).toContain('REVERSE_TIMEOUT_NO_KEY_MS');
  });

  it('锁2：nominatim 的预算**按"有没有高德 key"选择**（能力锁，不锁写法细节）', () => {
    expect(SRC).toMatch(/keys\.length === 0 \? REVERSE_TIMEOUT_NO_KEY_MS : REVERSE_TIMEOUT_MS/);
    // nominatimReverse 必须接受超时参数（否则选择不生效）
    expect(SRC).toMatch(/async function nominatimReverse\(lat: number, lng: number, timeoutMs[^)]*\)/);
  });

  it('锁3：语义是 **200 + degraded + reason**（B4024 起；不是裸 404，也不是“假装成功”）', () => {
    // 原断言是 404 + retryAfterSec（tile_proxy 死代码的语义）。真实现已改为
    // 200 + { degraded:true, reason, skipped, tried } —— 消费端读 degraded/reason，不看状态码。
    expect(SRC).toContain('degraded: displayName === null');
    expect(SRC).toContain("reason: keys.length === 0 ? 'no_amap_key' : 'upstream_unavailable'");
    expect(SRC).toContain('skipped:');
    // 只有参数非法才 400；不许出现“查无此地却回 200 且 degraded:false”的假成功
    expect(SRC).toContain('缺少合法 lng/lat');
  });

  it('锁4：.env.example 同步了旋钮', () => {
    const env = fs.readFileSync(path.join(process.cwd(), '.env.example'), 'utf8');
    expect(env).toContain('REVERSE_TIMEOUT_NO_KEY_MS');
  });
});
