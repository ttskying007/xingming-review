/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Task 2.4：五行生克链纯函数契约测试
 *
 * getElementShengKeChain 由 BaziRelationGraph.tsx 导出，供五行本体环节点
 * 点击高亮其「生它/它生/克它/它克」链使用。node 环境无 jsdom，
 * 仅断言纯函数（SVG 交互由浏览器验收清单覆盖）。
 */

import { describe, it, expect } from 'vitest';
import { getElementShengKeChain } from '../../src/components/BaziRelationGraph';

describe('getElementShengKeChain 五行生克链', () => {
  it('金：生它者土、它生者水、克它者火、它克者木', () => {
    const chain = getElementShengKeChain('金');
    expect(chain.el).toBe('金');
    expect(chain.shengMe).toBe('土');
    expect(chain.iSheng).toBe('水');
    expect(chain.keMe).toBe('火');
    expect(chain.iKe).toBe('木');
  });

  it('木：生它者水、它生者火、克它者金、它克者土', () => {
    const chain = getElementShengKeChain('木');
    expect(chain.shengMe).toBe('水');
    expect(chain.iSheng).toBe('火');
    expect(chain.keMe).toBe('金');
    expect(chain.iKe).toBe('土');
  });

  it('水：生它者金、它生者木、克它者土、它克者火', () => {
    const chain = getElementShengKeChain('水');
    expect(chain.shengMe).toBe('金');
    expect(chain.iSheng).toBe('木');
    expect(chain.keMe).toBe('土');
    expect(chain.iKe).toBe('火');
  });

  it('五行全量自洽：链成员必为另一合法五行，且无自我引用', () => {
    for (const el of ['木', '火', '土', '金', '水']) {
      const c = getElementShengKeChain(el);
      const members = [c.shengMe, c.iSheng, c.keMe, c.iKe].filter(Boolean) as string[];
      expect(members.length, `${el} 应有完整生克链`).toBe(4);
      for (const m of members) {
        expect(['木', '火', '土', '金', '水'], `${el} 链成员 ${m} 非法`).toContain(m);
        expect(m).not.toBe(el);
      }
    }
  });

  it('非法输入返回空链（字段为 null）', () => {
    const chain = getElementShengKeChain('X');
    expect(chain.el).toBe('X');
    expect(chain.shengMe).toBeNull();
    expect(chain.iSheng).toBeNull();
    expect(chain.keMe).toBeNull();
    expect(chain.iKe).toBeNull();
  });
});
