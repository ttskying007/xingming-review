/**
 * Task 0.2（需求⑨ 门店外煞自动评估恢复）单元测试
 *
 * 覆盖：assessExternalSha 对 (0,0) 缺省坐标给出"需设置真实坐标"提示，
 * 而非静默返回空结果（无数据但无引导）。
 */

import { describe, it, expect } from 'vitest';
import { assessExternalSha } from '../../src/engine/fengshui/yang/external_sha';

describe('assessExternalSha (0,0) 坐标防御（Task 0.2）', () => {
  it('(0,0) 缺省坐标 → dataQuality=none 且给出"需设置真实坐标"提示', () => {
    const { result } = assessExternalSha({ latitude: 0, longitude: 0, facing: 180 });
    expect(result.dataQuality).toBe('none');
    expect(result.recommendations.join('')).toContain('需设置真实坐标');
    expect(result.shaList).toEqual([]);
    expect(result.baseScore).toBe(100);
  });

  it('非 (0,0) 正常坐标不受影响（无要素时按数据缺失正常判定，不出现坐标提示）', () => {
    const { result } = assessExternalSha({ latitude: 34.26, longitude: 108.94, facing: 180 });
    expect(result.dataQuality).toBe('none'); // 无 roads/buildings 时的正常 none 判定
    expect(result.recommendations.join('')).not.toContain('需设置真实坐标');
  });
});
