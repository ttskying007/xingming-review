import { describe, it, expect } from 'vitest';
import { groupPlansByPurpose } from '../../src/components/fengshui/residential_editor_utils';

describe('groupPlansByPurpose', () => {
  it('按 purpose 分组并保持组内原顺序', () => {
    const plans = [
      { id: 'a', item: '鱼缸', purpose: '催财' },
      { id: 'b', item: '铜葫芦', purpose: '催丁' },
      { id: 'c', item: '黄水晶球', purpose: '催财' },
    ] as any[];
    const groups = groupPlansByPurpose(plans);
    expect(groups).toEqual([
      { purpose: '催财', plans: [plans[0], plans[2]] },
      { purpose: '催丁', plans: [plans[1]] },
    ]);
  });

  it('空数组 → 空组', () => {
    expect(groupPlansByPurpose([])).toEqual([]);
  });
});
