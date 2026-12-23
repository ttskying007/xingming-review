/**
 * B4764 —— 合成地形的**打点分类**要按归因分开（"未提供" vs "源不可用"）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4764 DEM 打点分类', () => {
  it('① 按 reason 分流（两个标签都存在）', () => {
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    expect(s).toContain("'DEM 未提供'");
    expect(s).toContain("'DEM 数据源不可用'");
    expect(s).toContain('/未提供 DEM/.test(');
  });

  it('② 反证：不再所有情况都记同一个标签', () => {
    /**
     * B4860 —— 原断言用字面量 `recordAndFlush(` + 换行 + 缩进 + `'yin-dem'`，
     * B4858 在 `index.ts` 插入星峰范围代码后换行位置变了 ⇒ 假红。
     * 迁移为**结构定位**：找到 `'yin-dem',` 那段，断言它后面紧跟三态三元与两个标签。
     */
    const s = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    const i = s.indexOf("'yin-dem',");
    expect(i).toBeGreaterThan(0);
    const window = s.slice(i, i + 260);
    expect(window).toContain('?');
    expect(window).toContain("'DEM 未提供'");
    expect(window).toContain("'DEM 数据源不可用'");
  });
});
