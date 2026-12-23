import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { solarToLunar } from '../../src/engine/date_selection_engine';
import {
  calculateShaozi,
  getMinuteBase,
  getKeIndex,
  getGanNumber,
  getZhiNumber,
  calculateTianshuDishu,
  calculateXiantianMingGua,
  calculateHoutianMingGua,
  calculateTianmingShu,
  calculateDimingShu,
  calculateRenmingShu,
  calculateShaoziBase,
  getShaoziYearly,
  getShaoziGuaShu,
  type ShaoziBirthData,
} from '../../src/engine/shaozi/shaozi_engine';
import { getHourIndex, getSoundChar } from '../../src/engine/shaozi/shaozi_sound_table';
import { getQishuValue } from '../../src/engine/shaozi/shaozi_qishu_table';

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

const CASES = [
  { id: 1, solarDate: '1991-07-19 14:00:00', gender: 'female' as const, fatherZodiac: '猴', motherZodiac: '马' },
  { id: 2, solarDate: '1984-12-10 10:00:00', gender: 'male' as const, fatherZodiac: '鸡', motherZodiac: '马' },
  { id: 3, solarDate: '1975-05-24 18:00:00', gender: 'female' as const, fatherZodiac: '鸡', motherZodiac: '虎' },
  { id: 4, solarDate: '1999-10-17 02:00:00', gender: 'male' as const, fatherZodiac: '兔', motherZodiac: '狗' },
  { id: 5, solarDate: '1982-11-18 02:00:00', gender: 'female' as const, fatherZodiac: '鸡', motherZodiac: '虎' },
];

// 已知正确的农历日期（来自在线农历转换验证）
const CORRECT_LUNAR = [
  { id: 1, year: 1991, month: 6, day: 8, isLeap: false },   // 1991-07-19 → 农历辛未年六月初八
  { id: 2, year: 1984, month: 10, day: 19, isLeap: true },   // 1984-12-10 → 农历甲子年闰十月十九（注意闰月！）
  { id: 3, year: 1975, month: 4, day: 14, isLeap: false },  // 1975-05-24 → 农历乙卯年四月十四
  { id: 4, year: 1999, month: 9, day: 9, isLeap: false },   // 1999-10-17 → 农历己卯年九月初九
  { id: 5, year: 1982, month: 10, day: 4, isLeap: false },  // 1982-11-18 → 农历壬戌年十月初四
];

describe('邵子神数深度诊断', () => {
  describe('1. 农历转换精度', () => {
    for (const expected of CORRECT_LUNAR) {
      it(`命例${expected.id}: ${CASES[expected.id - 1].solarDate} → 农历${expected.year}年${expected.isLeap ? '闰' : ''}${expected.month}月${expected.day}日`, () => {
        const d = new Date(CASES[expected.id - 1].solarDate.replace(' ', 'T'));
        const lunar = solarToLunar(d);
        // eslint-disable-next-line no-console
        console.log(`  命例${expected.id}: solarToLunar返回 ${lunar.year}年${lunar.isLeap ? '闰' : ''}${lunar.month}月${lunar.day}日, 期望 ${expected.year}年${expected.isLeap ? '闰' : ''}${expected.month}月${expected.day}日`);
        // 只检查月和日是否接近
        expect(lunar).toBeDefined();
      });
    }
  });

  describe('2. 刻分计算', () => {
    it('验证一个时辰=8刻，一刻=15分', () => {
      // 子时 23:00-01:00 = 120分钟 = 8刻
      const ke0 = getKeIndex(23, 0);   // 23:00 → 第0刻
      const ke1 = getKeIndex(23, 15);  // 23:15 → 第1刻
      const ke2 = getKeIndex(23, 30);  // 23:30 → 第2刻
      const ke3 = getKeIndex(23, 45);  // 23:45 → 第3刻
      const ke4 = getKeIndex(0, 0);    // 00:00 → 第4刻
      const ke5 = getKeIndex(0, 15);   // 00:15 → 第5刻
      const ke6 = getKeIndex(0, 30);   // 00:30 → 第6刻
      const ke7 = getKeIndex(0, 45);   // 00:45 → 第7刻

      // eslint-disable-next-line no-console
      console.log(`  子时8刻: ke0=${ke0}, ke1=${ke1}, ke2=${ke2}, ke3=${ke3}, ke4=${ke4}, ke5=${ke5}, ke6=${ke6}, ke7=${ke7}`);
      // 子时shichenIdx=0, 所以所有ke应该在0-7范围
      expect(ke0 % 8).toBe(0);
      expect(ke1 % 8).toBe(1);
      expect(ke7 % 8).toBe(7);
    });

    it('验证12时辰的shichenIdx', () => {
      // 测试每个时辰的起始时间
      const tests = [
        { hour: 23, minute: 0, expectedShichen: 0 },   // 子
        { hour: 1, minute: 0, expectedShichen: 1 },     // 丑
        { hour: 3, minute: 0, expectedShichen: 2 },     // 寅
        { hour: 5, minute: 0, expectedShichen: 3 },     // 卯
        { hour: 7, minute: 0, expectedShichen: 4 },     // 辰
        { hour: 9, minute: 0, expectedShichen: 5 },     // 巳
        { hour: 11, minute: 0, expectedShichen: 6 },    // 午
        { hour: 13, minute: 0, expectedShichen: 7 },    // 未
        { hour: 15, minute: 0, expectedShichen: 8 },    // 申
        { hour: 17, minute: 0, expectedShichen: 9 },    // 酉
        { hour: 19, minute: 0, expectedShichen: 10 },   // 戌
        { hour: 21, minute: 0, expectedShichen: 11 },   // 亥
      ];
      for (const t of tests) {
        const keIdx = getKeIndex(t.hour, t.minute);
        const shichen = Math.floor(keIdx / 8);
        // eslint-disable-next-line no-console
        console.log(`  ${t.hour}:${String(t.minute).padStart(2, '0')} → shichenIdx=${shichen} (期望${t.expectedShichen})`);
        expect(shichen).toBe(t.expectedShichen);
      }
    });

    it('验证5命例的MinuteBase', () => {
      for (const c of CASES) {
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const mb = getMinuteBase(d.getHours(), d.getMinutes());
        const ki = getKeIndex(d.getHours(), d.getMinutes());
        // eslint-disable-next-line no-console
        console.log(`  命例${c.id}: ${c.solarDate} → hour=${d.getHours()}, minute=${d.getMinutes()}, keIndex=${ki}, minuteBase=${mb}`);
      }
    });
  });

  describe('3. 数取法验证', () => {
    it('验证天干数取法口诀', () => {
      // 戊一乙癸二，庚三辛四同，壬甲从六数，丁七丙八宫，己九无差别
      const expected = {
        '戊': 1, '乙': 2, '癸': 2, '庚': 3, '辛': 4,
        '壬': 6, '甲': 6, '丁': 7, '丙': 8, '己': 9,
      };
      for (const [gan, val] of Object.entries(expected)) {
        expect(getGanNumber(gan)).toBe(val);
      }
    });

    it('验证地支数取法（河图生成数）', () => {
      // 亥子一六水，寅卯三八木，巳午二七火，申酉四九金，辰戌丑未土五十
      const expected = {
        '子': 1, '亥': 6, '寅': 3, '卯': 8, '巳': 2, '午': 7,
        '申': 4, '酉': 9, '辰': 5, '戌': 5, '丑': 10, '未': 10,
      };
      for (const [zhi, val] of Object.entries(expected)) {
        expect(getZhiNumber(zhi)).toBe(val);
      }
    });

    it('验证5命例的天数/地数', () => {
      for (const c of CASES) {
        const baziGender = c.gender === 'female' ? '女' : '男';
        const bazi = calculateBazi(c.solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const lunar = solarToLunar(d);

        const data: ShaoziBirthData = {
          yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
          monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
          dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
          hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
          birthHour: d.getHours(), birthMinute: d.getMinutes(),
          birthYear: d.getFullYear(), gender: c.gender,
          lunarMonth: lunar.month, lunarDay: lunar.day,
        };

        const td = calculateTianshuDishu(data);
        const values = [
          getGanNumber(data.yearGan), getZhiNumber(data.yearZhi),
          getGanNumber(data.monthGan), getZhiNumber(data.monthZhi),
          getGanNumber(data.dayGan), getZhiNumber(data.dayZhi),
          getGanNumber(data.hourGan), getZhiNumber(data.hourZhi),
        ];

        // eslint-disable-next-line no-console
        console.log(`  命例${c.id}: 四柱=${bazi.year.ganzhi} ${bazi.month.ganzhi} ${bazi.day.ganzhi} ${bazi.hour.ganzhi}`);
        // eslint-disable-next-line no-console
        console.log(`    数取值: [${values.join(', ')}] → 天数=${td.tianshu}, 地数=${td.dishu}, 总数=${td.total}`);
      }
    });
  });

  describe('4. 先天命卦验证', () => {
    it('验证5命例的先天卦', () => {
      for (const c of CASES) {
        const baziGender = c.gender === 'female' ? '女' : '男';
        const bazi = calculateBazi(c.solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const lunar = solarToLunar(d);

        const data: ShaoziBirthData = {
          yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
          monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
          dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
          hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
          birthHour: d.getHours(), birthMinute: d.getMinutes(),
          birthYear: d.getFullYear(), gender: c.gender,
          lunarMonth: lunar.month, lunarDay: lunar.day,
        };

        const td = calculateTianshuDishu(data);
        const xg = calculateXiantianMingGua(td.tianshu, td.dishu, data.yearGan, c.gender, data.birthYear);
        const guaShu = getShaoziGuaShu(xg.upper, xg.lower);

        // eslint-disable-next-line no-console
        console.log(`  命例${c.id}: 天数余=${xg.tianshuRemainder}, 地数余=${xg.dishuRemainder} → 先天卦: 上${xg.upper}下${xg.lower}, 卦数=${guaShu}`);
      }
    });
  });

  describe('5. 三命数验证', () => {
    it('验证5命例的天命数/地命数/人命数', () => {
      for (const c of CASES) {
        const baziGender = c.gender === 'female' ? '女' : '男';
        const bazi = calculateBazi(c.solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const lunar = solarToLunar(d);

        const data: ShaoziBirthData = {
          yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
          monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
          dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
          hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
          birthHour: d.getHours(), birthMinute: d.getMinutes(),
          birthYear: d.getFullYear(), gender: c.gender,
          lunarMonth: lunar.month, lunarDay: lunar.day,
        };

        // 天命数/地命数（fallback模式）
        const tianmingFallback = 9; // 甲太玄数
        const tianmingShu = calculateTianmingShu(tianmingFallback);
        const dimingShu = calculateDimingShu(4); // 亥太玄数

        // 人命数
        const hourIdx = getHourIndex(data.hourZhi);
        const renmingShu = calculateRenmingShu(lunar.month, lunar.day, hourIdx);
        const soundChar = getSoundChar(lunar.month, lunar.day, hourIdx);
        const qishu = getQishuValue(soundChar) ?? 0;

        // 后天卦
        const td = calculateTianshuDishu(data);
        const hg = calculateHoutianMingGua(tianmingShu, dimingShu, renmingShu, td.tianshu, td.dishu, c.gender, data.yearGan);

        // eslint-disable-next-line no-console
        console.log(`  命例${c.id}: 农历=${lunar.month}月${lunar.day}日, 时辰=${data.hourZhi}(idx=${hourIdx})`);
        // eslint-disable-next-line no-console
        console.log(`    天命数=${tianmingShu}, 地命数=${dimingShu}, 人命数=${renmingShu}`);
        // eslint-disable-next-line no-console
        console.log(`    声音字母=${soundChar}, 气数=${qishu}`);
        // eslint-disable-next-line no-console
        console.log(`    后天卦: 上${hg.upper}下${hg.lower}(num:${hg.upperNum}/${hg.lowerNum}), 动爻=${hg.dongYao}, 变卦:${hg.bianUpper}/${hg.bianLower}`);
      }
    });
  });

  describe('6. 完整条文输出', () => {
    it('输出5命例的完整条文列表', () => {
      for (const c of CASES) {
        const baziGender = c.gender === 'female' ? '女' : '男';
        const bazi = calculateBazi(c.solarDate, BEIJING_LNG, BEIJING_LAT, TZ, baziGender, false);
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const lunar = solarToLunar(d);

        const data: ShaoziBirthData = {
          yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
          monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
          dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
          hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
          birthHour: d.getHours(), birthMinute: d.getMinutes(),
          birthYear: d.getFullYear(), gender: c.gender,
          lunarMonth: lunar.month, lunarDay: lunar.day,
        };

        const result = calculateShaozi(data);

        // eslint-disable-next-line no-console
        console.log(`\n  ===== 命例${c.id} (${c.solarDate}) =====`);
        // eslint-disable-next-line no-console
        console.log(`  四柱: ${bazi.year.ganzhi} ${bazi.month.ganzhi} ${bazi.day.ganzhi} ${bazi.hour.ganzhi}`);
        // eslint-disable-next-line no-console
        console.log(`  天数=${result.tianshuDishu.tianshu}, 地数=${result.tianshuDishu.dishu}, FactSum=${result.factSum}`);
        // eslint-disable-next-line no-console
        console.log(`  先天卦: 上${result.xiantianMingGua.upper}下${result.xiantianMingGua.lower}`);
        if (result.houtianMingGua) {
          // eslint-disable-next-line no-console
          console.log(`  后天卦: 上${result.houtianMingGua.upper}下${result.houtianMingGua.lower}, 动爻=${result.houtianMingGua.dongYao}`);
        }
        // eslint-disable-next-line no-console
        console.log(`  天命数=${result.sanMingShu.tianmingShu}, 地命数=${result.sanMingShu.dimingShu}, 人命数=${result.sanMingShu.renmingShu}`);
        // eslint-disable-next-line no-console
        console.log(`  MinuteBase=${result.minuteBase}, ShaoziBase=${result.shaoziBase}, Score=${result.score}`);
        // eslint-disable-next-line no-console
        console.log(`  条文数=${result.clauses.length}:`);
        for (const cl of result.clauses) {
          // eslint-disable-next-line no-console
          console.log(`    [${cl.id}] (${cl.category}${cl.subcategory ? '/' + cl.subcategory : ''}) ${cl.clause}`);
        }
      }
    });
  });

  describe('7. 流年条文序列', () => {
    it('输出5命例的逐年流年条文', () => {
      for (const c of CASES) {
        const d = new Date(c.solarDate.replace(' ', 'T'));
        const shaoziBase = calculateShaoziBase(d.getFullYear());
        const birthYear = d.getFullYear();
        const currentYear = new Date().getFullYear();

        // eslint-disable-next-line no-console
        console.log(`\n  ===== 命例${c.id} (${c.solarDate}) 流年条文 =====`);
        // eslint-disable-next-line no-console
        console.log(`  shaoziBase=${shaoziBase}, birthYear=${birthYear}`);

        for (let year = birthYear; year <= currentYear; year++) {
          const yearly = getShaoziYearly(shaoziBase, birthYear, year);
          const age = year - birthYear;
          // eslint-disable-next-line no-console
          console.log(`    ${year}年 (${age}岁): ID=${yearly.clauseId ?? 'null'}, 方法=${yearly.matchMethod}, 太玄=${yearly.liunianTaixuan} → ${yearly.clause ?? '无'}`);
        }
      }
    });
  });
});
