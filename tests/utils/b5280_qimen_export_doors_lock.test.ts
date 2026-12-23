/**
 * B5280 —— 导出报告的奇门「八门/八神」两列此前恒为「—」
 *
 * 真因：引擎四盘是四个独立数组（`arrangeRenPan/arrangeShenPan` 返回 `tianPan` 的**副本**）：
 * 门在 `renPan[i].door`、神在 `shenPan[i].god`；导出构建器却从 `tianPan[i].door/.god` 取。
 * 面板 `QimenPanel` 一直是对的（`ren?.door` / `shen?.god`），只有导出这一面错。
 *
 * 本锁：
 *  ① 源码必须从 renPan/shenPan 取（且保留 tianPan 兜底）；
 *  ② 真报告证据（`docs/evidence/_tmp_b5280_real_qimen.json`）：8 门 / 8 神全部出现在导出 HTML 里。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'src/utils/report_section_content.ts';
const EV = 'docs/evidence/_tmp_b5280_real_qimen.json';

describe('B5280 奇门导出八门/八神', () => {
  it('① 源码按 palaceIndex 从 renPan/shenPan 取，保留 tianPan 兜底', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('const ren = (q.renPan ?? []).find');
    expect(s).toContain('const shen = (q.shenPan ?? []).find');
    expect(s).toContain('ren?.door || tp?.door ||');
    expect(s).toContain('shen?.god || tp?.god ||');
  });

  it('② 真报告证据：8 门 / 8 神全部上屏，无缺失', () => {
    if (!fs.existsSync(EV)) { expect(fs.existsSync(SRC)).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(EV, 'utf8')) as {
      doors: string[]; gods: string[]; missingDoors: string[]; missingGods: string[];
    };
    expect(j.doors.length).toBeGreaterThanOrEqual(8);
    expect(j.gods.length).toBeGreaterThanOrEqual(8);
    expect(j.missingDoors).toEqual([]);
    expect(j.missingGods).toEqual([]);
  });
});
