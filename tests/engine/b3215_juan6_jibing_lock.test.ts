/**
 * B3215 命海卷六「五行所属疾病」域——装机锁
 *
 * 装机：木命见金（申酉旺乡）/火命见水（亥子旺地）/金命见火（巳午推定）/水命见土（半句无旺乡限定）。
 * 登记不装：土命见木段全缺；水段余文 OCR 讹乱；干支所属疾病表仅数据在册随注记引用。
 * 「X命」两读登记机判从日主；寿元红线不触（倾向注记非诊断非死亡时序）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJuan6Jibing, GAN_ORGAN_MAP, ZHI_AILMENT_MAP } from '../../src/engine/bazi/bazi_juan6_jibing.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

function chartOf(dayGan: string, pillars: [string, string][]): BaziChart {
  const [y, m, d, h] = pillars;
  return {
    year: { gan: y[0], zhi: y[1] },
    month: { gan: m[0], zhi: m[1] },
    day: { gan: d[0], zhi: d[1] },
    hour: { gan: h[0], zhi: h[1] },
  } as unknown as BaziChart;
}

describe('B3215 命海卷六五行所属疾病装机锁', () => {
  it('锁1: 木命见金+申酉旺乡 → 肝胆病倾向命中', () => {
    // 甲日+庚金透+申支（旺乡）
    const r = assessJuan6Jibing(chartOf('甲', [['壬', '子'], ['庚', '申'], ['甲', '寅'], ['丙', '子']]));
    const hit = r.rules.find((x) => x.id === '木命见金');
    expect(hit).toBeTruthy();
    expect(hit!.hit).toBe(true);
    expect(hit!.verdict).toContain('主肝胆病倾向');
    expect(hit!.verdict).toContain('非诊断');
    expect(hit!.reason).toContain('旺乡');
  });

  it('锁2: 木命见金但无旺乡支 → 不构成（旺乡为必要条件）', () => {
    // 甲日+庚金透，地支无申酉（藏干戊/辛=丑藏辛?——丑藏己癸辛含辛，须避）
    const r = assessJuan6Jibing(chartOf('甲', [['壬', '子'], ['庚', '子'], ['甲', '寅'], ['丙', '辰']]));
    // 子=癸(水)、辰=戊乙癸(水土木)——均无金 ✓
    const hit = r.rules.find((x) => x.id === '木命见金')!;
    expect(hit.hit).toBe(false);
    expect(hit.reason).toContain('旺乡');
  });

  it('锁3: 火命见水+亥子旺地 → 小肠心疾；支藏干即可触发「见水」', () => {
    const r = assessJuan6Jibing(chartOf('丙', [['壬', '子'], ['壬', '申'], ['丙', '午'], ['甲', '午']]));
    const hit = r.rules.find((x) => x.id === '火命见水')!;
    expect(hit.hit).toBe(true);
    expect(hit.verdict).toContain('小肠心疾');
    // 藏干触发：丑藏癸（水）
    const r2 = assessJuan6Jibing(chartOf('丁', [['辛', '丑'], ['庚', '子'], ['丁', '巳'], ['庚', '戌']]));
    const hit2 = r2.rules.find((x) => x.id === '火命见水')!;
    expect(hit2.hit).toBe(true); // 子支旺乡+丑藏癸
  });

  it('锁4: 金命见火+巳午旺处（「巳年」脱「午」对仗推定）→ 肺经受病', () => {
    const r = assessJuan6Jibing(chartOf('庚', [['丁', '巳'], ['丙', '戌'], ['庚', '辰'], ['戊', '寅']]));
    // 巳支旺乡+丙丁透（火）+寅藏丙
    const hit = r.rules.find((x) => x.id === '金命见火')!;
    expect(hit.hit).toBe(true);
    expect(hit.verdict).toContain('大肠肺经受病');
    expect(hit.quote).toContain('金命見火及巳年旺處'); // 讹字照录
  });

  it('锁5: 水命见土（半句无旺乡限定）→ 下元冷疾；土命四条全不触发', () => {
    const r = assessJuan6Jibing(chartOf('壬', [['戊', '子'], ['己', '未'], ['壬', '申'], ['戊', '申']]));
    const hit = r.rules.find((x) => x.id === '水命见土')!;
    expect(hit.hit).toBe(true);
    expect(hit.verdict).toContain('下元冷疾');
    // 土命（戊日）：木命/火命/金命/水命四条全不构成
    const r2 = assessJuan6Jibing(chartOf('戊', [['甲', '寅'], ['乙', '卯'], ['戊', '戌'], ['乙', '卯']]));
    expect(r2.rules.every((x) => !x.hit)).toBe(true);
    expect(r2.coverageNote).toContain('土命见木段语料全缺');
  });

  it('锁6: 「X命」从日主——非当日主五行该条不判（甲日不触发火命见水）', () => {
    const r = assessJuan6Jibing(chartOf('甲', [['壬', '亥'], ['壬', '子'], ['甲', '申'], ['庚', '午']]));
    const fire = r.rules.find((x) => x.id === '火命见水')!;
    expect(fire.hit).toBe(false);
    expect(fire.reason).toContain('非火命');
  });

  it('锁7: 映射表数据在册+两读登记+runner/BaziPanel 接线锚', () => {
    expect(GAN_ORGAN_MAP['甲']).toBe('肝');
    expect(GAN_ORGAN_MAP['丙']).toBe('小肠');
    expect(ZHI_AILMENT_MAP['子']).toBe('疝气');
    expect(ZHI_AILMENT_MAP['亥']).toBe('头肝');
    // runner 接线
    const runner = readFileSync(join(__dirname, '../../src/engine/runners/bazi_runner.ts'), 'utf-8');
    expect(runner).toContain('assessJuan6Jibing(baziChart)');
    expect(runner).toContain('juan6JibingResult');
    // BaziPanel 前端接线
    const panel = readFileSync(join(__dirname, '../../src/components/panels/BaziPanel.tsx'), 'utf-8');
    expect(panel).toContain('五行所属疾病倾向（命海卷六·非诊断）');
    expect(panel).toContain('juan6JibingResult?.rules');
  });

  it('锁8: 语证锚+登记不装负断言+寿元红线', () => {
    const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/minghai_quanbian_juan6.txt'), 'utf-8');
    expect(corpus).toContain('木命見金');
    expect(corpus).toContain('及申酉旺鄉');
    expect(corpus).toContain('下元冷疾');
    // 运行时全量规则文本（四命位各采一例覆盖全 DEFS）
    const results = [
      assessJuan6Jibing(chartOf('甲', [['庚', '申'], ['庚', '子'], ['甲', '寅'], ['丙', '子']])),
      assessJuan6Jibing(chartOf('丙', [['壬', '子'], ['壬', '申'], ['丙', '午'], ['甲', '午']])),
      assessJuan6Jibing(chartOf('庚', [['丁', '巳'], ['丙', '戌'], ['庚', '辰'], ['戊', '寅']])),
      assessJuan6Jibing(chartOf('壬', [['戊', '子'], ['己', '未'], ['壬', '申'], ['戊', '申']])),
    ];
    const allText = JSON.stringify(results.flatMap((r) => r.rules.map((x) => x.verdict + x.quote)));
    expect(allText).toContain('主肝胆病倾向');
    expect(allText).not.toContain('寿');
    expect(allText).not.toContain('死亡');
    expect(allText).toContain('非诊断');
    const mod = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_juan6_jibing.ts'), 'utf-8');
    // 登记不装：土命段无独立 DEFS 条目（恰 4 条）
    expect(mod).toContain("id: '木命见金'");
    expect(mod).toContain("id: '水命见土'");
    expect(mod).not.toContain("id: '土命见木'"); // 全缺登记
    expect(mod).not.toContain("id: '土命'");
    // 干支疾病表未扩独立判据（ZHI_AILMENT_MAP 仅数据在册）
    expect(Object.keys(ZHI_AILMENT_MAP).length).toBe(12);
  });
});
