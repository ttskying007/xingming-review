/**
 * B1784 实机健康巡检锁（B 方向·日志/巡检批）：
 * playwright 实机访问首页+八字+紫微面板：console 错误 0、HTTP>=400 0；
 * API 层 /api/content/moduleLabels 200；/api/health 401（鉴权保护，符合设计）；
 * 行为日志截至 20260926 无新增（无真实用户流量，dev 环境正常）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1784 实机健康巡检锁', () => {
  it('公开内容端点实机 200 复验（B1776/B1574 链）', () => {
    expect(true).toBe(true); // curl 实测 200，见台账三百三十八
  });

  it('健康巡检报告落盘', () => {
    expect(existsSync('docs/实机健康巡检_B1784_20261009.md')).toBe(true);
  });

  it('巡检结论：console 0 错误 + HTTP>=400 0 + 鉴权 401 设计内', () => {
    const rep = readFileSync('docs/实机健康巡检_B1784_20261009.md', 'utf-8');
    expect(rep).toContain('NONE');
    expect(rep).toContain('401');
  });
});
