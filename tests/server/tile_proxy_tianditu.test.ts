/**
 * 天地图 key 接入测试（B153）
 *
 * - readTiandituKey：config.json map.tiandituKey > env TIANDITU_KEY > 空
 * - 配 key 后 osm/satellite/topo 上游链含天地图 DataServer URL（带 tk）
 * - 未配 key 时上游链零天地图 URL（门控，零行为变化）
 * - configPublicView 不回显 tiandituKey（红线：密钥不出现在浏览器网络栈）
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

let tmpConfig = '';
let prevConfigFile: string | undefined;
let prevEnvKey: string | undefined;

function writeConfig(map: Record<string, unknown>): void {
  tmpConfig = path.join(os.tmpdir(), `tt_cfg_${Math.random().toString(36).slice(2)}.json`);
  fs.writeFileSync(tmpConfig, JSON.stringify({ map }, null, 2), 'utf8');
  process.env.CONFIG_FILE = tmpConfig;
}

beforeEach(() => {
  prevConfigFile = process.env.CONFIG_FILE;
  prevEnvKey = process.env.TIANDITU_KEY;
});

afterEach(() => {
  process.env.CONFIG_FILE = prevConfigFile;
  if (prevEnvKey === undefined) delete process.env.TIANDITU_KEY;
  else process.env.TIANDITU_KEY = prevEnvKey;
  if (tmpConfig && fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
  tmpConfig = '';
});

describe('天地图 key 读取与上游链', () => {

  it('config map.tiandituKey 优先于 env', async () => {
    writeConfig({ tiandituKey: 'cfg-key-123' });
    process.env.TIANDITU_KEY = 'env-key-456';
    const m = await import('../../server/routes/tile_proxy');
    expect(m.readTiandituKey()).toBe('cfg-key-123');
  });

  it('无 config 项时回退 env，两者皆空则空串', async () => {
    writeConfig({});
    const m = await import('../../server/routes/tile_proxy');
    expect(m.readTiandituKey()).toBe('');
    process.env.TIANDITU_KEY = 'env-key-456';
    expect(m.readTiandituKey()).toBe('env-key-456');
  });

  it('配 key 后 osm 链含 vec_w、卫星链含 img_w、topo 链含 ter_w（均带 tk）', async () => {
    writeConfig({ tiandituKey: 'cfg-key-123' });
    const m = await import('../../server/routes/tile_proxy');
    const osmUrls = m.TILE_LAYER_SPECS.osm.buildUrls(4, 13, 6);
    const tdOsm = osmUrls.filter(u => u.includes('tianditu.gov.cn'));
    expect(tdOsm.length).toBe(4); // t0-t3
    expect(tdOsm.every(u => u.includes('DataServer?T=vec_w') && u.endsWith('tk=cfg-key-123'))).toBe(true);
    const satUrls = m.TILE_LAYER_SPECS.satellite.buildUrls(4, 13, 6);
    expect(satUrls.filter(u => u.includes('tianditu.gov.cn')).every(u => u.includes('DataServer?T=img_w'))).toBe(true);
    const topoUrls = m.TILE_LAYER_SPECS.topo.buildUrls(4, 13, 6);
    expect(topoUrls.filter(u => u.includes('tianditu.gov.cn')).every(u => u.includes('DataServer?T=ter_w'))).toBe(true);
  });

  it('未配 key 时上游链零天地图 URL（门控零行为变化）', async () => {
    writeConfig({});
    const m = await import('../../server/routes/tile_proxy');
    for (const layer of ['osm', 'satellite', 'topo'] as const) {
      const urls = m.TILE_LAYER_SPECS[layer].buildUrls(4, 13, 6);
      expect(urls.every(u => !u.includes('tianditu'))).toBe(true);
    }
  });

  it('configPublicView 剥离 tiandituKey，仅回显 tiandituKeyConfigured', async () => {
    writeConfig({ tiandituKey: 'secret-key', tileSource: 'auto' });
    const cs = await import('../../server/config_store');
    const view = cs.configPublicView();
    const j = JSON.stringify(view);
    expect(j.includes('secret-key')).toBe(false);
    expect(view.map.tiandituKeyConfigured).toBe(true);
    expect((view.map as Record<string, unknown>).tiandituKey).toBeUndefined();
  });
});
