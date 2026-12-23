/**
 * B5113 —— 红线 6 的**机器判据**：默认构建不得让浏览器直连地理上游
 *
 * AGENTS §十一 第 6 条：「服务端为地理出站唯一通道：客户端零直连地图瓦片/DEM/POI
 * （geo_keys.json 中的高德 key 不出现在浏览器网络栈）」。
 *
 * 而源码里有两个**构建期逃生门**：`VITE_GEO_DIRECT_FALLBACK=true`（浏览器直连高德并取 key）、
 * `VITE_TILE_PROXY_ENABLED=false`（浏览器直连 Overpass）。
 * 既有锁（`domestic_poi.test.ts`）只验证「未设该变量时运行期零请求」——
 * **没人管“构建时变量是不是被设了”**。本批补上，并把判断抽成纯函数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { clientDirectGeoViolations, clientDirectGeoAllowed } from '../../scripts/lib/client_direct_geo.mjs';

const BUILD_ALL = fs.readFileSync('scripts/build_all.mjs', 'utf8');

describe('B5113 红线 6：构建期不得开客户端直连', () => {
  it('① 纯函数：默认/合规值 ⇒ 无违规；两个逃生门各自被认出', () => {
    expect(clientDirectGeoViolations({})).toEqual([]);
    // 反向值（安全方向）不算违规
    expect(clientDirectGeoViolations({ VITE_GEO_DIRECT_FALLBACK: 'false', VITE_TILE_PROXY_ENABLED: 'true' })).toEqual([]);
    expect(clientDirectGeoViolations({ VITE_GEO_DIRECT_FALLBACK: 'true' })).toHaveLength(1);
    expect(clientDirectGeoViolations({ VITE_TILE_PROXY_ENABLED: 'false' })).toHaveLength(1);
    expect(clientDirectGeoViolations({ VITE_GEO_DIRECT_FALLBACK: 'true', VITE_TILE_PROXY_ENABLED: 'false' })).toHaveLength(2);
    // 大小写/空白不放过
    expect(clientDirectGeoViolations({ VITE_GEO_DIRECT_FALLBACK: ' TRUE ' })).toHaveLength(1);
  });

  it('② `ALLOW_CLIENT_DIRECT_GEO=1` 才算显式放行（其它值都不算）', () => {
    expect(clientDirectGeoAllowed({})).toBe(false);
    expect(clientDirectGeoAllowed({ ALLOW_CLIENT_DIRECT_GEO: '0' })).toBe(false);
    expect(clientDirectGeoAllowed({ ALLOW_CLIENT_DIRECT_GEO: 'yes' })).toBe(false);
    expect(clientDirectGeoAllowed({ ALLOW_CLIENT_DIRECT_GEO: '1' })).toBe(true);
  });

  it('③ 行为：`VITE_TILE_PROXY_ENABLED=false` 时构建进程**被阻断**（exit≠0）且说明红线', () => {
    let code = 0;
    let stderr = '';
    try {
      execFileSync(process.execPath, ['scripts/build_all.mjs'], {
        encoding: 'utf8',
        timeout: 60_000,
        /**
         * B5135 —— 必须同时把**脏构建闸**放行。
         * 实测：整片并行跑时别的测试会写 `server/data/*.jsonl`（活动日志/历史库），
         * `build_all` 的「构建输入未提交」闸会**先**报错，于是 stderr 里是
         * `[build] ⚠ 有 1 处**构建输入**尚未提交（例如 M serv…` 而不是「红线 6」
         * ⇒ 断言测到的不是本判据（B5113 ③ 在 B5134 分片里就是这么红的）。
         */
        env: {
          ...process.env,
          VITE_TILE_PROXY_ENABLED: 'false',
          ALLOW_CLIENT_DIRECT_GEO: '',
          ALLOW_DIRTY_BUILD: '1',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
      stderr = String((e as { stderr?: string }).stderr ?? '');
    }
    expect(code).not.toBe(0);
    expect(stderr).toContain('红线 6');
    expect(stderr).toContain('overpass-api.de');
  });

  it('④ 接线：闸门在**磁盘闸之前**（不能先动 dist 再拒绝），且放行分支是「告警」不是「静默」', () => {
    const iGate = BUILD_ALL.indexOf('clientDirectGeoViolations(process.env)');
    const iDisk = BUILD_ALL.indexOf("step('⓪ 磁盘余量闸（B5064）')");
    expect(iGate).toBeGreaterThan(-1);
    expect(iDisk).toBeGreaterThan(iGate); // 闸门更早
    expect(BUILD_ALL).toContain('ALLOW_CLIENT_DIRECT_GEO=1 npm run build');
    expect(BUILD_ALL).toContain('违反 AGENTS §十一 红线 6');
  });
});
