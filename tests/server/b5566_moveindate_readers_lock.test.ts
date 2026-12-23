/** B5566 —— 读 moveInYear 的入口必须走 resolveMoveInYear（或显式登记例外） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'src/engine/fengshui/yang';
const EXEMPT: Record<string, string> = {
  'move_in.ts': '解析器本身',
  'scoring.ts': '自己同时处理 moveInDate 与 moveInYear（生 token）',
  'event_validation.ts': '接收已解析的 number 参数，由调用方传入',
  'room_luck_map.ts': '把 options.moveInYear 原样传给 xuankong（不解析日期）',
  'residential_layout_engine.ts': '参数 moveInYear 为必填 number（上层已解析）',
};

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts'));
const readers = files.filter((f) => fs.readFileSync(path.join(DIR, f), 'utf8').includes('moveInYear'));

describe('B5566 moveInDate 读取链', () => {
  it('① 所有读取者要么走解析器，要么在例外表里', () => {
    const bad = readers.filter((f) => {
      const src = fs.readFileSync(path.join(DIR, f), 'utf8');
      return !src.includes('resolveMoveInYear') && !(f in EXEMPT);
    });
    expect(bad, `未走 resolveMoveInYear：${bad.join(', ')}`).toEqual([]);
  });
  it('② 例外表不得有幽灵条目', () => {
    for (const f of Object.keys(EXEMPT)) {
      expect(readers, `${f} 已不读 moveInYear，删例外`).toContain(f);
    }
  });
});
