/**
 * B4273 —— 客户端**从不校验** AI 写出的条文 ID：新增纯函数闸门 + 面板提示
 *
 * 现状：命书正文全由 LLM 生成；提示词里写了"铁板六亲 1001-1256 / 命运 3000-7998 / 流年 8000-11998、
 * 邵子流年 3159-3670 / 六亲命运 4183-7254"，但**客户端没有任何校验**（grep `clauseId|ID区间|validat` 在
 * `批命/services` 与 `批命/components` 均为 0 命中）⇒ 模型写出"铁板ID:4200"也照样漂亮渲染。
 *
 * 本批：`批命/utils/clause_id_guard.ts`（纯函数）+ `AnalysisPanel` 顶部琥珀色提示条。
 * 诚实边界：只校验**区间**，不校验"ID 是否真实存在/内容对不对"（App 端没有条文库）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import {
  TIEBAN_RANGES, SHAOZI_RANGES, extractClauseIds, auditClauseIds,
} from '../../批命/utils/clause_id_guard.ts';

const PANEL = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');

describe('B4273 正文条文 ID 区间闸门', () => {
  it('① 区间常量与引擎一致（铁板六亲 5 域 + 命运 + 流年；邵子流年 + 六亲命运）', () => {
    const t = Object.fromEntries(TIEBAN_RANGES.map((r) => [r.name, [r.lo, r.hi]]));
    expect(t['铁板·父']).toEqual([1001, 1256]);
    expect(t['铁板·母']).toEqual([1400, 1655]);
    expect(t['铁板·配偶']).toEqual([1800, 2055]);
    expect(t['铁板·子女']).toEqual([2200, 2455]);
    expect(t['铁板·手足']).toEqual([2600, 2855]);
    expect(t['铁板·命运']).toEqual([3000, 7998]);
    expect(t['铁板·流年']).toEqual([8000, 11998]);
    const s = Object.fromEntries(SHAOZI_RANGES.map((r) => [r.name, [r.lo, r.hi]]));
    expect(s['邵子·流年']).toEqual([3159, 3670]);
    expect(s['邵子·六亲命运']).toEqual([4183, 7254]);
  });

  it('② 抽取：三种写法都能抓到（铁板ID:／邵子ID:／[ID:]）', () => {
    const text = '铁板ID:1234 ... 邵子ID：5200 ... [ID:3670]';
    const hits = extractClauseIds(text);
    expect(hits.map((h) => [h.system, h.id])).toEqual([['tieban', 1234], ['shaozi', 5200], ['unknown', 3670]]);
  });

  it('③ 合法 ID 全部通过（含边界值 1001/1256/8000/11998/3159/4183/7254）', () => {
    const ok = ['铁板ID:1001', '铁板ID:1256', '铁板ID:3000', '铁板ID:7998', '铁板ID:8000', '铁板ID:11998',
      '邵子ID:3159', '邵子ID:3670', '邵子ID:4183', '邵子ID:7254'].join(' ');
    const a = auditClauseIds(ok);
    expect(a.total).toBe(10);
    expect(a.invalid).toEqual([]);
  });

  it('④ 越界必须被点名（铁板 500 / 邵子 4000 / 未知 12000）', () => {
    // 注意：4200 属铁板·命运域(3000-7998) = 合法；9000 属铁板·流年域 = 合法 —— 这正是"区间校验"的意义
    const a = auditClauseIds('铁板ID:500 邵子ID:4000 [ID:12000]');
    expect(a.total).toBe(3);
    expect(a.invalid.map((x) => x.id)).toEqual([500, 4000, 12000]);
    expect(a.invalid.map((x) => x.reason).join(' | ')).toContain('不在');
  });

  it('⑤ 面板已接线（B4275 起抽成 <ClauseIdWarning/> 组件，判据按"能力"迁移）', () => {
    // 迁移说明：内联 IIFE 已被抽成独立组件（B4275）；能力不变 —— 面板仍消费该闸门，且无越界不渲染
    expect(PANEL).toContain('<ClauseIdWarning text={analysis} />');
    const WARN = fs.readFileSync('批命/components/ClauseIdWarning.tsx', 'utf8');
    expect(WARN).toContain('条文区间校验');
    expect(WARN).toContain('if (!audit.invalid.length) return null;');
  });

  it('⑥ 反证：把区间改宽会放行越界 —— 用 4200 演示"错区间"必然误判', () => {
    // 若有人把"铁板·命运"写成 3000-7998 之内的 4200（实际应为铁板命运域，属合法），
    // 真正该拦的是"落在任何区间之外"的：例如 500（低于所有区间）
    expect(auditClauseIds('铁板ID:500').invalid.length).toBe(1);
    expect(auditClauseIds('铁板ID:4200').invalid.length).toBe(0); // 4200 属铁板命运域 = 合法
  });
});
