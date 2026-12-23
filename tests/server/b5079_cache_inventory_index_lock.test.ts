/**
 * B5079 —— **索引指向的是一份"已被取代"的文档**（缓存清单）
 *
 * 现场（2026-11-25 普查 `docs/*.md` 零引用时）：
 * - `docs/cache_storage_inventory.md`（15KB，2026-08）开篇就写「**本文档扩展并取代 `docs/缓存清单.md`**」，
 *   因为它只覆盖浏览器端，且 `xmsy_ai_chat_history` 记成 `localStorage` —— **实际代码是 `sessionStorage`**
 *   （`AIChatPanel.tsx` 读写的都是 sessionStorage）；
 * - 而 `AGENTS.md §五/§九` 仍把读者指向**旧那份**，新那份**零引用**（接手者永远找不到）。
 *
 * ⇒ 两件事：
 * 1. **旧文档加"已被取代"横幅**（指向新文档 + 点明那处过期条目），保留历史追溯；
 * 2. **AGENTS 索引改指现行文档**（并在同一行标注旧文档已取代）。
 *
 * 本锁同时钉住**事实本身**（`xmsy_ai_chat_history` 在 sessionStorage），防止两份文档一起漂。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const OLD = 'docs/缓存清单.md';
const NEW = 'docs/cache_storage_inventory.md';
const CODE = 'src/components/panels/AIChatPanel.tsx';
const AGENTS = 'AGENTS.md';

describe('B5079 缓存清单：索引指向现行版，旧版标"已被取代"', () => {
  it('锁1：`AGENTS.md` 指向**现行**文档（`cache_storage_inventory.md`），并标注旧版已被取代', () => {
    const s = fs.readFileSync(AGENTS, 'utf8');
    expect(s).toContain('docs/cache_storage_inventory.md');
    // §九 索引行里旧文档必须带"已被取代"
    const line = s.split(String.fromCharCode(10)).find((l) => l.includes('docs/缓存清单.md'));
    expect(line, 'AGENTS 里找不到 docs/缓存清单.md 的索引行').toBeTruthy();
    expect(line).toContain('已被取代');
  });

  it('锁2：旧文档顶部有"已被取代"横幅，且**在表格之前**（读者先看到警告）', () => {
    const s = fs.readFileSync(OLD, 'utf8');
    const banner = s.indexOf('已被取代');
    const table = s.indexOf('| key |');
    expect(banner).toBeGreaterThan(-1);
    expect(table).toBeGreaterThan(-1);
    expect(banner).toBeLessThan(table);
    // 横幅必须指向新文档 + 点明那处过期
    expect(s.slice(0, table)).toContain(NEW);
    expect(s.slice(0, table)).toContain('xmsy_ai_chat_history');
  });

  it('锁3：**事实**（代码）—— `xmsy_ai_chat_history` 在 `sessionStorage`，不是 localStorage', () => {
    const code = fs.readFileSync(CODE, 'utf8');
    expect(code).toContain("const STORAGE_KEY = 'xmsy_ai_chat_history';");
    expect(code).toContain('sessionStorage.setItem(STORAGE_KEY');
    expect(code).toContain('sessionStorage.getItem(STORAGE_KEY)');
    // 反证：不许出现 localStorage 读写这个 key
    expect(code).not.toMatch(/localStorage\.(get|set|remove)Item\(STORAGE_KEY/);
  });

  it('锁4：现行文档的 3.2 条与代码一致（两份文档不许一起漂）', () => {
    const s = fs.readFileSync(NEW, 'utf8');
    const line = s.split(String.fromCharCode(10)).find((l) => l.includes('xmsy_ai_chat_history'));
    expect(line).toBeTruthy();
    expect(line).toContain('sessionStorage');
    expect(line).toContain('缓存清单.md'); // 明写"修正旧条目"
  });

  it('锁5（反证）：旧文档若删掉横幅 ⇒ 锁2 必红（判据不是恒真）', () => {
    const s = fs.readFileSync(OLD, 'utf8');
    const stripped = s.replace(/已被取代/g, '');
    const banner = stripped.indexOf('已被取代');
    expect(banner).toBe(-1); // 反证：去掉后确实找不到
    // 而原文件必须找得到
    expect(s.indexOf('已被取代')).toBeGreaterThan(-1);
  });

  /**
   * 锁6 —— **审计/评估报告也必须可发现**。
   *
   * 普查（B5079）：`docs/*.md` 共 229 份，其中 **44 份零引用**。分类后：
   * - 22 份是**纯历史记录**（`古籍实装记录_B*` / `古籍对拍报告_B*` / `数据完整性报告_B*` / `运行日志分析报告_B*`）
   *   ⇒ 按批次号搜即可，**不给白名单**（B4887：历史类允许孤儿）；
   * - 7 份 `补全-*事件推演规格.md` 已被 §九 的**通配**覆盖（`docs/补全-{…}事件推演规格.md`）；
   * - **15 份是“该被索引却没索引”的运营/审计文档** ⇒ 本条锁逐个点名。
   */
  it('锁6：15 份运营/审计报告必须在 `AGENTS §九` 里逐个点名', () => {
    const s = fs.readFileSync(AGENTS, 'utf8');
    const must = [
      'docs/需求审计清单.md',
      'docs/fengshui_rules_application_audit.md',
      'docs/全体系规则覆盖度审计报告.md',
      'docs/缺失项加入评估报告.md',
      'docs/data_acquisition_report.md',
      'docs/redeem_code_algorithm.md',
      'docs/user_data_save_audit.md',
      'docs/user_data_storage_audit.md',
      'docs/完整报告载荷审计_20261027.md',
      'docs/探针等待策略审计_20261108.md',
      'docs/三元链else兜底清单_20261107.md',
      'docs/堪舆集成反校专项报告.md',
      'docs/门店外煞检测覆盖审计.md',
      'docs/户型AI识别CubiCasa5k集成复盘.md',
      'docs/历史对话复盘与质变提升总结.md',
    ];
    const missing = must.filter((p) => !s.includes(p));
    expect(missing, `未索引：${missing.join(', ')}`).toEqual([]);
    // 每份都真实存在（防改名后索引断链）
    expect(must.filter((p) => !fs.existsSync(p))).toEqual([]);
  });
});
