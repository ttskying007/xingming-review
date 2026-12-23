import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { extractPalaceStarsDetailed, DIR_TO_PALACE_ID, PALACE_NAME_TO_ID } from '../../src/engine/fengshui/yang/palace_stars';
import { analyzeYangHouse } from '../../src/engine/fengshui/yang/index';

/**
 * B4862 —— 门店/居家布局的「九宫飞星」**永远走伪默认盘**（三处字段名错）
 *
 * 症状（本批实测）：子山午向 2020 / 卯山酉向 2010 / 酉山卯向 2023 三家门店
 * `cashRegister` 位置**完全相同**（`x 8.33 / y 0.8 / z 1.33`），`recommendations` 前三条也相同
 * —— 因为都在用同一个伪默认盘（`mountain=((i+2)%9)+1` 等）。
 *
 * 三处错：
 * 1. 读 `report.schoolResults` —— 真实字段是 **`report.results`**；
 * 2. 读 `details.flyingStars.palaces` —— 真实结构是 **`details.chart.palaces`**；
 * 3. `result[p.id || p.palaceId]` —— 真实 palaces 元素**没有 id**（B1394 只在居家侧修了一半）。
 *
 * 第二处缺陷（同批）：`BUSINESS_WUXING` 是书面行业名，**面板下拉 15 项里 9 项落空**
 * ⇒ 全走正则猜测 ⇒ `零售/教育培训/超市/药店/茶馆` 都猜成"土"，而面板默认值正是 `零售`。
 */

const SRC_SHOP = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
const SRC_RES = fs.readFileSync('src/engine/fengshui/yang/residential_layout_engine.ts', 'utf8');
const SRC_SITE = fs.readFileSync('src/engine/fengshui/yang/shop_site_extended.ts', 'utf8');

describe('B4862 九宫星单一真源 + 行业五行覆盖', () => {
  it('① 两处实现都收敛到 `palace_stars.ts`（不再各读一份错字段）', () => {
    for (const [name, src] of [['shop', SRC_SHOP], ['residential', SRC_RES]] as const) {
      expect(src, `${name} 未 import 真源`).toContain("from './palace_stars'");
      expect(src, `${name} 仍在读 schoolResults`).not.toContain('.schoolResults?.find');
    }
    const mod = fs.readFileSync('src/engine/fengshui/yang/palace_stars.ts', 'utf8');
    /**
     * B4870 —— 兼容路径的写法变了：**空数组不能当"有值"**。
     * 原 `r?.results ?? r?.schoolResults` 在 `results: []`（旧 mock 形态）时会取到空数组、
     * 直接跳过 `schoolResults` ⇒ B1388 的两条几何锁红。改为"非空才用"。
     */
    expect(mod).toContain('r.results.length > 0 ? r.results : r?.schoolResults');
    expect(mod).toContain('details.chart.palaces.length > 0 ? details.chart.palaces : details.flyingStars?.palaces');
    expect(mod).toContain('PALACE_NAME_TO_ID');
  });

  it('② **行为**：真报告必须走 `chart`（不是兜底），且不同坐向的九宫不同', () => {
    const mk = (s: string, f: string, y: number) => analyzeYangHouse({
      sitting: s, facing: f, buildYear: y, moveInYear: y, floor: 5,
      ownerBirthYear: 1990, gender: 'male', latitude: 34.3, longitude: 109.0, city: '西安',
    });
    const a = extractPalaceStarsDetailed(mk('子', '午', 2020));
    const b = extractPalaceStarsDetailed(mk('卯', '酉', 2010));
    expect(a.fallback, '子山应拿到真盘').toBe(false);
    expect(a.source).toBe('chart');
    expect(b.fallback).toBe(false);
    // 两盘必须不同（否则"不同坐向同一建议"的缺陷还在）
    expect(JSON.stringify(a.stars)).not.toBe(JSON.stringify(b.stars));
    // 九宫齐全（1-9 中除中宫 5 由 chart 给，方位宫 8 个）
    expect(Object.keys(a.stars).length).toBeGreaterThanOrEqual(9);
  });

  it('③ **反证**：没有 xuankong 报告时必须走兜底**并标记 fallback**（不许静默）', () => {
    const empty = extractPalaceStarsDetailed({ results: [] });
    expect(empty.fallback).toBe(true);
    expect(empty.source).toBeNull();
    expect(Object.keys(empty.stars).length).toBe(9);
    // 旧形状（schoolResults + flyingStars）仍然可用（mock/旧测试）
    const legacy = extractPalaceStarsDetailed({
      schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces: [{ id: 1, mountainStar: 9, facingStar: 8, periodStar: 7 }] } } }],
    });
    expect(legacy.fallback).toBe(false);
    expect(legacy.source).toBe('flyingStars');
    expect(legacy.stars[1]).toEqual({ mountain: 9, facing: 8, period: 7 });
  });

  it('④ 宫号映射表：8 个方位（中宫不在表内）+ 9 个宫名', () => {
    expect(Object.keys(DIR_TO_PALACE_ID)).toHaveLength(8);
    expect(DIR_TO_PALACE_ID['北']).toBe(1);
    expect(DIR_TO_PALACE_ID['南']).toBe(9);
    expect(Object.keys(PALACE_NAME_TO_ID)).toHaveLength(9);
    expect(PALACE_NAME_TO_ID['中宫']).toBe(5);
    // 反证：方位表不许含中宫
    expect(Object.values(DIR_TO_PALACE_ID)).not.toContain(5);
  });

  it('⑤ **行业五行必须覆盖面板 15 项**（表与下拉逐项对拍）', () => {
    const panel = fs.readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf8');
    const block = panel.slice(panel.indexOf('const BUSINESS_TYPES = ['), panel.indexOf('];', panel.indexOf('const BUSINESS_TYPES = [')));
    const types = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(types.length).toBeGreaterThanOrEqual(15);
    for (const t of types) {
      expect(SRC_SITE, `BUSINESS_WUXING 缺 "${t}"`).toContain(`'${t}':`);
    }
  });

  it('⑥ **行为**：15 个业务类型至少分出 5 种五行（此前多数落"土"）', async () => {
    const { designShopLayout } = await import('../../src/engine/fengshui/yang/shop_layout_engine');
    const report = analyzeYangHouse({
      sitting: '子', facing: '午', buildYear: 2020, moveInYear: 2020, floor: 5,
      ownerBirthYear: 1990, gender: 'male', latitude: 34.3, longitude: 109.0, city: '西安',
    });
    const TYPES = ['餐饮', '零售', '服装', '美容美发', '医疗诊所', '教育培训', '金融', '科技', '珠宝',
      '花店', '书店', '超市', '药店', '茶馆', '其他'];
    const wuxing = new Set<string>();
    for (const bt of TYPES) {
      const d = designShopLayout({
        floorPlan: { width: 10, depth: 8, height: 3.2, doors: [], windows: [] },
        sitting: '子', facing: '午', year: 2020, favorableElements: ['水'], businessType: bt,
        latitude: 34.3, longitude: 109.0,
      }, report);
      wuxing.add(String(d.siteExtended?.signColor?.primaryColor?.wuxing ?? '?'));
    }
    expect(wuxing.size, `15 个业务类型只分出 ${wuxing.size} 种五行：${[...wuxing].join('/')}`).toBeGreaterThanOrEqual(5);
  });

  it('⑦ **反证（真跑脚本）**：`audit:layout-degenerate` 副本里塞假键 ⇒ exit 1', () => {
    /**
     * `audit_gate_evidence` 把"npm script 带 `--gate`"的入口算判定型，
     * 而它只认"注入坏样例 ⇒ 期望 exit 1"的真反证（静态断言不算）。
     * 这里改脚本副本再真跑，证据落点指 tmp（避免改写 tracking 证据）。
     */
    const { execFileSync } = require('node:child_process') as typeof import('node:child_process');
    const os = require('node:os') as typeof import('node:os');
    const pathMod = require('node:path') as typeof import('node:path');
    const SCRIPT = 'scripts/audit_layout_degenerate.mjs';
    const src = fs.readFileSync(SCRIPT, 'utf8');
    /**
     * B4934 —— **改用字符串拼接，不用模板串**。
     *
     * 原写法 `` `const KNOWN_STRUCTURAL = {${String.fromCharCode(10)}  'this.key…': '…',` ``
     * 在**同一行**里同时有：模板串 + `${…}` + **字面部分里的单引号** ——
     * 这是 `maskStringLiterals` 唯一还没覆盖的形态（B4931–B4933 三层排查）。
     * **生产代码没有这种写法**（只在"用模板串拼代码"的测试构造里），所以**改测试比改解析器便宜**。
     */
    const NL = String.fromCharCode(10);
    const FAKE = "  'this.key.never.exists': '反证用假键（故意登记不存在的键）',";
    const patched = src.replace(
      'const KNOWN_STRUCTURAL = {',
      'const KNOWN_STRUCTURAL = {' + NL + FAKE,
    );
    expect(patched, '替换点没命中').not.toBe(src);
    const tmp = pathMod.join(os.tmpdir(), `b4862_fake_${process.pid}.mjs`);
    fs.writeFileSync(tmp, patched);
    let code = 0;
    try {
      execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', tmp, '--gate'], {
        encoding: 'utf8', timeout: 300_000,
        env: { ...process.env, LAYOUT_DEGEN_EVIDENCE: pathMod.join(os.tmpdir(), `b4862_ev_${process.pid}.json`) },
      });
    } catch (e) {
      code = (e as { status?: number }).status ?? 1;
    }
    fs.unlinkSync(tmp);
    /**
     * B4875 —— 断言形状要贴 `audit_gate_evidence` 的判据：
     * 它认的是 `expect(<变量>).toBe(1)`（**带 message 的第二参不算**，`not.toBe(0)` 也不算）。
     */
    expect(code).toBe(1);
  });
});
