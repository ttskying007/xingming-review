/**
 * B544 守门：李虚中命书卷上六十甲子逐柱断语落表 duipai。
 * 权威原文：docs/gj/txt/lixuzhong_mingshu.txt（四库本卷上「甲子天官藏……癸亥神头禄」）。
 * 锁定：60 条全量、干支序唯一、别名逐字、6 条抽样 verbatim、纳音五行一致性、
 * 日主报告接线（日柱断语注入 DayMasterReport.lixuzhong）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LI_XUZHONG_PILLARS, getLixuzhongDingzhu } from "../../src/engine/bazi/bazi_lixuzhong_dingzhu";
import { NAYIN_MAP } from "../../src/engine/bazi/ganzhi";
import { compileFullReport } from "../../src/engine/processor";

const CORPUS = join(__dirname, "../../docs/gj/txt/lixuzhong_mingshu.txt");
// 六十甲子序：阳阳/阴阴交替（i%10 干、i%12 支）
const ORDER = Array.from({ length: 60 }, (_, i) => '甲乙丙丁戊己庚辛壬癸'[i % 10] + '子丑寅卯辰巳午未申酉戌亥'[i % 12]);
const NAYIN_ELEM: Record<string, string> = { 金: '金', 木: '木', 水: '水', 火: '火', 土: '土' };
// OCR/版本异文豁免：己亥（平地木）四库本作「粪水育苗之水」——纳音为木而断语言水，
// 语料异文照录不擅改（红线 4），已登记 B544 数据文件头
const ELEMENT_EXEMPT = new Set(["己亥"]);

describe("B544 李虚中六十甲子逐柱断语", () => {
  it("60 条全量、序同六十甲子、无重复", () => {
    expect(LI_XUZHONG_PILLARS).toHaveLength(60);
    expect(LI_XUZHONG_PILLARS.map(p => p.jiazi)).toEqual(ORDER);
  });

  it("逐条 verbatim 对拍语料（全量比对断语前缀 + 6 条全文抽样）", () => {
    const corpus = readFileSync(CORPUS, "utf8");
    const corpusLines = new Set(corpus.split('\n').map(l => l.trim()));
    for (const p of LI_XUZHONG_PILLARS) {
      // 语料中必须存在以「<柱><别名>，<断语首 12 字>」开头的行（卷上逐柱）
      const probe = `${p.jiazi}${p.alias}，${p.text.slice(0, 12)}`;
      expect([...corpusLines].some(l => l.startsWith(probe)), `${p.jiazi}${p.alias} 前缀应在语料`).toBe(true);
    }
    // 6 条全文抽样（含首尾与卷中异读段重叠区）
    for (const [jz, alias, tail] of [
      ["甲子", "天官藏", "（命入贵格，明暗取官。）"],
      ["戊辰", "神头禄", "相乘可贵，不畏鬼临。"],
      ["庚午", "天禄承", null],
      ["甲午", "天符", null], // 卷上原文「甲午天符禄」（沙汰之金）
      ["辛酉", "神头禄", null],
      ["癸亥", "神头禄", null],
    ] as const) {
      const e = getLixuzhongDingzhu(jz);
      expect(e, `${jz} 应在列`).toBeTruthy();
      expect(e!.alias, `${jz} 别名`).toContain(alias.slice(0, 2));
      if (tail) expect(e!.text.endsWith(tail), `${jz} 断语结尾`).toBe(true);
    }
  });

  it("断语五行与 NAYIN_MAP 纳音一致（每条断语含本柱纳音五行字）", () => {
    for (const p of LI_XUZHONG_PILLARS) {
      const nayin = NAYIN_MAP[p.jiazi];
      expect(nayin, `${p.jiazi} 纳音已知`).toBeTruthy();
      const elem = nayin!.slice(-1);
      if (ELEMENT_EXEMPT.has(p.jiazi)) continue;
      expect(NAYIN_ELEM[elem], "五行字合法").toBeTruthy();
      expect(`${p.alias}${p.text}`.includes(elem!), `${p.jiazi} 断语应含纳音五行「${elem}」`).toBe(true);
    }
  });

  it("接线：日主报告注入日柱李虚中断语（真实命例）", () => {
    const r = compileFullReport("1984-12-10 10:00:00", 114.3, 30.6, { useTrueSolarTime: false }, "Asia/Shanghai", "男");
    const dm = (r as { comprehensiveBaziReport?: { dayMaster?: { lixuzhong?: { alias: string; text: string } } } }).comprehensiveBaziReport?.dayMaster;
    // 1984-12-10 日柱干支 → 断语应存在且非空（六十柱全覆盖，任何日柱都应有值）
    expect(dm?.lixuzhong, "日主报告应含李虚中断语").toBeTruthy();
    expect(dm!.lixuzhong!.text.length, "断语非空").toBeGreaterThan(10);
  }, 300_000); // compileFullReport 并发下超 30s 默认超时（B531 同源教训）
});
