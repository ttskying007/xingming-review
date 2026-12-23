/**
 * B4769 → B5699 —— 图例首次访问的**真机证据**（默认收紧后：before=「▶ 图例」/ after=「▼ 收起图例」）。
 * 旧证据（before=收起图例）对应 B4769 的"首次自动展开"；B5699 已改为默认收起，证据随探针重跑更新。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4642_yin2d_elements.json';

describe('B5699 图例默认收起（真机证据）', () => {
  const has = fs.existsSync(EV);
  const ev = has ? JSON.parse(fs.readFileSync(EV, 'utf8')) : null;

  it.skipIf(!has)('① 全新上下文 ⇒ 首次为收起（显示「▶ 图例」）', () => {
    expect(ev.legendState.before).toContain('图例');
    expect(ev.legendState.before).not.toContain('收起');
  });

  it.skipIf(!has)('② 点击后展开（「▼ 收起图例」）且图例体出现', () => {
    expect(ev.legendState.after).toContain('收起图例');
    expect(ev.legendState.legendBody).toBe(true);
  });
});
