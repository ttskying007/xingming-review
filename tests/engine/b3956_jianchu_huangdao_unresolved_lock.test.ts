/**
 * B3956 — 建除 / 黄道：月建查不到就落「寅」，越界月被当成"正月建寅"
 *
 * 旧写法三处：
 *  · `jianchu.getJianChuGod`：`MONTH_JIAN[month] ?? '寅'` ⇒ 越界月 = 正月建寅 ⇒ 直接判「建」日（黄道吉）；
 *  · `huangdao.getHuangDaoByDayBranch`：`MONTH_JIAN[month] ?? '寅'` + `QING_LONG_START[..] ?? '申'`，
 *    且无效时 `return HUANGDAO_12`（默认序列首神青龙=**黄道吉**）；
 *  · `huangdao.getHourHuangDao`：`QING_LONG_START[dayBranch] ?? '申'` ⇒ 十二时辰全判黄道；
 *  · `donggong`：`MONTH_JIAN_DG[month] ?? '寅'` ⇒ 按"正月"查董公表并加减分。
 *
 * 处置：一律空串；**查不到 ⇒ 未判定**（`name:'未判定'`、`isYellow:false`、grade '平'、note 说明），
 * 而不是退回默认序列（默认序列的首神恰好是吉神）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getJianChuGod } from '../../src/engine/date_selection/jianchu.ts';
import { getHuangDaoByDayBranch, getHourHuangDao } from '../../src/engine/date_selection/huangdao.ts';

const JC = fs.readFileSync('src/engine/date_selection/jianchu.ts', 'utf8');
const HD = fs.readFileSync('src/engine/date_selection/huangdao.ts', 'utf8');
const DG = fs.readFileSync('src/engine/date_selection/donggong.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3956 建除/黄道未判定', () => {
  it('锁1：越界月 ⇒ 建除未判定（不是「建」日）', () => {
    const r = getJianChuGod(13, '子');
    expect(r.name).toBe('未判定');
    expect(r.grade).toBe('平');
    expect(r.note).toContain('月建未解析');
    // 合法月份仍是真正神（功能没被关掉）
    expect(getJianChuGod(2, '寅').name).not.toBe('未判定');
  });

  it('锁2：月建缺失时黄道十二神全为未判定且 isYellow=false（不再退回青龙序列）', () => {
    const list = getHuangDaoByDayBranch(13, '子');
    expect(list.length).toBe(12);
    expect(list.every((x) => x.name === '未判定' && x.isYellow === false)).toBe(true);
  });

  it('锁3：日支不在表内 ⇒ 十二时辰黄道未判定', () => {
    const list = getHourHuangDao('不存在');
    expect(list.length).toBe(12);
    expect(list.every((x) => x.isYellow === false)).toBe(true);
  });

  it('锁4：三份源码代码里不再有 `?? \'寅\'` / `?? \'申\'`', () => {
    for (const [name, src] of [['jianchu', JC], ['huangdao', HD], ['donggong', DG]] as const) {
      const c = code(src);
      expect(c.includes("?? '寅'"), name).toBe(false);
      expect(c.includes("?? '申'"), name).toBe(false);
    }
  });

  it('锁5：donggong 月建越界 ⇒ 不参与评分的说明在案（monthJian 空串）', () => {
    expect(DG).toContain("const monthJian = MONTH_JIAN_DG[month] ?? '';");
    expect(DG).toContain('月建越界');
  });
});
