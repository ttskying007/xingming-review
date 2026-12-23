# -*- coding: utf-8 -*-
"""重建 src/data/seed_cases.ts 的 qianli/shenshu 段，与服务端权威数据一致；star-* 段原样保留。幂等。"""
import json, io, os

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BS = chr(92)  # backslash

with io.open(os.path.join(root, 'server/data/case_library.json'), encoding='utf-8') as f:
    lib = json.load(f)
lst = lib['cases'] if isinstance(lib, dict) else lib
q = [c for c in lst if c['id'].startswith('book-qianli')]
s = [c for c in lst if c['id'].startswith('book-shenshu')]

src_path = os.path.join(root, 'src/data/seed_cases.ts')
with io.open(src_path, encoding='utf-8') as f:
    src = f.read()
star_lines = [l.strip() for l in src.split('\n') if '{ id: "star-' in l]
assert len(star_lines) == 42, 'star lines %d' % len(star_lines)

# 旧 DEFS 中 qianli 条目的 chapter/verdict 保留（服务端同 id 行无此字段，只有 notes）
import re
old_cv = {}
for m in re.finditer(r'id: "(book-qianli-\d+)"[^\n]*?chapter: "((?:[^"\\]|\\.)*)"[^\n]*?verdict: "((?:[^"\\]|\\.)*)"', src):
    old_cv[m.group(1)] = (m.group(2), m.group(3))
for c in q:
    if c['id'] not in old_cv:
        raise KeyError('missing chapter/verdict in old seed for ' + c['id'])


def esc(v):
    return str(v).replace(BS, BS + BS).replace('"', BS + '"')


def esc_nl(v):
    """转义为 TS 字符串字面量内容（含换行 → \\n）"""
    return esc(v).replace('\n', BS + 'n')


qianli = []
for c in q:
    chapter, verdict = old_cv[c['id']]
    qianli.append(
        '  { id: "%s", name: "%s", gender: "%s", birthYear: %d, birthMonth: %d, birthDay: %d, birthHour: %d, chapter: "%s", verdict: "%s", provenance: "constructed" },' % (
            c['id'], esc(c['name']), c['gender'], c['birthYear'], c['birthMonth'], c['birthDay'], c['birthHour'],
            esc(chapter), esc(verdict)))

shenshu = []
for c in s:
    notes = esc_nl(c['notes'])
    verdict = esc_nl(c.get('verdict') or (c.get('notes') or '').split('\n')[1] or '')
    tags = c.get('tags') or ['神数']
    tag2 = esc(tags[1]) if len(tags) > 1 else '神数'
    shenshu.append(
        '  { id: "%s", name: "%s", gender: "%s", birthYear: %d, birthMonth: %d, birthDay: %d, birthHour: %d, chapter: "三大神数条文示范", verdict: "%s", notesOverride: "%s", tagsOverride: ["神数关键条文", "%s"], provenance: "constructed" },' % (
            c['id'], esc(c['name']), c['gender'], c['birthYear'], c['birthMonth'], c['birthDay'], c['birthHour'],
            verdict, notes, tag2))

notes_line = ('  notes: d.notesOverride ?? "【出处】《千里命稿·" + d.chapter + "》'
              + BS + 'n【断语】" + d.verdict + "' + BS + 'n【说明】构造示范命例：出生日时按断语月令在民国年份内回填（干支与断语一致，非原书真实命例），用于验证断语条件与命局对应关系。",')

header = '''/**
 * seed_cases.ts — 命例库内置示范案例（C3）
 *
 * 来源标注（P2 修正）：book-qianli-XXX 41 条案例全部为「构造示范」——依据《千里命稿》十干月令断语
 *       （src/engine/bazi/bazi_readings.ts L561-643）的月令条件提炼命局特征，
 *       出生日时在民国纪年（1922-1934，干支不变）内回填与断语月令相符的真实日期（与服务端
 *       server/data/case_library.json 同名行字段一致），并非原书真实命例，provenance='constructed' 如实标注。
 * G7.2 扩展：star-XXX 42 条为「现代名人真实命例」——公开可考的出生日期（公历），
 *       出生时辰多数未见公开资料 → birthHour=0（子时）占位并在 notes 注明，
 *       provenance='original'（生日确凿；时辰占位仅供学习参考，排盘结果置信度见 notes）。
 * P2 需求8 扩展：book-shenshu-001..005 为「三大神数关键条文示范」——条文摘自交付包真表，
 *       出生数据为占位构造，用于案例对比验证时展示神数条文命中链路。
 *       与服务端 server/data/case_library.json 同名行保持字段一致（同步不抖动）。
 *
 * 写入策略（配合 engine/case_library.ts ensureSeedCases）：
 *   - 仅首次初始化写入本地命例库（xmsy_case_seed_v2 标记；v1 老库幂等回填 provenance）
 *   - 用户删除后不再复活（本地物理删除 + 同步基线推进双保险）
 *   - 不进入服务端 seed 流程：随首次同步上传，与用户案例同轨管理
 */

import type { BirthCase } from "../engine/case_library.ts";

/** Seed 命例输入：id 固定 book-qianli-XXX / book-shenshu-XXX / star-XXX；starCode/createdAt/updatedAt 由 ensureSeedCases 补全 */
export type SeedCaseInput = Omit<BirthCase, "createdAt" | "updatedAt" | "starCode">;

interface SeedDef {
  id: string;
  name: string;
  gender: "male" | "female";
  birthYear: number;
  birthMonth: number;
  /** 构造示范按断语月令回填的真实日期；名人命例给真实出生日 */
  birthDay?: number;
  /** 构造示范统一 4 时（辰时）；名人命例未见公开时辰 → 0（子时）占位 */
  birthHour?: number;
  /** 出生地（市一级，公开资料） */
  locationName?: string;
  /** 断语出处篇目（构造示范）/ 数据出处（名人命例） */
  chapter: string;
  /** 断语全文（取自 bazi_readings.ts 千里命稿断语表） */
  verdict: string;
  /** 名人命例/神数条文示范专用备注（与服务端 case_library.json 同行一致）；缺省走构造示范模板 */
  notesOverride?: string;
  /** 名人命例/神数条文示范专用标签；缺省 ["千里命稿", "示范案例"] */
  tagsOverride?: string[];
  /** 来源属性：original=原书真实命例 / constructed=按断语月令构造的示范命例（P2 如实标注） */
  provenance: "original" | "constructed";
}

const DEFS: SeedDef[] = [
'''

tail = '''
];

/** 内置案例（41 条千里命稿构造示范 + 5 条神数条文示范 + 42 条名人命例 = 88 条）；source=book 标识内置案例 */
export const SEED_CASES: SeedCaseInput[] = DEFS.map((d) => ({
  id: d.id,
  name: d.name,
  gender: d.gender,
  birthYear: d.birthYear,
  birthMonth: d.birthMonth,
  birthDay: d.birthDay ?? 15,
  birthHour: d.birthHour ?? 4,
  locationName: d.locationName,
  provenance: d.provenance,
''' + notes_line + '''
  tags: d.tagsOverride ?? ["千里命稿", "示范案例"],
  source: "book",
}));
'''

body = (header + '\n'.join(qianli) + '\n' + '\n'.join(shenshu) + '\n'
        + '\n'.join('  ' + l for l in star_lines) + tail)
with io.open(src_path, 'w', encoding='utf-8') as f:
    f.write(body)
print('written ok: qianli=%d shenshu=%d star=%d' % (len(qianli), len(shenshu), len(star_lines)))
