/**
 * B3712 锁：**阳宅坐向必须校验**（非法坐向不再静默按坎卦算出 42KB 报告）
 *
 * 由来（B3711 同批扫描第三轮）：
 *   `{sitting:'abc', facing:{}}` → 200 + 42,712 字节报告（引擎 `MOUNTAIN_TO_GUA[sitting] || '坎'`）
 *   `{sitting:400,  facing:-5}`  → 200 + 42,568 字节报告（度数不校验范围）
 *   `{sitting:180,  facing:0}`   → 400「缺少朝向」——`0` 被**假值判断**当成缺失（正北 0° 很常见）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  validateYangOrientation, yangOrientationProblem, normalizeMountain, VALID_MOUNTAINS, VALID_GUA,
} from '../../server/fengshui_input_validation.ts';

const serverSrc = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

describe('B3712 阳宅坐向校验', () => {
  it('锁1：二十四山与八卦名都收，常见写法归一（子山/午向）', () => {
    expect(VALID_MOUNTAINS.length).toBe(24);
    expect(validateYangOrientation({ sitting: '子', facing: '午' }).ok).toBe(true);
    expect(validateYangOrientation({ sitting: '坎', facing: '离' }).ok).toBe(true);
    expect(normalizeMountain('子山')).toBe('子');
    expect(normalizeMountain('午向')).toBe('午');
    expect(normalizeMountain(' 卯 ')).toBe('卯');
    expect(normalizeMountain('abc')).toBeNull();
    expect(VALID_GUA).toContain('坎');
  });

  it('锁2：**非法坐向必须拒绝**（这是本批最关键的一条）', () => {
    const v = validateYangOrientation({ sitting: 'abc', facing: {} });
    expect(v.ok).toBe(false);
    expect(v.reason).toContain('坐山不是有效方位');
    expect(validateYangOrientation({ sitting: '子', facing: 'xyz' }).ok).toBe(false);
  });

  it('锁3：度数范围 0–359.9，且 **0 合法**（假值判断的老坑）', () => {
    expect(validateYangOrientation({ sitting: '子', facing: '午', sittingDegree: 0 }).ok).toBe(true);
    expect(validateYangOrientation({ sitting: '子', facing: '午', sittingDegree: 359.9 }).ok).toBe(true);
    expect(validateYangOrientation({ sitting: '子', facing: '午', sittingDegree: 360 }).ok).toBe(false);
    expect(validateYangOrientation({ sitting: '子', facing: '午', sittingDegree: -5 }).ok).toBe(false);
    expect(validateYangOrientation({ sitting: '子', facing: '午', sittingDegree: Number.NaN }).ok).toBe(false);
  });

  it('锁4：坐山与朝向相同要拒（坐向应当相反）', () => {
    expect(validateYangOrientation({ sitting: '子', facing: '子' }).ok).toBe(false);
  });

  it('锁5：两个阳宅入口都接线（/api/fengshui/yang 与 /api/analyze/fengshui）', () => {
    const s = serverSrc();
    expect(s).toContain('validateYangOrientation(input)');
    expect(s).toContain('yangOrientationProblem(input)');
    expect(s).toContain('if (!validateYangOrientation(yang).ok)');
    // 旧的假值判断不许再出现
    expect(s).not.toContain('if (!input.sitting || !input.facing)');
    expect(s).not.toContain('if (!yang.sitting || !yang.facing)');
  });

  it('锁6：400 文案面向用户（kind=bad_request + detail 说明原因）', () => {
    const p = yangOrientationProblem({ sitting: 'abc', facing: '午' });
    expect(p.kind).toBe('bad_request');
    expect(p.retryable).toBe(false);
    expect(p.error).toContain('阳宅坐向不合法');
    expect(p.detail).toContain('abc');
  });
});
