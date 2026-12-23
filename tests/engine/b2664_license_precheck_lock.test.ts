import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { grantCoversModule } from '../../src/stores/licenseStore.ts';
import { useLicenseStore } from '../../src/stores/licenseStore.ts';

/**
 * B2664 — 分析触发授权预检锁（台账 529）
 * 背景：10-07 client_errors 窗授权过期后用户 11 连击重试均 401——
 * triggerAnalysis 前置预检：enforce 开启+mingli 模块过期/未持有 → 提前阻断+明确引导。
 * 三态：本轮修复（预检 UI 阻断）——服务端 401/403 判定不变（双保险）。
 */

describe('B2664 授权预检', () => {
  beforeEach(() => {
    useLicenseStore.setState({ enforce: false, grants: [], clockSkew: 0 });
  });

  it('锁1：grantCoversModule 大包展开（mingli 全家桶覆盖 bazi/ziwei/qizheng/shenshu）', () => {
    expect(grantCoversModule('mingli', 'bazi')).toBe(true);
    expect(grantCoversModule('mingli', 'ziwei')).toBe(true);
    expect(grantCoversModule('fengshui', 'bazi')).toBe(false);
    expect(grantCoversModule('bazi', 'bazi')).toBe(true);
  });

  it('锁2：hasModule 过期 grant=false（enforce=true+expiresAt 过去时）', () => {
    useLicenseStore.setState({
      enforce: true,
      grants: [{ module: 'mingli', expiresAt: Date.now() - 86400e3 } as never],
      clockSkew: 0,
    });
    expect(useLicenseStore.getState().hasModule('mingli')).toBe(false);
  });

  it('锁3：hasModule 有效 grant=true（expiresAt 未来时）', () => {
    useLicenseStore.setState({
      enforce: true,
      grants: [{ module: 'mingli', expiresAt: Date.now() + 86400e3 } as never],
      clockSkew: 0,
    });
    expect(useLicenseStore.getState().hasModule('mingli')).toBe(true);
  });

  it('锁4：源码锚——triggerAnalysis 预检块+过期/未持有双文案+grantCoversModule 导出', () => {
    const hook = readFileSync(join(__dirname, '../../src/hooks/useAnalysis.ts'), 'utf-8');
    expect(hook).toContain('B2664：授权预检');
    expect(hook).toContain('lic.hasModule("mingli")');
    expect(hook).toContain('命理模块授权已过期，请前往「账户」页兑换续期后重试');
    expect(hook).toContain('未持有命理模块授权');
    expect(hook).toContain('shouldUseRemoteAnalysis()');
    const store = readFileSync(join(__dirname, '../../src/stores/licenseStore.ts'), 'utf-8');
    expect(store).toContain('export function grantCoversModule');
  });
});
