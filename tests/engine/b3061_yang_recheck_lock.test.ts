/**
 * B3061 锁：阳宅住宅布局实机复检（B3030 后隔 31，B 系轮换到龄）
 * 配方=B3030 v5 传承（_tmp_b3030_yang5.mjs→_tmp_b3061_yang.mjs，改打 dev :3000）：
 * 登录→公告→阳宅风水→住宅布局→展开「预设户型模板」CollapsibleCard→点「一室一厅」→启动多维风水推算→五视图 tab。
 * B3061 复检 11/11 全绿零回归（八宅/飞星产出+效果图/真3D/气场模拟/家具五行/平面图+pageerror=0）。
 * 截图：docs/_b3061_yang_result.png + _b3061_yang_{效果图,3d,气场模拟,家具五行,平面图}.png。
 */
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');

describe('B3061 阳宅住宅布局实机复检', () => {
  it('1.1 五视图+结果截图齐备', () => {
    for (const f of ['docs/_b3061_yang_result.png', 'docs/_b3061_yang_效果图.png', 'docs/_b3061_yang_真3d.png', 'docs/_b3061_yang_气场模拟.png', 'docs/_b3061_yang_家具五行.png', 'docs/_b3061_yang_平面图.png']) {
      expect(existsSync(resolve(root, f)), f).toBe(true);
    }
  });

  // B3256：锁 1.2 探针脚本静态锚删除——_tmp_b3061_yang.mjs 已按即用即删红线清理，不可重建；配方传承语义固化于锁头注释+台账四百五十九条目。
});
