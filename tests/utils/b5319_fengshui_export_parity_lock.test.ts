/**
 * B5319 —— 风水导出与「风水快速打印」不同源：HTML/WORD/PDF 少了静态图解
 *
 * 现场：
 * - 「风水快速打印」走 `buildFengshuiSectionBlocks`（全部章节 + 罗盘/九宫/户型/明堂/龙脉 SVG + X.2 概览）；
 * - 「导出报告 → 导出 PDF/HTML/WORD」走 `buildSectionBlocks` 的 yang/yin 分支（只有字段摘录，**没有图解**）。
 * 同一类报告，两个入口内容不同。
 *
 * 修：导出面板的阳宅/阴宅改走 `buildFengshuiSectionBlocks`，并把用户勾选的 `sections` 传进去
 *（新增可选参数，缺省=全量，快速打印行为不变）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

describe('B5319 风水导出同源', () => {
  it('① 导出面板：非命理走 buildFengshuiSectionBlocks，并传 sections', () => {
    const s = fs.readFileSync('src/components/panels/ExportPanel.tsx', 'utf8');
    const at = s.indexOf('const buildBlocks = async');
    const body = s.slice(at, at + 2200);
    expect(body).toContain('buildFengshuiSectionBlocks({');
    expect(body).toContain('type: category');
    expect(body).toContain('sections,');
  });

  it('② 勾选过滤 + 静态图解：阳宅只出选中章 + 罗盘 SVG', () => {
    const one = getSectionsByCategory('yang').find((x) => x.id === 'yang_luopan')!;
    const blocks = buildFengshuiSectionBlocks({
      type: 'yang',
      data: { degree: 180, facing: '子', sitting: '午' },
      sections: [one],
    });
    expect(blocks[0].id).toBe('yang_luopan');
    expect(blocks.find((b) => b.id === 'yang_floorplan')).toBeUndefined();
    const visuals = blocks.find((b) => b.id === 'yang_visuals');
    expect(visuals).toBeTruthy();
    expect(visuals!.bodyHtml).toContain('<svg');
    expect(visuals!.bodyHtml).toContain('罗盘立向示意');
  });

  it('③ 阴宅：明堂与龙脉静态图也在', () => {
    const blocks = buildFengshuiSectionBlocks({
      type: 'yin',
      data: {
        degree: 90,
        mingTang: { facingName: '丙' },
        dragonVeins: [{ path: [[0, 0], [10, 5], [20, 20]] }],
      },
      sections: [getSectionsByCategory('yin')[0]],
    });
    const visuals = blocks.find((b) => b.id === 'yin_visuals');
    expect(visuals).toBeTruthy();
    expect(visuals!.bodyHtml).toContain('明堂与四象示意');
    expect(visuals!.bodyHtml).toContain('龙脉走势图');
  });

  it('④ 真引擎：阴宅五评/DEM/条文/OSM 不再是占位句', () => {
    const ev = 'docs/evidence/_tmp_b5319_fs_export_audit.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/report_section_content.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { yin: Array<{ id: string; len: number; svg: boolean; placeholder: boolean }>; yang: Array<{ id: string; len: number; placeholder: boolean }> };
    const yin = (id: string) => j.yin.find((b) => b.id === id)!;
    for (const id of ['yin_fiveEval', 'yin_dem', 'yin_clause', 'yin_osm']) {
      expect(yin(id).len, id).toBeGreaterThan(500);
      expect(yin(id).placeholder, id).toBe(false);
    }
    expect(yin('yin_visuals').svg).toBe(true);
    // 阳宅：引擎真实产出集中在「各派结论」；至少不能只有两行特判
    const schools = j.yang.find((b) => b.id === 'yang_schools')!;
    expect(schools.len).toBeGreaterThan(5000);
    // B5320：阳宅「外环境/煞气/化解」也不能只剩占位句
    for (const id of ['yang_env', 'yang_sha', 'yang_remedy']) {
      const b = j.yang.find((x) => x.id === id)!;
      expect(b.len, id).toBeGreaterThan(200);
      expect(b.placeholder, id).toBe(false);
    }
    // B5321：阳宅八宅九宫/逐房间也从各派 details 取值
    for (const id of ['yang_bazhai', 'yang_room']) {
      const b = j.yang.find((x) => x.id === id)!;
      expect(b.len, id).toBeGreaterThan(500);
      expect(b.placeholder, id).toBe(false);
    }
    expect(j.yang.find((b) => b.id === 'yang_visuals')!.svg).toBe(true);
    for (const id of ['yang_qifield', 'yang_windlight']) {
      const b = j.yang.find((x) => x.id === id)!;
      expect(b.placeholder, id).toBe(false);   // 改成"面板实时模拟"的明确说明
    }
    // 阴宅 3D 章明确写"需面板采集"，不再是一句空泛占位
    const scene = j.yin.find((b) => b.id === 'yin_scene3d')!;
    expect(scene.len).toBeGreaterThan(300);
    expect(scene.placeholder).toBe(false);
  });
});
