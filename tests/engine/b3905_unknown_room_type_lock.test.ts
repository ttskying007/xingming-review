/**
 * B3905 — 未登记的房型不许当**客厅**
 *
 * 旧写法 `mapping[type] || 'living'`：户型识别给出「儿童房 / 衣帽间 / 主卧（中文）」等未登记标签时，
 * 会被当成 `living` —— 于是 `rooms.find(r => mapRoomType(r.type) === 'living')` 可能选中儿童房，
 * 整套「客厅财位 / 沙发朝向」建议落到错房间；家具也按客厅模板生成、配色按客厅给。
 * 现在：未登记 ⇒ `null`，调用方按"未知房型"输出（不进配色、不给房型专项建议），并登记 `unmappedRoomTypes`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  designResidentialLayout,
  isKnownRoomType,
  unmappedRoomTypes,
} from '../../src/engine/fengshui/yang/residential_layout_engine.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/residential_layout_engine.ts', 'utf8');
const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as never;

function input(rooms: Array<{ id: string; name: string; type: string; x: number; y: number; width: number; height: number }>) {
  return {
    floorPlan: { dimensions: { width: 12, height: 12 }, orientation: 0, rooms },
    sitting: '子山午向',
    facing: '午',
    favorableElements: ['木'],
  } as never;
}

describe('B3905 未知房型', () => {
  it('锁1：isKnownRoomType 对未登记标签为 false（含中文标签）', () => {
    expect(isKnownRoomType('bedroom')).toBe(true);
    expect(isKnownRoomType('living')).toBe(true);
    for (const t of ['儿童房', '衣帽间', '主卧', '书房?', '']) expect(isKnownRoomType(t)).toBe(false);
  });

  it('锁2：未登记房型 ⇒ analysis 明确写"未登记"且**不出现"客厅"**，配色为 null', () => {
    unmappedRoomTypes.length = 0;
    const design = designResidentialLayout(
      input([{ id: 'r1', name: '儿童房', type: '儿童房', x: 0, y: 0, width: 4, height: 4 }]),
      mockReport,
    ) as unknown as { rooms: Record<string, { analysis: string; colorScheme: unknown }> };
    const room = design.rooms.r1;
    expect(room.analysis).toContain('未登记');
    // 判据：不含"客厅专属建议"（沙发/财位），而不是不含"客厅"两字 ——
    // 文案里本来就写着"（不代表客厅）"，用两字判会假红（本批第二次踩同类）
    expect(room.analysis).not.toContain('沙发');
    expect(room.analysis).not.toContain('财位');
    expect(room.colorScheme).toBeNull();
    expect(unmappedRoomTypes).toContain('儿童房');
  });

  it('锁3：已登记房型照常给配色与建议（功能没被顺手关掉）', () => {
    unmappedRoomTypes.length = 0;
    const design = designResidentialLayout(
      input([{ id: 'r2', name: '客厅', type: 'living', x: 0, y: 0, width: 6, height: 5 }]),
      mockReport,
    ) as unknown as { rooms: Record<string, { analysis: string; colorScheme: unknown }> };
    expect(design.rooms.r2.colorScheme).toBeTruthy();
    expect(design.rooms.r2.analysis).not.toContain('未登记');
  });

  it('锁4：源码里不再有"未知房型落客厅"的兜底', () => {
    expect(SRC.includes("mapping[type] || 'living'")).toBe(false);
    expect(SRC).toContain('unmappedRoomTypes');
    expect(SRC).toContain("房型「${room.type}」未登记");
  });
});
