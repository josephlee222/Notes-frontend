// What people type in Traditional Chinese (Taiwan) to find something in the guide. The search (find.js) looks through the translated texts anyway; here are the words that don't stand there.
// A question in Chinese has nothing between its words: these are also what it is cut by.

/** The words in `find` of the entries: what one would say for them, the best first. */
export const FIND = {
  // What one wants to do
  action: '動作 操作', actions: '動作 操作', add: '加入 新增 加上 添加', append: '附加 加在後面 加到最後 接在後面', arrange: '排列', ask: '詢問 提問 請問使用者', begin: '開始 入門', cancel: '取消', catch: '攔截 捕捉', change: '變更 修改 更改 改變 編輯 改',
  changed: '變更 有變更 改變', changes: '變更 改變', check: '檢查 驗證', choose: '選擇 挑選 選', clear: '清除 清空', click: '點擊 點按 點一下 按下 點選', close: '關閉 關掉', combine: '合併 結合', compare: '比較', convert: '轉換 轉成', copy: '複製 拷貝',
  count: '計數 計算數量 幾個 數量 個數', create: '建立 新增 新建 製作', created: '建立 新增', cut: '分割 切開', debug: '除錯 偵錯', debugger: '偵錯工具 排查', trace: '追蹤', inspect: '檢查 查看', highlight: '亮起 醒目提示', delete: '刪除 刪掉', deleted: '刪除 已刪除', dismiss: '關閉 關掉', display: '顯示', download: '下載', drag: '拖曳 拖拉 拖放', draw: '繪製 畫圖 繪圖 畫',
  drawing: '繪圖 畫圖', drop: '放下 拖放', edit: '編輯 修改 變更', edited: '編輯 修改', embed: '嵌入 內嵌', erase: '清除 刪除', explain: '說明 解釋', export: '匯出 輸出', fetch: '抓取 取得資料 擷取 抓 連接', fill: '填入 填寫', filter: '篩選 過濾', find: '尋找 找到 找 查詢', follow: '跟著更新', format: '格式 格式化',
  get: '取得 獲取', go: '前往 跳到 切換到', happen: '發生', hide: '隱藏 藏起來', ignore: '忽略 略過', import: '匯入 引入', includes: '包含 含有', install: '安裝', invisible: '隱藏 看不見', join: '合併 連接 串接', jump: '跳到 捲動到', keep: '保存 保留 留住', learn: '學習 教學', leave: '離開', listen: '監聽 偵測', load: '載入 讀取', loading: '載入中',
  look: '查看 外觀', make: '製作 建立 做出', merge: '合併', move: '移動', navigate: '前往 切換頁面 導覽 另一個畫面', notify: '通知 告知', notification: '通知 提示', observe: '監看 監聽', open: '開啟 打開', opened: '開啟 打開', pack: '打包', paste: '貼上', persist: '保存 永久保存', pick: '選擇 挑選', play: '播放', press: '按下 按', preview: '預覽 試用',
  print: '列印', publish: '發布 上架', queue: '排隊 佇列', quit: '離開 結束', read: '讀取 閱讀', redo: '重做', remember: '記住 記得', remove: '移除 拿掉 刪除', rename: '重新命名 改名', render: '顯示 繪製', repeat: '重複 反覆', reset: '重設 重置 歸零 恢復', resize: '調整大小', restore: '還原 恢復', resume: '繼續 續傳', retry: '重試 再試一次',
  return: '返回 傳回', run: '執行', save: '儲存 保存 存檔 存起來 存', say: '告訴 說出', scroll: '捲動 滾動', search: '搜尋 搜索 查詢', select: '選擇 選取', send: '傳送 送出 發送', share: '分享 共用', show: '顯示', sort: '排序', start: '開始 啟動', submit: '送出 提交', switch: '切換 開關', sync: '同步', tap: '輕觸 點按 點一下', tell: '告訴 告知',
  test: '測試 試用', translate: '翻譯', type: '類型 輸入 打字', typed: '輸入', typing: '輸入中 正在輸入', undo: '復原 撤銷 還原 上一步', unpack: '解壓縮', update: '更新', upload: '上傳', validate: '驗證 檢查', watch: '監看 監聽', write: '寫入 寫',

  animate: '動畫 動態', apply: '套用', between: '之間', confirm: '確認 詢問確認', cover: '遮住', disable: '停用 變灰色', disabled: '停用', disappear: '消失', appear: '出現', enable: '啟用', enter: '進場 Enter', exit: '離開', finish: '結束 完成', fit: '符合高度', give: '傳回', grow: '自動長高',
  kept: '保存 自動儲存', lock: '鎖定', new: '新增 建立 新的', offer: '提供', out: '離場', pass: '帶上 傳入 傳遞', passed: '帶來 傳入', previous: '上一個 上一頁', pressed: '按下 點擊', replace: '取代 替換', substitute: '取代 替換', reveal: '捲動 顯示出來', saved: '已儲存', set: '設定 變更', shuffle: '打亂 洗牌 隨機排序', sorted: '排序', swap: '交換 對調', toggle: '切換', try: '嘗試',
  clean: '清理', trim: '去掉空格 去除空白', strip: '去除', separate: '分開', concat: '串接 相加',

  // Parts and what is on a screen
  appointments: '行程 預約', plan: '計畫 安排', alarm: '鬧鐘', pomodoro: '番茄鐘', dates: '日期',
  trend: '趨勢 走勢', donut: '環圈圖 圓環圖', pull: '拖曳 滑動', volume: '音量', rating: '評分', score: '分數 評分 得分', review: '評價 評論', favourite: '最愛 收藏 喜歡',
  area: '區域', backdrop: '背景遮罩', bars: '長條', box: '方塊', choice: '選擇 選項', choices: '選項 選擇', codeblock: '程式碼區塊 區塊', columns: '欄', custom: '自訂 自己做', description: '說明 描述', diagram: '圖表', div: '容器', form: '表單', free: '自由', gallery: '圖庫 相簿', graph: '圖表 統計圖', grey: '灰色', group: '群組 分組', hr: '分隔線', img: '圖片', inline: '行內',
  horizontal: '水平 左右', vertical: '垂直 上下', label: '標籤 顯示文字', navigation: '導覽 切換畫面', node: '元素', paragraph: '段落', picker: '選擇器', places: '顯示位置 位置', place: '位置', popover: '彈出卡片', ring: '圓環', rows: '列', separator: '分隔線 分隔符號', setting: '設定', snack: '提示訊息', stack: '堆疊', statistics: '統計', stepper: '加減按鈕', template: '範本 樣板', tiles: '磚', ui: '介面',
  background: '背景', badge: '徽章 角標', banner: '橫幅', bar: '應用程式列 工具列 標題列', beside: '旁邊', bubble: '泡泡', button: '按鈕', buttons: '按鈕', calendar: '日曆 行事曆', canvas: '畫布', card: '卡片', chart: '圖表', checkbox: '核取方塊 勾選 打勾', checklist: '待辦清單 檢查清單', children: '子元素', circle: '圓形',
  color: '顏色', colors: '顏色 色彩', colours: '顏色 色彩', combo: '下拉選單', component: '元件 組件', contrast: '對比', cursor: '游標', dark: '深色 深色模式 暗色 暗黑模式 夜間模式', design: '設計', dialog: '對話框 視窗 彈出視窗', drawer: '抽屜', dropdown: '下拉選單', element: '元素 元件', field: '欄位 輸入欄位', fields: '欄位', floating: '浮動',
  focus: '焦點 聚焦', font: '字型 字體', frame: '框架', header: '標題列 頁首', height: '高度', icon: '圖示 圖標', image: '圖片 影像 圖像', input: '輸入 填寫', keyboard: '鍵盤', labels: '標籤', layout: '版面 排版', light: '淺色 淺色模式', line: '行', lines: '行', list: '清單 列表', menu: '選單', message: '訊息 提示', modal: '對話框 彈出視窗', mode: '模式',
  more: '更多', night: '夜間', option: '選項', overlay: '遮罩', panel: '面板 側邊面板', part: '元件', photo: '照片 相片', picture: '圖片 圖', popup: '彈出視窗 跳出視窗', progress: '進度', property: '屬性', radio: '單選 單選按鈕', room: '空間', row: '列', screen: '畫面', shape: '形狀', side: '側邊', sidebar: '側邊欄 側欄', size: '大小 尺寸',
  slide: '滑入', slot: '顯示位置', snackbar: '訊息 提示訊息', style: '樣式 外觀', subtitle: '副標題', symbol: '符號', table: '表格', text: '文字 文本', textarea: '多行文字', theme: '佈景主題 主題', title: '標題', toast: '提示訊息 訊息', toolbar: '工具列', top: '頂端 上方', view: '檢視', visible: '顯示 看得到', widget: '小工具 元件', window: '視窗', words: '文案 字詞 字數', wordcount: '字數',

  // When, and how often
  ago: '多久以前 以前', every: '每隔 每', days: '天 日期', history: '歷史 歷史記錄', hours: '小時', minutes: '分鐘', opens: '開啟時 開啟', relative: '相對時間', weekday: '星期幾 星期', when: '事件 什麼時候',
  again: '再次 重新', before: '之前', after: '之後', clock: '時鐘 時間', countdown: '倒數 倒數計時', current: '目前', daily: '每天 每日 天天', date: '日期', day: '日期 天', difference: '相差 差幾天', duration: '持續時間', evening: '晚上', event: '事件', events: '事件', hour: '小時', interval: '間隔 定時 定期 每隔', later: '之後', latest: '最新', midnight: '午夜 換日 跨日 半夜',
  milliseconds: '毫秒', minute: '分鐘 每分鐘', moment: '時間點', monday: '星期一 週一', month: '月份', morning: '早上', now: '現在', often: '多常 頻率 頻繁', once: '一次', recent: '最近', seconds: '秒 每秒', since: '距今', stopwatch: '碼表 計時', streak: '連續天數', sunday: '星期日 週日', tick: '打勾', time: '時間 時刻', timer: '計時器 定時器 計時 定時', timestamp: '時間戳記', today: '今天 今日',
  tomorrow: '明天 隔天', until: '直到', week: '一週 星期 每週', weekend: '週末', year: '年份', yesterday: '昨天',

  // Data, numbers and lists
  abs: '絕對值', amount: '單位', any: '任意', clamp: '限制範圍', ceil: '無條件進位', commas: '逗號 分隔', data: '資料 數據', decimals: '小數', dollar: '美元', each: '每個 逐一', end: '最後 結尾', entry: '進入點', euro: '歐元', floor: '無條件捨去', float: '小數', given: '帶來 帶過來', if: '如果 條件', least: '最少 最小', letter: '字母', localstorage: '瀏覽器儲存', lower: '小寫', max: '最大 最大值', mean: '平均', middle: '中間', min: '最小 最小值',
  most: '最多', names: '名稱', nothing: '沒有內容', null: '空值', num: '數字格式 千分位', objects: '物件', percent: '百分比 百分之', positive: '正數', price: '價格 價錢', ratio: '比例', small: '小寫', spaces: '空格', sum: '總和 加總', thousands: '千分位', two: '兩個', types: '類型', upper: '大寫', uuid: '識別碼', where: '篩選 條件', word: '字詞 字', yes: '是', no: '否',
  absolute: '絕對值', all: '全部 所有', alphabet: '字母順序', array: '陣列', average: '平均', biggest: '最大', blank: '空白', boolean: '是否 布林值', bulk: '批次 大量', calculate: '計算', capital: '大寫', chance: '機率', characters: '字元 字數', clone: '副本', comma: '逗號', condition: '條件 判斷', contains: '包含', currency: '貨幣 金額', database: '資料庫', decimal: '小數 小數點',
  default: '預設 預設值', device: '裝置', devices: '裝置', dice: '骰子 擲骰子', digits: '位數', distance: '距離', down: '捨去', duplicate: '副本 複製', empty: '空白 空的 沒有內容', expression: '運算式 算式', first: '第一個', formula: '公式 算式', function: '函式 函數', functions: '函式 函數', highest: '最高 最大', identifier: '識別碼', initial: '初始 初始值', integer: '整數', item: '項目', items: '項目',
  last: '最後 最後一個', length: '長度', letters: '字母', limit: '限制 上限', loop: '迴圈 循環', lottery: '抽籤 抽獎', lowercase: '小寫', lowest: '最低 最小', many: '多個 很多', maximum: '上限 最大 最多', mix: '打亂 洗牌', money: '金額 錢', next: '下一個', number: '數字 數值', numbers: '數字', object: '物件', order: '順序 排序', percentage: '百分比 比例', plural: '複數 單複數',
  plus: '加上', random: '隨機 亂數', range: '範圍', records: '資料列 記錄', round: '四捨五入 取整數', several: '多個 好幾個', singular: '單數', smallest: '最小', space: '空格 空間', split: '分割 拆開', state: '狀態', storage: '儲存空間 儲存', store: '儲存 存放', string: '字串', substring: '部分文字 擷取文字', temporary: '暫時 暫存', total: '總和 總計 加總 合計', translation: '翻譯 譯文',
  unique: '唯一 不重複', unit: '單位', up: '進位', uppercase: '大寫', value: '值', variable: '變數', variables: '變數',

  // Notes, files and the app
  about: '關於 說明', account: '帳號', author: '作者 製作者', counter: '計數器', creator: '作者 製作者', disk: '磁碟', email: '電子郵件', editable: '可以編輯', login: '登入', megabyte: '容量', module: '模組', network: '網路 連線', password: '密碼', png: '圖片檔', query: '查詢', secret: '密鑰', see: '查看', summary: '摘要 簡介', todo: '待辦清單 待辦事項 待辦', uploads: '上傳', webhook: 'Webhook', who: '誰 是誰',
  app: '應用程式', archive: '封存', audio: '音效 聲音', backup: '備份', camera: '相機 拍照', categories: '分類', clipboard: '剪貼簿', content: '內容', due: '截止日期 期限', excerpt: '摘要 開頭', file: '檔案 文件', files: '檔案 文件', folders: '資料夾', full: '已滿 滿了 空間不足', hidden: '隱藏', link: '連結 超連結', locked: '鎖定 上鎖', logo: '標誌', markdown: 'Markdown', music: '音樂',
  note: '筆記', notes: '筆記', package: '套件', page: '頁面 分頁', person: '每個人', pin: '置頂 釘選', reminder: '提醒', reminders: '提醒', route: '路徑', settings: '設定', shared: '共用', sound: '聲音 音效', tag: '標籤', tags: '標籤', tasks: '待辦事項 待辦 工作', video: '影片', zip: '壓縮檔',

  // Words of those who write code
  auto: '自動', batch: '批次', blockly: '積木', call: '呼叫', callback: '回呼', cli: '命令列', connect: '連線 連接', debounce: '防抖', dom: '元素', escape: '取消鍵', geolocation: '定位 所在位置', hand: '手寫 自己寫', http: 'HTTP', i18n: '多語言 多國語言', info: '資訊', init: '初始化', intl: '國際化', jsx: 'JSX', lifecycle: '生命週期', listener: '監聽器', log: '記錄 紀錄', microphone: '麥克風 錄音', kit: '工具組', logic: '邏輯', plain: '純 JavaScript',
  pointer: '指標', promise: '非同步', requestanimationframe: '影格', right: '右鍵', span: '標籤', svg: '向量圖 向量', trigger: '觸發', vector: '向量圖', visual: '視覺化', visibility: '看得見', vscode: '編輯器',
  animation: '動畫 動態效果', api: 'API', argument: '引數 參數', async: '非同步', await: '等待', block: '區塊', brackets: '括號', cache: '快取', code: '程式碼', command: '指令', connection: '連線', console: '主控台', cookie: 'Cookie', css: '樣式表', curve: '曲線', easing: '緩動', editor: '編輯器', exception: '例外', fade: '淡入 淡出', fast: '快速 加快 變快', gesture: '手勢',
  gps: '定位 位置', handler: '處理函式', hook: 'Hook', host: '主機', hotkey: '快速鍵 快捷鍵', html: 'HTML', ime: '輸入法 注音', internet: '網路 上網', javascript: 'JavaScript 程式', key: '按鍵', keys: '按鍵', library: '函式庫', locale: '地區', localization: '在地化 多語言 多國語言', manifest: '資訊清單', metadata: '中繼資料', method: '方法', motion: '動態效果 動畫', mouse: '滑鼠', name: '名稱 取名',
  offline: '離線 斷線 沒有網路', parallel: '同時執行 平行', parameter: '參數', parse: '解析', performance: '效能', placeholder: '預留位置 提示文字', programming: '程式設計 寫程式', prompt: '輸入視窗', react: 'React', request: '要求 請求', requests: '要求 請求', server: '伺服器', shortcut: '快速鍵 快捷鍵', shortcuts: '快速鍵 快捷鍵', source: '原始碼', speed: '速度', swipe: '滑動',
  terminal: '終端機', throttle: '節流 限制頻率', touch: '觸控', transition: '轉場', version: '版本', webhooks: 'Webhook', website: '網站 網址', url: '網址 連結',

  // What goes wrong, and what one wonders about
  '429': '太頻繁', already: '已經', bad: '不正確', beep: '嗶聲 音效', busy: '忙碌', fullscreen: '全螢幕', large: '太大', limited: '太頻繁 限制', lost: '遺失 不見', meanwhile: '同時', missing: '缺少 不存在', protection: '保護', reduced: '減少動態效果', removed: '已移除', too: '太多 過多 太大', timeout: '逾時 沒有回應', trouble: '錯誤訊息 出問題', turned: '關閉', unknown: '未知 不支援', unsaved: '未儲存 尚未儲存', xss: '注入攻擊',
  accessibility: '無障礙', activation: '按下動作', alert: '警示 提醒視窗', allow: '允許 同意', announce: '讀出 朗讀', automatically: '自動', back: '返回 上一頁 回到', basics: '基礎 基本', blind: '視障 看不見', blocked: '被封鎖 不能用', bug: '錯誤 臭蟲 沒有反應 沒反應', compatibility: '相容', conflict: '衝突', consent: '同意 授權', continue: '繼續', denied: '拒絕', encrypted: '加密',
  english: '英文', error: '錯誤 出錯', example: '範例', failed: '失敗 出錯 無法', forbidden: '禁止 不能用', friendly: '友善', gone: '消失 不見', help: '說明', introduction: '簡介 介紹 入門', invalid: '無效', japanese: '日文', chinese: '中文', lag: '卡頓 延遲', language: '語言 語系', mistake: '錯誤', overview: '總覽 概覽', permission: '權限 授權',
  polite: '禮貌', privacy: '隱私', private: '私人', problem: '問題 無法', question: '問題 詢問', quota: '配額', rate: '頻率', reader: '螢幕閱讀器', reasons: '原因', security: '安全 安全性', slow: '很慢 太慢 變慢', step: '步驟', supported: '支援', sure: '確定 確認', trust: '信任', tutorial: '教學 教程 新手', untitled: '無標題', user: '使用者', warning: '警告', working: '無法使用 不能用', wrong: '錯誤 不正確',
};

/** What says nothing in a question, such as "how do I". */
export const SMALL = [
  '怎麼辦', '怎麼做', '怎麼樣', '怎麼', '怎樣', '如何', '該怎麼', '為什麼', '為何', '什麼是', '是什麼', '什麼', '哪裡', '哪個', '哪些', '何時', '請問', '可不可以', '能不能', '可以', '無法', '不能', '不要', '不會', '想要', '我想', '我要', '我的', '自己的', '自己',
  '需要', '必須', '應該', '有沒有', '沒有', '是否', '使用', '做到', '方法', '方式', '功能', '一個', '一下', '一則', '這個', '那個', '某個', '裡面', '的時候', '時候', '之後', '以後', '以及', '或者', '還是', '模組', '模組工坊',
];

/** What says nothing either, but is also a piece of many words (上 in 上傳, 時 in 時鐘): left out only where it stands alone once the question is cut. */
export const ALONE = [
  '在', '的', '了', '嗎', '呢', '吧', '要', '想', '能', '會', '我', '你', '他', '有', '是', '不', '沒', '把', '將', '讓', '給', '對', '用', '到', '從', '和', '與', '或', '跟', '及', '就', '也', '都', '還', '再', '被', '為', '於', '個', '些',
  '則', '張', '每', '請', '裡', '中', '上', '下', '時', '後', '前', '做', '去', '來', '得', '成',
];
