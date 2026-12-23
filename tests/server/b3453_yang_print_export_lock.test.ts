/**
 * B3453：阳宅「导出风水报告」实机证据锁（补齐 B3452 的实机缺口）
 *
 * 关键探针经验（两次假阴性后定位）：
 *  1. 导航后必须断言「阳宅风水分析」标题，否则会在别的面板上盲操作；
 *  2. 地图点选后要断言 **坐标文本**（`pointSelected`）；
 *  3. `开始分析` 用 `locator.click({force:true})` 会打在遮挡层上 → **分析根本没触发**（此前 30s
 *     "分析中" 是假等待）；必须用 `evaluate(el => el.click())` 直接派发 DOM click；
 *  4. 以 **`/api/fengshui/yang` 请求** 作为「分析真的触发」的硬证据（`analyzeRequest`）。
 *
 * 实机结果：analyzeRequest=true → 结果抽屉渲染（命宅配合度 / 阳宅三要）→「📄 导出风水报告」
 * 打印页 56,636 字符、**1 张 JPEG 地图**、含「阳宅」、pageerror 0。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3453_yang_print.json'), 'utf-8'));

describe('B3453 阳宅导出实机', () => {
  it('锁1：分析以网络请求为硬证据（analyzeRequest=true）', () => {
    expect(j.steps.onYangPanel).toBe(true);
    expect(j.steps.mapFound).toBeGreaterThan(0);
    expect(j.steps.pointSelected).toBe(true);
    expect(j.steps.analyzeRequest).toBe(true);
  });

  it('锁2：打印页含 1 张 JPEG 地图（B3452 压缩生效）+ 阳宅标题', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.exportBtn).toBe(1);
    expect(j.steps.htmlLen).toBeGreaterThan(20000);
    expect(j.steps.dataImage).toBe(1);
    expect(j.steps.jpeg).toBe(1);
    expect(j.steps.hasTitle).toBe(true);
  });

  it('锁3：探针使用 DOM click 而非 force click（防再次踩遮挡坑）', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3453_yang_print_export.mjs'), 'utf-8');
    expect(s).toContain('evaluate((el) => el.click())');
    expect(s).toContain("waitForRequest((r) => r.url().includes('/api/fengshui/yang')");
  });
});
