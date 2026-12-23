/**
 * B1009 永久测试：na 余量**复核结论快照锁**（防止静默变更 + 固化本次复核证据）
 *
 * 背景：na 余量此前已在 B966–B991 分批裁定（可推进者落表、无据者封档）。
 * 本批（B1009）对其中 **3 例**做**语料复核**：
 *   ① `n032 勾绞` —— 语料《珞琭子三命消息賦》王廷光注：「岁命前三辰为勾，后三辰为绞，
 *      不可在元命日时二运之上，遇之者主非灾横祸…」；但 lib 已按**「＝勾神/绞杀组合系，
 *      二者已实装」**裁定（二者为柱层/宫层既存星）⇒ **维持 na**，不重复实装（先例不从覆盖）。
 *   ② `x073 天鸡 / x074 地鸡` —— 语料命中分别在《开元占经》《灵台秘苑》《协纪辨方书》，
 *      均为**星官/步天歌**语境（如「箕四星亦曰天津亦曰天鸡」），**非神煞起例** ⇒ 维持 na。
 *   ③ `m026 比肩夺妻` —— 语料仅见《三命通会·六辛日时断》「二辛分夺妻财」（**具体时日判语**），
 *      **无通则性起例** ⇒ 维持 na（红线 4：不臆造通则）。
 *
 * 本测试锁定：na 总数与 id 全集（含小儿关煞封档余量；B1364 同步 66 条），任何静默增删都会失败。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const NA_ADULT = [
  'n032', 'n035', 'x042', 'x050', 'x052', 'x053',
  'x058', 'x059', 'x060', 'x063', 'x064', 'x065', 'x066', 'x067', 'x069', 'x073',
  'x074', 'x075', 'x076', 'x077', 'x078', 'x079', 'x087', 'x089', 'x092',
  'm014', 'm018', 'm019', 'm020', 'm021', 'm022', 'm023', 'm024', 'm025', 'm026',
];

describe('B1009 na 余量复核结论快照锁', () => {
  it('na 总数 101（小儿关煞封档 66 + 其它 35；B1364 同步：B1294-B1307 儿女关煞五批 24 条落表）', () => {
    const na = SHENSHA_LIB.filter((d) => d.method === 'na');
    expect(na.length).toBe(101);
    const kids = na.filter((d) => d.id.startsWith('c'));
    const adults = na.filter((d) => !d.id.startsWith('c'));
    expect(kids.length).toBe(66);
    expect(adults.length).toBe(35);
  });

  it('非小儿 na 的 id 全集与复核清单完全一致（静默变更即失败）', () => {
    const adults = SHENSHA_LIB.filter((d) => d.method === 'na' && !d.id.startsWith('c'))
      .map((d) => d.id)
      .sort();
    expect(adults).toEqual([...NA_ADULT].sort());
  });

  it('复核三例的档案状态：勾绞（组合系）/ 天鸡·地鸡（非起例）/ 比肩夺妻（无通则）', () => {
    const byId = Object.fromEntries(SHENSHA_LIB.map((d) => [d.id, d]));
    for (const id of ['n032', 'x073', 'x074', 'm026']) {
      expect(byId[id], `${id} 应存在`).toBeTruthy();
      expect(byId[id].method, `${id} 维持 na`).toBe('na');
    }
    // 勾绞的「组合系」依据：其组成部分（勾神/绞杀）确已在宫层实装
    const eng = read('src/engine/bazi/bazi_engine.ts');
    expect(eng).toContain('list.push("勾神")');
    expect(eng).toContain('list.push("绞杀")');
    // lib 中亦留有该裁定说明
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('n032 勾绞（＝勾神/绞杀组合系，二者已实装）');
  });

  it('小儿关煞 91 条中 25 条已落表（B1294-B1307 五批），封档余 66 条（依据《三命通会》「多不验故不录」）', () => {
    const kids = SHENSHA_LIB.filter((d) => d.id.startsWith('c'));
    expect(kids.length).toBe(91); // 91 条入册，其中 25 条实装（B1009 时 4 条 + B1294-B1307 五批 21 条）
    expect(kids.filter((d) => d.method !== 'na').map((d) => d.id).sort()).toEqual([
      'c001', 'c002', 'c003', 'c004', 'c005', 'c006', 'c008', 'c010', 'c011', 'c012',
      'c013', 'c015', 'c017', 'c018', 'c019', 'c026', 'c027', 'c028', 'c032', 'c033',
      'c035', 'c036', 'c069', 'c090', 'c091',
    ]);
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('多不验故不录');
  });

  it('na 条目一律不得被计分（method=na 不参与 calcShensha 命中）', () => {
    const calc = read('src/engine/bazi/shensha_calc.ts');
    // 计分分支以 method 的 `custom:xxx` 名驱动：不得存在 `case 'na'`（否则封档条目会被计分）
    expect(calc).not.toContain("case 'na'");
    expect(calc).not.toContain('case "na"');
    const naIds = SHENSHA_LIB.filter((d) => d.method === 'na').map((d) => d.id);
    expect(naIds.length).toBe(101);
    // B1259：n036 大败已 alias 化（不属 na）
    expect(naIds).not.toContain('n036');
  });
});
