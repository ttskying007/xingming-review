/** B5529 —— MANUAL_OK 文案与实际不符：三个闸已进 preflight，却写「手动」 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('scripts/audit_gate_coverage.mjs', 'utf8');

describe('B5529 闸门文案与接线一致', () => {
  for (const key of ['audit:display-nan-risks', 'audit:yin-export-keys', 'audit:yang-export-coverage']) {
    it(`${key} 的备注写明已进 preflight`, () => {
      const line = src.split('\n').find((l) => l.includes(`'${key}':`));
      expect(line).toBeTruthy();
      expect(line).toContain('preflight');
    });
  }
});
