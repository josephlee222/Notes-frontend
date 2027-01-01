// What people type in Japanese to find something in the guide. The search (find.js) looks through the translated texts anyway; here are the words that don't stand there.

/** The words in `find` of the entries: what one would say for them, the best first. A word that changes its end (作る, 作った) is given once, as in a dictionary. */
export const FIND = {
  // What one wants to do
  saved: '保存', drawing: '描く 描画 絵', passed: '渡す 渡される', pass: '渡す', see: '見る 閲覧', exit: '終了', finish: '終える 完了', substitute: '置き換える 置換', separate: '分ける 分割', slide: 'スライド', swipe: 'スワイプ', validate: '検証', unsaved: '未保存', lost: '失う 消える', interrupted: '中断', announce: '読み上げ',
  add: '追加 付ける 足す', append: '追記 追加 書き足す', arrange: '並べる 整列', ask: 'たずねる 質問 聞く 確認', begin: '始める 始まる 開始 はじめ 始め方', cancel: 'キャンセル 取り消す 中止', catch: '捕捉 受け取る', change: '変更 変える 編集', changed: '変わる 変更',
  changes: '変わる 変更', check: 'チェック 確認 調べる', choose: '選ぶ 選択', clear: '消す クリア 空にする', click: 'クリック 押す', close: '閉じる 終了', combine: '結合 まとめる つなげる', compare: '比べる 比較', convert: '変換 変える', copy: 'コピー 複製', count: '数える 個数 件数 数',
  create: '作る 作成 新規 作り方', created: '作成 新規', cut: '切る 分ける 区切る', debug: 'デバッグ 調べる 動かない うまくいかない 確認', debugger: 'デバッガー 原因', trace: '追跡 トレース', inspect: '中身 様子', highlight: '光る 目立たせる', delete: '削除 消す', deleted: '削除 消える', dismiss: '閉じる 消す', display: '表示', download: 'ダウンロード 保存', drag: 'ドラッグ', draw: '描く 描画 絵', drop: 'ドロップ',
  edit: '編集 変更 書き換える', edited: '編集 変更', embed: '埋め込み 埋め込む', erase: '消す 削除', explain: '説明', export: 'エクスポート 書き出す', fetch: '取得 読み込む 通信', fill: '入力 記入', filter: '絞り込む 絞り込み フィルター 抽出', find: '探す 検索 見つける', follow: '追従', format: '書式 表示形式 表記',
  get: '取得 読み込む', go: '移動 行く 開く', hide: '隠す 非表示', ignore: '無視', import: 'インポート 読み込む 取り込む', includes: '含む 含まれる', install: 'インストール 導入', invisible: '非表示 隠す 見えない', join: 'つなげる 結合', jump: '移動 ジャンプ', keep: '残す 保存 取っておく', leave: '離れる 閉じる', listen: '検知 監視 受け取る',
  load: '読み込む 読み込み', loading: '読み込み ロード', look: '見る 見た目', make: '作る 作成 作り方', merge: 'まとめる 統合 マージ', move: '移動 動き', navigate: '移動 遷移 切り替える', notify: '通知 知らせる', notification: '通知 お知らせ', observe: '監視 検知', open: '開く', opened: '開く', pack: 'パッケージ化', paste: '貼り付け 貼り付ける ペースト',
  persist: '保存 残す', pick: '選ぶ 選択', play: '再生 鳴らす', press: '押す タップ クリック', preview: 'プレビュー 試す', publish: '公開 配布', read: '読む 読み取る 読み込む', redo: 'やり直す', remember: '覚える 記憶 保存', remove: '外す 削除 取り除く', render: '描画 表示', repeat: '繰り返す 繰り返し', 
  reset: 'リセット 最初に戻す 初期化', resize: '大きさ サイズ変更', restore: '復元 戻す', resume: '再開', retry: '再試行 やり直す リトライ', return: '戻る 返す', run: '実行 動かす', save: '保存 残す 記録 セーブ', say: '知らせる 伝える', scroll: 'スクロール', search: '検索 探す', select: '選ぶ 選択', send: '送る 送信', share: '共有 シェア', show: '表示 見せる 出す',
  sort: '並べ替える 並べ替え ソート 順番', start: '起動 始まる 開始', strip: '取り除く 除く', submit: '送信 確定', swap: '入れ替える 交換', switch: '切り替える 切り替え スイッチ', sync: '同期', tap: 'タップ 押す', tell: '知らせる 伝える', test: 'テスト 試す', translate: '翻訳 訳す', type: '種類 型 入力', typing: '入力中 入力', typed: '入力 打つ', undo: '元に戻す 取り消す',
  unpack: '展開 解凍', update: '更新 変更 アップデート', upload: 'アップロード 送る', watch: '監視 検知', write: '書く 書き込む 入力',

  // Parts and what is on a screen
  appointments: '予定 約束', plan: '計画 予定', alarm: 'アラーム 目覚まし', pomodoro: 'ポモドーロ', dates: '日付 日にち',
  trend: '推移 傾向', donut: 'ドーナツグラフ 円グラフ', pull: 'スライド 動かす つまみ', volume: '音量', rating: '評価', score: '点数 評価 スコア', review: 'レビュー 感想 評価', favourite: 'お気に入り',
  navigation: '画面遷移 移動', action: '操作 アクション', on: 'オン', off: 'オフ', setting: '設定', stepper: '増減', free: '自由 自作', custom: '独自 自作', box: '箱 枠', picker: '選択', grey: 'グレー 灰色', inactive: '無効 使えない', active: '有効', appear: '現れる 出す', disappear: '消える', hidden: '隠れる 非表示', motion: '動き', side: '横 サイド', right: '右', context: '右クリック', dim: '暗い', backdrop: '背景', statistics: '統計', main: 'メイン',
  background: '背景', badge: 'バッジ', banner: 'バナー 警告', bar: 'バー', bars: '棒', beside: '横 隣', bubble: '吹き出し', button: 'ボタン', buttons: 'ボタン', calendar: 'カレンダー', canvas: 'キャンバス 描画', card: 'カード', chart: 'グラフ チャート', checkbox: 'チェックボックス', checklist: 'チェックリスト', circle: '円 丸', color: '色 カラー', colors: '色 配色', colours: '色 配色',
  columns: '列 段', component: '部品 コンポーネント', cursor: 'カーソル', dark: 'ダーク 暗い', design: 'デザイン', diagram: '図', dialog: 'ダイアログ ウィンドウ 確認画面', dropdown: 'ドロップダウン プルダウン', element: '要素 部品', field: '入力欄 フィールド', fields: 'フィールド', floating: '浮かぶ', focus: 'フォーカス', font: 'フォント 文字', form: 'フォーム', frame: 'フレーム 枠',
  gallery: 'ギャラリー', graph: 'グラフ', group: 'グループ まとめる', header: 'ヘッダー 上部', height: '高さ', horizontal: '横', image: '画像 イメージ', img: '画像', input: '入力', label: 'ラベル 表示名', labels: 'ラベル タグ', layout: 'レイアウト 配置', light: 'ライト 明るい', line: '線 行', lines: '行 線', logo: 'ロゴ', menu: 'メニュー',
  message: 'メッセージ お知らせ', modal: 'モーダル ダイアログ', mode: 'モード', night: '夜', option: '選択肢 オプション', options: '選択肢 オプション', overlay: 'オーバーレイ 重ねる', panel: 'パネル', paragraph: '文章 段落', part: 'パーツ 部品', photo: '写真', picture: '画像 絵', popup: 'ポップアップ', progress: '進捗 進行状況', radio: 'ラジオボタン', ring: 'リング 円グラフ', row: '行 横', rows: '行',
  screen: '画面', separator: '区切り', shape: '図形', sidebar: 'サイドバー', size: '大きさ サイズ', snackbar: 'スナックバー トースト 通知', style: 'スタイル 見た目 デザイン', subtitle: 'サブタイトル', table: '表 テーブル', text: '文字 テキスト 文章', textarea: '複数行', theme: 'テーマ', tick: 'チェック', tiles: 'タイル', title: 'タイトル 題名', toast: 'トースト 通知', toggle: '切り替え トグル',
  toolbar: 'ツールバー', top: '上 上部', vertical: '縦', visible: '見える 表示', widget: 'ウィジェット', window: 'ウィンドウ', words: '文言 言葉 単語', word: '単語 言葉',

  // When, and how often
  ago: '前 何日前 経過', evening: '夜 夕方', morning: '朝', milliseconds: 'ミリ秒', next: '次', previous: '前', live: 'リアルタイム', once: '一度', twice: '二重',
  again: 'もう一度 再度', before: '前', after: '後', clock: '時計 時刻', countdown: 'カウントダウン', current: '現在 今', daily: '毎日 日替わり', date: '日付 日にち', day: '日 日付', duration: '時間 長さ', hour: '時 時間', hours: '時間', interval: '間隔 定期', later: '後 あと 日付の計算 日付計算', latest: '最新 新しい順', midnight: '真夜中 日付が変わる', minute: '分', minutes: '分', moment: '時点 瞬間', monday: '月曜日',
  month: '月', newest: '最新 新しい順', now: '今 現在', often: '頻度 何度も', quick: 'クイック', recent: '最近 直近', seconds: '秒', since: '以来 経過', stopwatch: 'ストップウォッチ', streak: '連続', sunday: '日曜日', time: '時間 時刻', timer: 'タイマー', timestamp: '日時', tomorrow: '明日', until: 'まで 残り', week: '週 曜日', weekend: '週末', when: 'いつ とき', year: '年', yesterday: '昨日',

  // Data, numbers and lists
  automatic: '自動 自動保存', automatically: '自動 自動保存', initial: '初期値', identifier: '識別子 ID', positive: '正', between: '間', slice: '一部 切り出す', small: '小文字', used: '使用量', relative: '相対', letter: '文字',
  absolute: '絶対値', all: '全部 すべて 一覧', alphabet: 'アルファベット 五十音', array: '配列 リスト', bind: '連動', biggest: '最大 一番大きい', blank: '空白 空', boolean: '真偽 はい/いいえ', bulk: '一括 まとめて', calculate: '計算', capital: '大文字', chance: 'ランダム 乱数 確率 偶然', characters: '文字数', clone: '複製 コピー', comma: 'カンマ コンマ 桁区切り', concat: '連結 結合', condition: '条件 もし 場合', currency: '通貨', data: 'データ',
  database: 'データベース', decimal: '小数 小数点 四捨五入', default: '初期値', device: 'デバイス 端末', devices: 'デバイス 端末', dice: 'サイコロ', difference: '差', digits: '桁', dollar: 'ドル', down: '切り捨て', duplicate: '重複 複製', either: 'どちらか', empty: '空', euro: 'ユーロ', expression: '式 計算式', first: '最初 先頭', formula: '式 数式', function: '関数', functions: '関数', highest: '最大 最高', id: 'ID', integer: '整数', item: '項目',
  items: '項目', km: 'キロメートル 距離', kg: 'キログラム 重さ', last: '最後', length: '長さ 文字数', letters: '文字', limit: '制限 上限', list: 'リスト 一覧', loop: 'ループ 繰り返し', lottery: '抽選 くじ', lowercase: '小文字', lowest: '最小 最低', many: '複数 たくさん', maximum: '最大 上限', mean: '平均', measure: '測る 単位', missing: 'ない 不足 見つからない', money: '金額 お金 円', name: '名前', names: '名前', null: 'null', number: '数 数字 番号',
  numbers: '数字', object: 'オブジェクト', order: '順番 順序 並び順', percent: 'パーセント', percentage: '割合 百分率', placeholder: 'プレースホルダー', plural: '複数形', plus: '足し算 足す', minus: '引き算 マイナス', price: '価格 値段', random: 'ランダム 乱数', range: '範囲', ratio: '比率 割合', records: '記録 レコード', round: '丸める 丸い', several: '複数 まとめて', singular: '単数', smallest: '最小 一番小さい', space: '容量 空き', spaces: '空白 スペース',
  state: '状態', store: '保存 格納', storage: '保存 ストレージ', string: '文字列', substring: '部分 一部', tail: '末尾', temporary: '一時的', total: '合計', unique: '一意 重複しない', unit: '単位', up: '切り上げ', uppercase: '大文字', value: '値', variable: '変数', wordcount: '単語数',

  // Notes, files and the app
  new: '新規 新しい', query: '検索', another: '別 ほか', region: '地域', place: '場所', places: '場所 表示場所', editor: 'エディター', uninstalled: 'アンインストール', removed: '削除', creator: '作者 作成者 制作者', description: '説明 紹介', about: '説明', examples: '例 サンプル', types: '種類', hand: '手書き 手動',
  app: 'アプリ', archive: 'アーカイブ', audio: '音声', backup: 'バックアップ', camera: 'カメラ', categories: 'カテゴリー 分類', clipboard: 'クリップボード', content: '内容 本文 中身', disk: 'ディスク 容量', due: '期限 締め切り', excerpt: '抜粋 書き出し', file: 'ファイル', files: 'ファイル', folders: 'フォルダー', fullscreen: '全画面', history: '履歴 変更履歴', keyboard: 'キーボード', link: 'リンク', markdown: 'マークダウン',
  module: 'モジュール', mouse: 'マウス', note: 'ノート メモ', notes: 'ノート メモ', package: 'パッケージ', page: 'ページ', people: '人', person: '人', pin: '固定 ピン留め', reminder: 'リマインダー リマインド', room: '空き 容量', route: '遷移 ルート', shared: '共有', tag: 'タグ ラベル', tags: 'タグ ラベル', tasks: 'タスク', todo: 'やること ToDo', version: 'バージョン', zip: 'zip 圧縮',

  // Words of those who write code
  batch: '一括 まとめて', concurrency: '並行 同時', debounce: '間引く', diff: '差分 違い', patch: '差分', easing: 'イージング', promise: 'プロミス', terminal: 'ターミナル コマンドライン', supported: '対応', beep: '効果音', geolocation: '位置情報 現在地',
  animation: 'アニメーション 動き', api: 'API', argument: '引数', async: '非同期', await: '待つ 非同期', block: 'ブロック', brackets: 'かっこ 括弧', cache: 'キャッシュ', code: 'コード', command: 'コマンド', connection: '接続', console: 'コンソール ログ', cookie: 'クッキー', css: 'スタイルシート', curve: '曲線', event: 'イベント', events: 'イベント', exception: '例外', fade: 'フェード', feature: '機能', fence: 'コードブロック',
  gesture: '操作', gps: '位置情報 現在地', handler: 'ハンドラー', host: 'ホスト', html: 'HTML', ime: '日本語入力 変換', internet: 'インターネット 通信', javascript: 'JavaScript', key: 'キー', keys: 'キー', library: 'ライブラリ', locale: 'ロケール 地域', localstorage: 'ローカルストレージ', log: 'ログ', login: 'ログイン', manifest: 'マニフェスト', method: 'メソッド', network: 'ネットワーク 通信', node: 'ノード', offline: 'オフライン 圏外', parallel: '並列 同時', parameter: '引数 パラメーター',
  parse: '解析 変換', pointer: 'ポインター', programming: 'プログラミング', prompt: '入力画面', property: 'プロパティ', queue: '順番待ち', raw: '直接', server: 'サーバー', shortcut: 'ショートカット', shortcuts: 'ショートカット', source: 'ソース', status: '状態', template: 'テンプレート', throttle: '間引く 制限', touch: 'タッチ スマホ', transition: '遷移 変化', trigger: 'きっかけ トリガー', visual: '見た目', website: 'サイト ウェブサイト', webhooks: 'Webhook ウェブフック',

  // What goes wrong, and what one wonders about
  bad: '不正', less: '減らす 少ない', polite: '丁寧 礼儀 マナー', ux: '使いやすい 使いやすさ', print: '印刷', microphone: 'マイク 録音',
  accessibility: 'アクセシビリティ 読み上げ', account: 'アカウント', activation: '操作', alert: 'アラート 警告', allow: '許可', already: 'すでに', answer: '応答 返事', back: '戻る 戻す', basics: '基本 基礎', blind: '見えない', blocked: '動かない 制限', bug: 'バグ 不具合', compatibility: '互換', conflict: '競合 衝突', consent: '同意 許可', contrast: 'コントラスト', denied: '拒否', different: '違う', email: 'メールアドレス', encrypted: '暗号化', error: 'エラー', example: '例 見本 サンプル',
  failed: '失敗', fast: '速い 高速', forbidden: '禁止 使えない', friendly: '親切 読みやすい', full: 'いっぱい 満杯', gone: 'ない 消えた', help: 'ヘルプ 助け', info: '情報', introduction: '入門 紹介 始め方 はじめかた', invalid: '無効 不正', lag: '遅延 重い', language: '言語', large: '大きい', learn: '学ぶ 学習', lock: 'ロック', locked: 'ロック 鍵', meanwhile: '途中', megabyte: 'メガバイト MB', mistake: '間違い ミス', music: '音楽', not: 'できない 動かない', nothing: '何もない', ok: 'OK', old: '古い', only: 'だけ のみ', overview: '概要 全体像',
  password: 'パスワード', performance: '性能 パフォーマンス', permission: '権限 許可', private: '非公開 個人', privacy: 'プライバシー', problem: '問題 トラブル', protection: '保護', question: '質問 確認', quota: '上限 制限', rate: '頻度 回数', reader: '読み上げ', reasons: '原因 理由', reduced: '減らす', requests: '要求 リクエスト', safe: '安全', secret: '秘密 シークレット', security: 'セキュリティ 安全', settings: '設定', slow: '遅い 重い', sound: '音 サウンド', speed: '速度 速さ', step: '手順', sure: '本当に', too: '超過 すぎる', translation: '翻訳', trust: '信頼',
  tutorial: 'チュートリアル 入門 使い方', untitled: '無題', user: 'ユーザー 利用者', video: '動画 ビデオ', waiting: '待つ 待ち時間', warning: '警告', what: '何', who: '誰', working: '動く', wrong: '間違い おかしい', yes: 'はい', no: 'いいえ',
  english: '英語', japanese: '日本語', chinese: '中国語', i18n: '多言語 多言語対応', localization: '多言語 多言語対応',
};

/** What says nothing in a question, such as "how do I": it is taken out before the question is cut into words. */
export const SMALL = [
  'どうすればいい', 'どうすれば', 'どうしたら', 'どうやって', 'どうやったら', 'どうやる', 'どのように', 'どこで', 'どこに', 'なぜ', 'どうして', 'とは', 'について', 'に関する', 'を教えて', '教えて', 'ください', 'でしょうか', 'できますか', 'できる', 'できない', 'したい', 'するには', 'するとき', 'するか', 'する', 'した', 'して', 'しない',
  'たい', 'には', 'では', 'から', 'まで', 'です', 'ます', 'ですか', 'ますか', 'いい', 'ほしい', '欲しい', 'ように', 'とき', '時に', 'こと', 'を設定', '見る', '見たい', '方法', '仕方', '方',
];
