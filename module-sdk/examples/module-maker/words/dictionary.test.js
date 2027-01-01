import { describe, expect, it } from 'vitest';
import { holes } from '../made/expr.js';
import { COMMON } from './common.js';
import { lookUp } from './dictionary.js';

// Characters that are written in one of the two only: a word that has them slipped into the wrong column.
const SIMPLIFIED = /[门开关见视觉们个为这来时间后说请设数进还经发业务东车马书图长风飞鱼鸟龙汉语词话谢谁课计划训议记讲许论评证识诉试详调谈贝负财贡员责败货质购贵费资赏赛赞赢边达迁过运连选递远适择担拟挤挥损换据护报标样树桥检楼横欢气汤沟浅测济湿满灭灯点热爱状独猎现环电画疗监盖盘确码硕礼离种积称稳竞笔简签类粮级纪纳纸线组细终结给络统继续维绿编缩网罗罚职联胜脑脱脸节药营虚虽蚁补装观规览触誉讯该误读谱谋账贴贸转轮软轻载较辅输辞辩迹迟释钟钢钥钱铁铃银销锁错键镜闪闭问闲闹闻阅阳阴阵阶际陆陈险随隐难霸静韩顶项顺须顾顿预领频题颜额饭饮饰馆骑验鸡麦齐龄]/;
const TRADITIONAL = /[門開關見視覺們個為這來時間後說請設數進還經發業務東車馬書圖長風飛魚鳥詞話謝誰課計劃訓議記講許論評證識試詳調談負財員責敗貨質購貴費資賽贏邊達過運連選遞遠適擇擔換據護報標樣樹檢歡氣測濕滿滅燈點熱愛狀獨現環電畫監蓋盤確碼禮離種積稱穩筆簡簽類級紀納紙線組細終結給統繼續維綠編縮網職聯勝腦臉節藥營雖補裝觀規覽觸該誤讀譜帳貼轉輪輕載較輸釋鐘錢鐵銀銷鎖錯鍵鏡閉問閱陽陰階際險隨隱難靜頂項順須預領頻題顏額飯飲飾館騎驗雞麥齊齡]/;

describe('the dictionary', () => {
  it('has every word in every language, with the same in {…}', () => {
    expect(Object.keys(COMMON).length).toBeGreaterThan(400);
    for (const [word, words] of Object.entries(COMMON)) {
      expect(words, word).toHaveLength(3);
      for (const w of words) {
        expect(w.trim(), word).toBeTruthy();
        expect(holes(w).toSorted(), word).toEqual(holes(word).toSorted());
      }
      expect(words[1], word).not.toMatch(TRADITIONAL);
      expect(words[2], word).not.toMatch(SIMPLIFIED);
    }
  });
  it('finds a word however it is written', () => {
    expect(['Save', 'save', ' SAVE ', 'Save…', 'Save...'].map((text) => lookUp(text, 'zh-Hant'))).toEqual(['儲存', '儲存', '儲存', '儲存…', '儲存...']);
    expect([lookUp('Saved.', 'ja'), lookUp('Are you sure', 'ja'), lookUp('Are you sure?', 'zh-Hans'), lookUp('Goal reached!', 'zh-Hans'), lookUp('Notes:', 'zh-Hans')]).toEqual(['保存しました。', 'よろしいですか', '确定吗？', '目标达成！', '笔记：']);
    expect([lookUp('Glockenspiel', 'ja'), lookUp('Save', 'en'), lookUp('Save', 'fr'), lookUp('', 'ja')]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it('keeps what stands in {…}', () => {
    expect(lookUp('{goal - glasses} days left', 'ja')).toBe('残り{goal - glasses}日');
    expect(lookUp('{done} of {all} done', 'ja')).toBe('{all}件中{done}件完了');
    expect(lookUp('{goal - n} {plural(goal - n, "glass", "glasses")} to go', 'zh-Hant')).toBe('還差 {goal - n} 杯');
    expect(lookUp('{done ? "Yes" : "No"}', 'ja')).toBe(undefined);
  });
  it('works from the other languages', () => {
    expect([lookUp('保存', 'en'), lookUp('設定', 'zh-Hans'), lookUp('保存しました。', 'en'), lookUp('残り{日数}日', 'en')]).toEqual(['Save', '设置', 'Saved.', '{日数} days left']);
  });
});
