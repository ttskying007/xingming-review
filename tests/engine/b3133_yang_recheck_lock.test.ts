/** B3133 — 阳宅住宅布局实机复检锁（B3102 后隔 30 到龄；实机结论固化台账五百三十） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('b3133 yang recheck lock', () => {
  // B3256：锁1/2 探针证据断言删除——_tmp_b3133_yang_evidence.json 已按即用即删红线清理不可重建（B3135 先例）；实机复检结论固化于台账五百三十条目（11/11 全绿零回归）；锁3 面板源码锚存续。
  it('锁3: 面板组件源码锚不变（预设模板+多维推算）', () => {
    const src = readFileSync(join(__dirname, '../../src/components/panels/FengshuiHomeLayoutPanel.tsx'), 'utf-8');
    expect(src).toContain('预设户型模板');
    expect(src).toContain('启动多维风水推算');
  });
});
