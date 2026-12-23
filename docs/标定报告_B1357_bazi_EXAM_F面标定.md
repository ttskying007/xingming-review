# 标定报告 B1357 — bazi EXAM 判据 FP 面标定（负结果诚实登记，B1333 同构）

- 日期：2026-09-30
- 池数据：TP 锚 = 琼林造 1781（B1355）+ 乙酉戊午造 1781（B1356）辛丑年级真值×2；
  负对照 = 乙酉造 1775-1780「屡困秋闱」年组（B1356）。

## 分层实测（乙酉造 1774-1781 bazi EXAM）

| 年 | tier | 判据 evidence | 语证状态 |
|---|---|---|---|
| 1775 | manifestation（弱） | 文昌/学堂/贵人 + 流日应期窗 | 「屡困秋闱」边缘（未显式否定） |
| 1776 | **study_01 强（无 tier）** | 申临文昌 + 印星透出 + 应期窗 | **FP**（困秋闱） |
| 1777 | manifestation（弱） | 印星透出 | **FP**（困秋闱） |
| 1781 | **manifestation（弱）** | 文昌/学堂/贵人 + 流日应期窗 | **TP**（辛丑入泮） |

## 裁定（B1333/B1243/B1327 同构）

1. **无可分离阈值**：TP 年（1781）走弱通道（study_02 manifestation），FP 年（1776）反走强通道（study_01）——按 tier/判据组合/应期窗任意切割都会先杀 TP 或保留 FP。
2. **弱通道不可移除**：双 TP 年级锚均依赖 study_02 弱通道；「收紧/删除 manifestation 层」会直接丢真值（护栏锁固化）。
3. **口径维持 presence-only**：EXAM_CERTIFICATION 为「学业通道活跃」信号（B193 分级语义），非「登科应期」判别器；域级用途 + tier 辨析年区分信号维持现状。
4. **七政侧**（B1333 已标定）与 bazi 侧（本批）同构：科甲域全线为背景信号面，FP 面按此口径诚实登记。

## 护栏锁

`tests/engine/b1357_bazi_exam_presence_guardrail_lock.test.ts`：
- 锁1 study_01 判据表达式在场（`(wc && yin) || (wc && yong)`）；
- 锁2 study_02 `tier: 'manifestation'` 弱通道在场（TP 依赖）；
- 锁3 行为：乙酉造 1781 TP + 1776 FP 同帧在场（presence-only 语义未被过度收紧的证据）。
