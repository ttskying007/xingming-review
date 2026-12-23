import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3548 — 批命子项目「提示词契约」锁（该子项目无任何测试，先用主项目 vitest 兜一层）
 *
 * 背景（B3547）：`批命/` 是独立 React18+Vite5 工程、独立部署，**没有任何测试文件**，
 * 只能靠 tsc + build 把关。而它的 `prompts.ts` 里写死了大量**业务规则**
 * （六亲条文 ID 区间、钥匙数二次校验、古籍引用格式），这些一旦被误改，
 * tsc/build 都不会红，但产出会失真——正是最需要锁的一类。
 *
 * 本锁只做「契约级」断言（不评估提示词质量）：
 *  ① `prompts` 三个大段存在且非空；
 *  ② 关键业务规则原文仍在（ID 区间 / mod100 校验 / 防造假标注）；
 *  ③ **10 个**体系提示词 JSON 均可解析且非空（B3548 实测：git 全历史只有这 10 个 `*Prompt.json`，
 *     此前 AGENTS 写的「12 个」是错的，已同步修正）。
 */
const PIMING = resolve(__dirname, '../../批命');

describe('B3548 批命提示词契约', () => {
  it('锁1：prompts.ts 三段提示词存在且非空', async () => {
    const mod = await import('../../批命/prompts.ts');
    const prompts = (mod as { prompts?: Record<string, string> }).prompts ?? {};
    for (const key of ['PROMPT_ROLE', 'PROMPT_LOGIC_DETAILED', 'PROMPT_FORMAT']) {
      expect(typeof prompts[key], `${key} 缺失`).toBe('string');
      expect(prompts[key].length, `${key} 过短`).toBeGreaterThan(500);
    }
  });

  it('锁2：六亲条文 ID 区间与钥匙数校验规则原文仍在（业务红线）', async () => {
    const mod = await import('../../批命/prompts.ts');
    const role = (mod as { prompts: Record<string, string> }).prompts.PROMPT_ROLE;
    for (const must of [
      '父ID: 1000-1200',
      '母ID: 1200-1400',
      '配偶ID: 1400-1600',
      '子女ID: 1600-1800',
      '手足ID: 1800-2000',
      '钥匙数二次校验',
      // B4371（锁迁移）：提示词把写法改成"… mod 97 + 3，再 mod 100"（判据本意=双模规则原文在场）⇒ 断这两个片段
      'mod 97',
      'mod 100',
      '【条文存疑：与现实矛盾，仅供参考】',
    ]) {
      expect(role, `缺少业务规则原文：${must}`).toContain(must);
    }
  });

  it('锁3：10 个体系提示词 JSON 均可解析且非空（数量与实测/文档一致）', () => {
    expect(existsSync(PIMING)).toBe(true);
    const jsonFiles = readdirSync(PIMING).filter((f) => /Prompt\.json$/.test(f)).sort();
    expect(jsonFiles.length, `提示词 JSON 数量变化：${jsonFiles.join(',')}`).toBe(10);
    for (const f of jsonFiles) {
      const raw = readFileSync(resolve(PIMING, f), 'utf8');
      // 实测：这 10 个 JSON 是**各体系的血脉提示（简）**，体量 40–1400 字符；长指令在 prompts.ts
      // （ROLE/LOGIC_DETAILED/FORMAT）→ 这里只要求「非空且可解析」，不对篇幅设高阈值（否则会把正常小文件判红）
      expect(raw.trim().length, `${f} 为空`).toBeGreaterThan(20);
      expect(() => JSON.parse(raw), `${f} 不是合法 JSON`).not.toThrow();
    }
  });
});
