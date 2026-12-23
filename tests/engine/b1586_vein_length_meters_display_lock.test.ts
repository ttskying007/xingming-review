/**
 * B1586 永久锁：龙脉 details 米制脉长透出 + 龙脉列表消费（方向 B·数据完整性要素⑥）
 *
 * 缺口来源（B1586 details 键全量消费审计，B1582 同类扫描法）：
 *  - 阴宅 details 顶层 25 键中仅 `pathLength`（龙脉采样点数）未被任何前端消费——
 *    点数口径无用户语义（resolution 变化会漂移）；
 *  - 引擎评分内部已有米制 pathLengthMeters（dragon_vein.ts，800-15000m 线性段），
 *    但未导出、未透出 details；
 *  - 修复：①dragon_vein.ts 导出 pathLengthMeters；②details 龙脉项补
 *    lengthMeters（pathFull 优先口径与评分 A3 口径一致：pathFull.length>2 取
 *    pathFull，否则 path；Math.round 整数米）；③VeinListPanel 龙脉 sub 行
 *    「脉长≈N km」消费（缺省回退「N 点」，兼容旧结果缓存）。
 * 顺带登记：阳宅两大面板（FengshuiHome/StoreLayoutPanel）解构未渲染扫描=0 缺口
 *  （B938/b1568 治理后干净）；OSM 出站仍不可达（tile 000/overpass 406），
 * 二十四山+合成脉实机目验继续阻塞。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DV = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/dragon_vein.ts'), 'utf-8');
const IDX = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
const VLP = readFileSync(resolve(__dirname, '../../src/components/panels/yin/VeinListPanel.tsx'), 'utf-8');

describe('B1586 龙脉米制脉长透出与消费', () => {
  it('锁1 引擎导出：pathLengthMeters 导出 + details 龙脉项 lengthMeters（pathFull 口径）', () => {
    expect(DV).toContain('export function pathLengthMeters');
    expect(IDX).toContain('pathLengthMeters } from \'./dragon_vein.ts\'');
    // details 组装：pathFull 优先（与评分 A3 口径一致）
    expect(IDX).toMatch(/lengthMeters:\s*Math\.round\(pathLengthMeters\(/);
    // B4070 把投影改成 `const { pathFull: _pathFull, ...rest } = v`（只排大字段）⇒ 变量名从 v.pathFull 变 _pathFull
    expect(IDX).toMatch(/_pathFull && _pathFull\.length > 2 \? _pathFull : v\.path/);
  });

  it('锁2 前端消费：VeinListPanel 龙脉 sub 行「脉长≈N km」+ 点数回退', () => {
    expect(VLP).toContain('lengthMeters?: number');
    expect(VLP).toContain('脉长≈');
    expect(VLP).toMatch(/\.toFixed\(1\)\}km/);
    // 缺省回退旧口径（兼容缓存结果）
    expect(VLP).toContain('点`');
  });

  it('锁3 口径一致性：details lengthMeters 与评分用同一 pathFull 优先表达式', () => {
    // 评分内部（dragon_vein.ts L3426 附近）与 details 均使用 pathFull&&len>2 优先
    const evalExpr = DV.match(/pathLengthMeters\((v\.pathFull[\s\S]{0,60}?)\)/)?.[0] ?? '';
    expect(evalExpr).toContain('v.pathFull');
    expect(IDX).toContain('_pathFull && _pathFull.length > 2 ? _pathFull : v.path');
    // 口径未变：仍是 "pathFull 优先、长度>2 才用"
    expect(IDX).toContain('const { pathFull: _pathFull, ...rest } = v;');
  });
});
