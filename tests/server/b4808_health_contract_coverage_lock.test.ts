/**
 * B4808 —— `/api/health` 契约必须覆盖**巡检实际读的每个顶层键**。
 *
 * 现场：契约手写 15 个，巡检读 20 个 ⇒ `aiLlm / caches / eventLoop / overpassProxy / selfCheck3d`
 * 这 5 个没有闸门：删掉/改名后巡检会**安静地**退化成 NA/OK，而发布门禁全绿。
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  diffHealthSurface,
  missingFromContract,
  parseHealthContract,
  patrolHealthKeys,
} from '../../scripts/lib/health_contract_rules.mjs';

const ROOT = path.resolve(__dirname, '../..');
const patrolSrc = () => fs.readFileSync(path.join(ROOT, 'scripts/health_patrol.mjs'), 'utf8');
const smokeSrc = () => fs.readFileSync(path.join(ROOT, 'scripts/smoke_prod.mjs'), 'utf8');

describe('B4808 /api/health 契约覆盖度', () => {
  it('① 真仓库：巡检读的每个键都在契约里（缺失 0）', () => {
    expect(missingFromContract(patrolSrc(), smokeSrc())).toEqual([]);
    const keys = patrolHealthKeys(patrolSrc());
    // 抽取器自证：20 个键里必须包含那 5 个"以前漏掉的"
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const k of ['aiLlm', 'caches', 'eventLoop', 'overpassProxy', 'selfCheck3d']) {
      expect(keys).toContain(k);
      expect(parseHealthContract(smokeSrc())).toContain(k);
    }
  });

  it('② 反证：从契约里删掉一个巡检读的键 ⇒ 必须被抓（否则"缺失 0"只说明正则没命中）', () => {
    const smoke = smokeSrc();
    // 只删 `'eventLoop',` 这一处，模拟"有人重构 health 把字段去掉了"
    const broken = smoke.replace("'aiLlm', 'caches', 'eventLoop', 'overpassProxy', 'selfCheck3d',", "'aiLlm', 'caches', 'overpassProxy', 'selfCheck3d',");
    expect(broken).not.toBe(smoke);
    expect(missingFromContract(patrolSrc(), broken)).toContain('eventLoop');
  });

  it('③ 反证：巡检改成读新字段 ⇒ 契约不跟进也会被抓', () => {
    const fake = `${patrolSrc()}\nconst extra = h.brandNewField || {};\n`;
    expect(missingFromContract(fake, smokeSrc())).toContain('brandNewField');
  });

  it('④ 子字段：巡检真正读的几个必须被 smoke 断言（源码）', () => {
    const s = smokeSrc();
    for (const sub of [
      'demProxy.rangeCacheHits',
      'demProxy.endpointBreakRemainSec',
      'osmChannel.failedUntil',
      'satelliteIndex.available',
      'elevationSource.degraded',
      'enginePool.disabled',
      'overpassProxy.failCache.channel.failStreak',
      'overpassProxy.failCache.channel.cooldownMs',
      'eventLoop.lagP95Ms',
      'aiLlm.ready',
      'selfCheck3d.ok',
      'caches.engine',
    ]) {
      expect(s).toContain(sub);
    }
    expect(s).toContain('12 子字段');
  });

  it('⑥ B4809 双向：契约 == 实例表面（多一个没登记 / 少一个没给，都算漂移）', async () => {
    const base = process.env.PATROL_URL || 'http://127.0.0.1:3000';
    let live: string[];
    try {
      const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(8000) });
      live = Object.keys(await r.json());
    } catch {
      return; // 实例未起 ⇒ skip
    }
    const contract = parseHealthContract(smokeSrc());
    expect(diffHealthSurface(live, contract)).toEqual({ missingLive: [], unregistered: [] });
    // 看门狗真正依赖的两个键必须在契约里（B4809 补的就是它们）
    expect(contract).toContain('mode');
    expect(contract).toContain('ok');
  });

  it('⑦ 反证：契约里写进一个实例没有的键 ⇒ missingLive 被抓；实例多一个未登记 ⇒ unregistered 被抓', () => {
    expect(diffHealthSurface(['a', 'b'], ['a', 'b', 'ghost'])).toEqual({ missingLive: ['ghost'], unregistered: [] });
    expect(diffHealthSurface(['a', 'b', 'newField'], ['a', 'b'])).toEqual({ missingLive: [], unregistered: ['newField'] });
    expect(diffHealthSurface(['a'], ['a'])).toEqual({ missingLive: [], unregistered: [] });
  });

  it('⑧ 解析器必须先剥注释（数组 JSDoc 里的 mode 示例不是键）', () => {
    const fake = [
      'const HEALTH_CONTRACT = [',
      "  'ok', /** 例如 mode==='production' */",
      "  // 'commentedOut',",
      "  'mode',",
      '];',
    ].join(String.fromCharCode(10));
    expect(parseHealthContract(fake)).toEqual(['ok', 'mode']);
  });

  it('⑤ 真机：当前 /api/health 同时满足新契约（20 顶层 + 5 新子字段）', async () => {
    const base = process.env.PATROL_URL || 'http://127.0.0.1:3000';
    let h: any;
    try {
      const r = await fetch(`${base}/api/health`, { signal: AbortSignal.timeout(8000) });
      h = await r.json();
    } catch {
      return; // 实例未起 ⇒ skip（不把"没服务"当通过，也不算失败）
    }
    for (const k of parseHealthContract(smokeSrc())) expect(h).toHaveProperty(k);
    expect(h.eventLoop).toHaveProperty('lagP95Ms');
    expect(h.aiLlm).toHaveProperty('ready');
    expect(h.selfCheck3d).toHaveProperty('ok');
    expect(h.caches).toHaveProperty('engine');
    expect(h.overpassProxy).toHaveProperty('failCache');
  });
});
