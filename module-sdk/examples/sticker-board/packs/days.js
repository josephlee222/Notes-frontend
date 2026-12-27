// Planning, celebrating and hobbies.
export default {
  id: 'days',
  name: { en: 'Every day', ja: '日常', 'zh-Hans': '日常', 'zh-Hant': '日常' },
  icon: 'gift',
  stickers: [
    {
      id: 'heart',
      name: { en: 'Heart', ja: 'ハート', 'zh-Hans': '爱心', 'zh-Hant': '愛心' },
      art: `
        <path d="M54 101C35 88 14 71 14 47 14 31 26 19 40 19c8.5 0 16 4.5 20 11.5C64 23.5 71.5 19 80 19c14 0 26 12 26 28 0 24-21 41-40 54q-6 4-12 0z" fill="#e8514f"/>
        <path d="M100.8 30.1C104 34.7 106 40.5 106 47C106 71 85 88 66 101C62 103.7 58 103.7 54 101C45.1 94.9 35.7 87.9 28.3 79.7C62 90 98 72 100.8 30.1z" fill="#c93b45" opacity=".6"/>
        <path d="M25 45q0-13 12-15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
        <circle cx="48" cy="57" r="4.5" fill="#3a2a22"/><circle cx="72" cy="57" r="4.5" fill="#3a2a22"/>
        <path d="M54 63q6 7 12 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="38" cy="66" rx="5" ry="3.2" fill="#ff9d95" opacity=".7"/><ellipse cx="82" cy="66" rx="5" ry="3.2" fill="#ff9d95" opacity=".7"/>`,
    },
    {
      id: 'gold-star',
      name: { en: 'Gold star', ja: '金の星', 'zh-Hans': '金色星星', 'zh-Hant': '金色星星' },
      art: `
        <path d="M52.1 23.6Q60 12 67.9 23.6L73.2 31.3Q78.8 39.6 88.4 42.4L97.4 45Q110.9 49 102.3 60L96.6 67.5Q90.4 75.4 90.7 85.4L91 94.8Q91.4 108.8 78.3 104.1L69.4 100.9Q60 97.5 50.6 100.9L41.7 104.1Q28.6 108.8 29 94.8L29.3 85.4Q29.6 75.4 23.4 67.5L17.7 60Q9.1 49 22.6 45L31.6 42.4Q41.2 39.6 46.8 31.3z" fill="#ffc83d"/>
        <path d="M102.8 47.5C106.8 50.4 106.6 54.5 102.3 60L96.6 67.5C92.5 72.8 90.5 78.7 90.7 85.4L91 94.8C91.3 104.1 87 107.2 78.3 104.1L69.4 100.9C63.1 98.6 56.9 98.6 50.6 100.9L41.7 104.1C36.4 106 32.7 105.6 30.7 102.9C58 92 90 84 102.8 47.5z" fill="#f7a62b" opacity=".6"/>
        <path d="M47 43q2-7 6-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <circle cx="49" cy="63" r="4.5" fill="#3a2a22"/><circle cx="71" cy="63" r="4.5" fill="#3a2a22"/>
        <path d="M54 69q6 7 12 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="39.5" cy="71" rx="5" ry="3.2" fill="#ee7f6d" opacity=".6"/><ellipse cx="80.5" cy="71" rx="5" ry="3.2" fill="#ee7f6d" opacity=".6"/>`,
    },
    {
      id: 'gift',
      name: { en: 'Gift', ja: 'プレゼント', 'zh-Hans': '礼物', 'zh-Hant': '禮物' },
      art: `
        <path d="M22 50h76v48q0 8-8 8H30q-8 0-8-8z" fill="#8fd3b6"/>
        <path d="M22 50h76v48q0 8-8 8H60c16-6 25-20 26-40H22z" fill="#58ab8c" opacity=".55"/>
        <path d="M51 50h18v56H51z" fill="#e8514f"/><path d="M51 58h18v8H51z" fill="#c93b45" opacity=".6"/>
        <rect x="15" y="38" width="90" height="21" rx="6" fill="#a4dfc6"/>
        <path d="M51 38h18v21H51z" fill="#e8514f"/>
        <path d="M69 54c18 0 27-5 29-16h1a6 6 0 0 1 6 6v9a6 6 0 0 1-6 6H69z" fill="#58ab8c" opacity=".4"/>
        <path d="M23 45h9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <path d="M60 40C44 42 27 40 24 30 21 19 35 11 46 18c8 5 13 14 14 22z" fill="#e8514f"/><g transform="translate(120 0) scale(-1 1)"><path d="M60 40C44 42 27 40 24 30 21 19 35 11 46 18c8 5 13 14 14 22z" fill="#e8514f"/></g>
        <path d="M53 36C43 37 33 35 32 29.5c-1-5 6-8 12-4 5 3 8 7 9 10.5z" fill="#b52f3c"/><g transform="translate(120 0) scale(-1 1)"><path d="M53 36C43 37 33 35 32 29.5c-1-5 6-8 12-4 5 3 8 7 9 10.5z" fill="#b52f3c"/></g>
        <rect x="51" y="27" width="18" height="17" rx="6" fill="#f0716c"/>`,
    },
    {
      id: 'cake',
      name: { en: 'Birthday cake', ja: '誕生日ケーキ', 'zh-Hans': '生日蛋糕', 'zh-Hant': '生日蛋糕' },
      art: `
        <ellipse cx="60" cy="94" rx="46" ry="12" fill="#5aa9e6"/>
        <path d="M105.5 92c2 8-19 14-45.5 14-19 0-35-3-42-7.5 30 5 70 2 87.5-6.5z" fill="#3b7fc4" opacity=".55"/>
        <path d="M20 52v37c0 6 18 10 40 10s40-4 40-10V52z" fill="#fff0d9"/>
        <path d="M100 52v37c0 6-18 10-40 10-12 0-23-1-30-3.5 32 1 54-6 56-43.5z" fill="#eec793" opacity=".65"/>
        <path d="M20 50v19a6 6 0 0 0 12 0v-4a2.5 2.5 0 0 1 5 0v1a6 6 0 0 0 12 0v-2a2.5 2.5 0 0 1 5 0v1a6 6 0 0 0 12 0v-1a2.5 2.5 0 0 1 5 0v2a6 6 0 0 0 12 0v-1a2.5 2.5 0 0 1 5 0v4a6 6 0 0 0 12 0V50z" fill="#ee8ba0"/>
        <path d="M100 54v15a6 6 0 0 1-8 5.7c3-6 4.5-12 4.5-18.7z" fill="#cf5f7c" opacity=".55"/>
        <ellipse cx="60" cy="50" rx="40" ry="12" fill="#f9b4c2"/>
        <path d="M55 30h10v21q-5 3-10 0z" fill="#8fd3b6"/><path d="M55 38l10-5v5l-10 5zM55 47l10-5v5l-9 4.5z" fill="#fff"/>
        <path d="M60 13.9c5 5 7 8.5 7 11.5a7 7 0 0 1-14 0c0-3 2-6.5 7-11.5z" fill="#f7a62b"/><path d="M60 21c2.5 2.5 3.5 4 3.5 6a3.5 3.5 0 0 1-7 0c0-2 1-3.5 3.5-6z" fill="#ffe08a"/>
        <path d="M33 51l5 2M46 56l5-1M82 46l5 2M74 56l5-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
        <circle cx="49" cy="82" r="4" fill="#3a2a22"/><circle cx="71" cy="82" r="4" fill="#3a2a22"/>
        <path d="M55 86q5 6 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="40" cy="88" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/><ellipse cx="80" cy="88" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/>`,
    },
    {
      id: 'party',
      name: { en: 'Party popper', ja: 'クラッカー', 'zh-Hans': '礼花筒', 'zh-Hant': '拉炮' },
      art: `
        <path d="M45 52q-9-8-3-16.5t-1-17" fill="none" stroke="#e8514f" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M59 60q1-13 13-13.5t13-12 14-12" fill="none" stroke="#5aa9e6" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M70 76q8 8 16 1.5t16.5 0" fill="none" stroke="#5fae57" stroke-width="6.5" stroke-linecap="round"/>
        <g transform="translate(60 60) rotate(45)">
        <path d="M-27 6L-5 57q5 7 10 0L27 6z" fill="#a58be0"/>
        <path d="M2.3 59.8C3.2 59.2 4.1 58.3 5 57L27 6C15 26 8 44 2.3 59.8z" fill="#7c62bd" opacity=".75"/>
        <path d="M-22.5 16.5Q0 31 22.5 16.5L17 29Q0 40 -17 29zM-12.5 39.5Q0 48 12.5 39.5L7.5 51Q0 56-7.5 51z" fill="#ffc83d"/>
        <path d="M12.6 21.5C15.9 20.3 19.2 18.6 22.5 16.5L17 29C14.3 30.7 11.7 32 9 33C10 29 11.5 25 12.6 21.5zM6.5 42.6C8.5 41.9 10.5 40.9 12.5 39.5L7.5 51C6.2 51.9 4.8 52.6 3.5 53C5 49 6 46 6.5 42.6z" fill="#f08c1e" opacity=".7"/>
        <ellipse cx="0" cy="6" rx="27" ry="10" fill="#6148a3"/>
        </g>
        <path d="M62 18.7Q63 16.2 64.8 18.2L66.4 20.1Q67.8 21.7 70 21.9L72.5 22Q75.2 22.1 73.8 24.4L72.5 26.5Q71.3 28.4 71.9 30.5L72.6 32.9Q73.3 35.5 70.6 34.9L68.3 34.3Q66.1 33.8 64.3 35L62.2 36.4Q60 37.8 59.7 35.1L59.5 32.7Q59.3 30.5 57.6 29.1L55.7 27.6Q53.6 25.9 56.1 24.9L58.4 23.9Q60.4 23.1 61.2 21z" fill="#ffc83d"/><path d="M93.5 46.8Q95.5 44.9 96.2 47.5L96.9 49.9Q97.5 52 99.4 53L101.6 54.1Q104 55.4 101.7 56.9L99.7 58.3Q97.9 59.5 97.5 61.7L97.1 64.1Q96.6 66.7 94.5 65.1L92.6 63.5Q90.8 62.2 88.7 62.5L86.2 62.8Q83.6 63.2 84.5 60.7L85.3 58.4Q86.1 56.3 85.1 54.4L84 52.2Q82.9 49.7 85.6 49.8L88 49.9Q90.2 50 91.8 48.5z" fill="#ffc83d"/>
        <circle cx="55.5" cy="42.5" r="5" fill="#f28fa5"/><circle cx="82" cy="20" r="5" fill="#e8514f"/><circle cx="100" cy="38.5" r="5" fill="#f28fa5"/>
        <path d="M73.5 54.5l8.5 3-3 8.5-8.5-3z" fill="#e8514f"/>`,
    },
    {
      id: 'balloons',
      name: { en: 'Balloons', ja: '風船', 'zh-Hans': '气球', 'zh-Hant': '氣球' },
      art: `
        <path d="M45 74q2 12 15 20M75 74q-2 12-15 20M60 66v28q-5 5 0 10" fill="none" stroke="#98a1ae" stroke-width="3" stroke-linecap="round"/>
        <g transform="translate(37 48) rotate(-16)"><path d="M0 20l5 8q-5 3-10 0z" fill="#3b7fc4"/><path d="M0-26C14-26 22-15 22-2 22 11 11 23 0 23-11 23-22 11-22-2-22-15-14-26 0-26z" fill="#5aa9e6"/><path d="M19.9-12.9C21.3-9.6 22-5.9 22-2C22 11 11 23 0 23C-4.9 23-9.9 20.6-13.8 16.7C8 20 19 8 19.9-12.9z" fill="#3b7fc4" opacity=".6"/><path d="M-13-6q1-8 7-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/></g>
        <g transform="translate(83 48) rotate(16)"><path d="M0 20l5 8q-5 3-10 0z" fill="#f09a22"/><path d="M0-26C14-26 22-15 22-2 22 11 11 23 0 23-11 23-22 11-22-2-22-15-14-26 0-26z" fill="#ffc83d"/><path d="M19.9-12.9C21.3-9.6 22-5.9 22-2C22 11 11 23 0 23C-4.9 23-9.9 20.6-13.8 16.7C8 20 19 8 19.9-12.9z" fill="#f09a22" opacity=".6"/><path d="M0-18q6 0 9 4" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/></g>
        <g transform="translate(60 40)"><path d="M0 20l5 8q-5 3-10 0z" fill="#c93b45"/><path d="M0-26C14-26 22-15 22-2 22 11 11 23 0 23-11 23-22 11-22-2-22-15-14-26 0-26z" fill="#e8514f"/><path d="M19.9-12.9C21.3-9.6 22-5.9 22-2C22 11 11 23 0 23C-4.9 23-9.9 20.6-13.8 16.7C8 20 19 8 19.9-12.9z" fill="#c93b45" opacity=".6"/><path d="M-13-6q1-8 7-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/></g>`,
    },
    {
      id: 'trophy',
      name: { en: 'Trophy', ja: 'トロフィー', 'zh-Hans': '奖杯', 'zh-Hant': '獎盃' },
      art: `
        <path d="M34 30C12 24 14 56 42 58M86 30c22-6 20 26-8 28" fill="none" stroke="#f7a62b" stroke-width="8" stroke-linecap="round"/>
        <path d="M54 66h12q0 12 7 18 3 4-1 4H48q-4 0-1-4 7-6 7-18z" fill="#f7a62b"/>
        <path d="M31 20h58C89 48 80 69 60 70 40 69 31 48 31 20z" fill="#ffc83d"/>
        <path d="M88.4 32.1C86.1 53.9 77 69.2 60 70C54.3 69.7 49.5 67.8 45.5 64.6C70 62 78 48 88.4 32.1z" fill="#f7a62b" opacity=".65"/>
        <rect x="26" y="14" width="68" height="11" rx="5.5" fill="#ffd976"/>
        <path d="M40 33q1 11 5 18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <path d="M59.5 32.6Q61 30 62.5 32.6L64.4 36.2Q65.4 37.9 67.4 38.3L71.4 39.1Q74.3 39.7 72.3 41.9L69.5 44.9Q68.1 46.3 68.4 48.3L68.9 52.3Q69.2 55.3 66.5 54.1L62.8 52.3Q61 51.5 59.2 52.3L55.5 54.1Q52.8 55.3 53.1 52.3L53.6 48.3Q53.9 46.3 52.5 44.9L49.7 41.9Q47.7 39.7 50.6 39.1L54.6 38.3Q56.6 37.9 57.6 36.2z" fill="#fff"/>
        <rect x="34" y="86" width="52" height="20" rx="6" fill="#a86f45"/>
        <path d="M86 91v9a6 6 0 0 1-6 6H40a6 6 0 0 1-5.7-4C60 103 78 101 86 91z" fill="#7d4e30" opacity=".6"/>
        <rect x="50" y="91" width="20" height="7" rx="3" fill="#ffe08a"/>`,
    },
    {
      id: 'clock',
      name: { en: 'Alarm clock', ja: '目覚まし時計', 'zh-Hans': '闹钟', 'zh-Hant': '鬧鐘' },
      art: `
        <path d="M35 94l-5.5 8M85 94l5.5 8M60 32V20" fill="none" stroke="#2c3859" stroke-width="8" stroke-linecap="round"/>
        <path d="M50 18h20" fill="none" stroke="#2c3859" stroke-width="8" stroke-linecap="round"/>
        <path d="M18 45a17 17 0 0 1 27-20zM102 45a17 17 0 0 0-27-20z" fill="#f7a62b"/>
        <circle cx="60" cy="66" r="37" fill="#e8514f"/>
        <path d="M97 66a37 37 0 0 1-37 37 37 37 0 0 1-33-20.3c30 14 60-4 62-39.7a37 37 0 0 1 8 23z" fill="#c93b45" opacity=".6"/>
        <circle cx="60" cy="66" r="27" fill="#fff6e8"/>
        <path d="M60 45v3M60 84v3M39 66h3M78 66h3" fill="none" stroke="#c9ab87" stroke-width="4" stroke-linecap="round"/>
        <path d="M60 66V53M60 66l11 7" fill="none" stroke="#3a2a22" stroke-width="5" stroke-linecap="round"/>
        <circle cx="60" cy="66" r="4" fill="#e8514f"/>
        <path d="M28 58q2-9 8-15" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`,
    },
    {
      id: 'idea',
      name: { en: 'Idea', ja: 'ひらめき', 'zh-Hans': '灵感', 'zh-Hant': '靈感' },
      art: `
        <path d="M60 17.5v3.5M88 28.5l-2.5 2.5M32 28.5l2.5 2.5M102.5 57h-3.5M17.5 57h3.5" fill="none" stroke="#f7a62b" stroke-width="7" stroke-linecap="round"/>
        <path d="M49 90C49 78 31 74 31 59 31 43 44 31 60 31 76 31 89 43 89 59 89 74 71 78 71 90z" fill="#ffd34f"/>
        <path d="M83.5 42.4C87 47 89 52.7 89 59C89 74 71 78 71 90L49 90C49 88.3 48.6 86.8 48 85.4C70 78 86 64 83.5 42.4z" fill="#f7a62b" opacity=".55"/>
        <path d="M40 54q2-10 11-14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>
        <circle cx="50" cy="61" r="4.2" fill="#3a2a22"/><circle cx="70" cy="61" r="4.2" fill="#3a2a22"/>
        <path d="M54 66.5h12q.5 8.5-6 8.5t-6-8.5z" fill="#3a2a22"/><path d="M56.5 73q3.5-3 7 0-1.5 2-3.5 2t-3.5-2z" fill="#ee7f6d"/>
        <ellipse cx="41.5" cy="68" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/><ellipse cx="78.5" cy="68" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/>
        <path d="M52 98h16l-2.5 6q-1 2-3 2h-5q-2 0-3-2z" fill="#6f7889"/>
        <rect x="46" y="86" width="28" height="8" rx="4" fill="#c9ced6"/><rect x="48" y="92" width="24" height="8" rx="4" fill="#98a1ae"/>`,
    },
    {
      id: 'pencil',
      name: { en: 'Pencil', ja: '鉛筆', 'zh-Hans': '铅笔', 'zh-Hant': '鉛筆' },
      art: `
        <g transform="translate(60 60) rotate(45) scale(.99) translate(-60 -60)">
        <path d="M45 24V14q0-9 9-9h12q9 0 9 9v10z" fill="#f7a8b8"/><path d="M75 24V14q0-9-9-9 1 10 0 19z" fill="#e4798f" opacity=".7"/>
        <path d="M45 88h30L63 121q-3 6-6 0z" fill="#fbdcb0"/><path d="M75 88L63 121q-3 6-6 0 8-12 8-33z" fill="#e2ad74" opacity=".6"/>
        <path d="M53.5 111.5h13L63 121q-3 6-6 0z" fill="#3f4f7a"/>
        <path d="M45 30h30v60a5 5 0 0 1-10 0 5 5 0 0 1-10 0 5 5 0 0 1-10 0z" fill="#5fae57"/>
        <path d="M65 30h10v60a5 5 0 0 1-10 0z" fill="#3f8a48" opacity=".7"/><path d="M45 30h10v60a5 5 0 0 1-10 0z" fill="#8fd08a" opacity=".7"/>
        <rect x="43.5" y="20" width="33" height="13" rx="3.5" fill="#c9ced6"/><path d="M65 20h8a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-8z" fill="#98a1ae" opacity=".7"/>
        <path d="M50 40v26" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
        </g>`,
    },
    {
      id: 'book',
      name: { en: 'Book', ja: '本', 'zh-Hans': '书', 'zh-Hant': '書' },
      art: `
        <path d="M77 92h12v14l-6-4.5-6 4.5z" fill="#e8514f"/>
        <path d="M14 42q0-6 6-6h80q6 0 6 6v50q0 6-6 6H71q-6 0-11 4-5-4-11-4H20q-6 0-6-6z" fill="#5aa9e6"/>
        <path d="M98 36h2q6 0 6 6v50q0 6-6 6H71q-6 0-11 4-5-4-11-4H20q-4 0-5.5-3C50 99 94 94 98 80z" fill="#3b7fc4" opacity=".7"/>
        <path d="M20 78v8q0 3.5 4 3 21-3 36 10 15-13 36-10 4 .5 4-3v-8z" fill="#dcb98c"/>
        <path d="M60 41C50 30 36 26 24 28q-4 .7-4 4v50q0 3.5 4 3 21-3 36 10z" fill="#fff6e8"/><path d="M60 41C70 30 84 26 96 28q4 .7 4 4v50q0 3.5-4 3-21-3-36 10z" fill="#fdeacb"/>
        <path d="M60 41v54q-5-4.5-11-7 6-20 3-53.3 4.5 2.8 8 6.3z" fill="#e6c79a" opacity=".55"/>
        <path d="M29 41q10-.5 17 4M29 53q10-.5 17 4M29 65q10-.5 17 4M91 41q-10-.5-17 4M91 53q-10-.5-17 4M91 65q-5-.3-9 1" fill="none" stroke="#b3b9c6" stroke-width="4" stroke-linecap="round"/>`,
    },
    {
      id: 'headphones',
      name: { en: 'Headphones', ja: 'ヘッドホン', 'zh-Hans': '耳机', 'zh-Hant': '耳機' },
      art: `
        <path d="M25 64V54a35 35 0 0 1 70 0v10" fill="none" stroke="#3f4f7a" stroke-width="10" stroke-linecap="round"/>
        <path d="M36 28.5a35 35 0 0 1 48 0" fill="none" stroke="#6b80b8" stroke-width="10" stroke-linecap="round"/>
        <rect x="28" y="59" width="16" height="44" rx="8" fill="#2c3859"/><rect x="76" y="59" width="16" height="44" rx="8" fill="#2c3859"/>
        <path d="M35 63v37q0 6-7 6-14 0-14-25 0-25 14-25 7 0 7 7z" fill="#ee8ba0"/><path d="M85 63q0-7 7-7 14 0 14 25 0 25-14 25-7 0-7-6z" fill="#ee8ba0"/>
        <path d="M35 80L35 100C35 104 32.7 106 28 106C21.3 106 17 101.7 15.1 93C23 98 32 92 35 80zM104.7 67.9C105.6 71.5 106 75.8 106 81C106 97.7 101.3 106 92 106C87.3 106 85 104 85 100L85 98C94 98 103 88 104.7 67.9z" fill="#d05f7c" opacity=".65"/>
        <path d="M21 78q1-9 5-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>`,
    },
    {
      id: 'game-pad',
      name: { en: 'Game pad', ja: 'コントローラー', 'zh-Hans': '游戏手柄', 'zh-Hant': '遊戲手把' },
      art: `
        <path d="M60 33L42 33C27 33 21.5 45 17.5 62C14 79 12 98 26.5 98C37 98 39 82 49 82L60 82L71 82C81 82 83 98 93.5 98C108 98 106 79 102.5 62C98.5 45 93 33 78 33L60 33z" fill="#a58be0"/>
        <path d="M29.6 97.5C37.5 94.7 40.1 82 49 82L60 82L71 82C81 82 83 98 93.5 98C108 98 106 79 102.5 62C101.5 57.7 100.4 53.6 99 50.1C92.3 69.9 61 75.2 44 82C37.1 85.5 33.2 91.9 29.6 97.5z" fill="#7c62bd" opacity=".6"/>
        <path d="M40 47v18M31 56h18" fill="none" stroke="#fff3e2" stroke-width="8.5" stroke-linecap="round"/>
        <circle cx="80" cy="46" r="5.2" fill="#ffc83d"/><circle cx="80" cy="66" r="5.2" fill="#8fd3b6"/><circle cx="70" cy="56" r="5.2" fill="#5aa9e6"/><circle cx="90" cy="56" r="5.2" fill="#f0716c"/>
        <path d="M57 44h6" fill="none" stroke="#6148a3" stroke-width="5" stroke-linecap="round"/>
        <path d="M24.5 51q1.5-7.5 7-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`,
    },
    {
      id: 'music',
      name: { en: 'Music note', ja: '音符', 'zh-Hans': '音符', 'zh-Hant': '音符' },
      art: `
        <path d="M39 35q0-5 5-6l55.5-14q6.5-1.5 6.5 5v58H96V45L49.2 56.5V89H39z" fill="#5aa9e6"/>
        <path d="M49.2 47L96 35.5V45L49.2 56.5z" fill="#3b7fc4" opacity=".65"/>
        <path d="M48.7 86.4C50.9 93.3 45.1 101.3 35.6 104.4C26.2 107.4 16.7 104.4 14.5 97.6C12.3 90.7 18.1 82.7 27.6 79.6C37 76.6 46.5 79.6 48.7 86.4z" fill="#5aa9e6"/><path d="M105.5 75.4C107.7 82.3 101.9 90.3 92.4 93.4C83 96.4 73.5 93.4 71.3 86.6C69.1 79.7 74.9 71.7 84.4 68.6C93.8 65.6 103.3 68.6 105.5 75.4z" fill="#5aa9e6"/>
        <path d="M48.3 85.3L48.7 86.4C50.9 93.3 45.1 101.3 35.6 104.4C27.8 106.9 20 105.3 16.3 100.8C30 102 44 97 48.3 85.3zM105.1 74.4L105.5 75.4C107.7 82.3 101.9 90.3 92.4 93.4C84.7 95.9 76.9 94.3 73.2 89.9C87 91 101 86 105.1 74.4z" fill="#3b7fc4" opacity=".65"/>
        <path d="M47 37l14-3.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/><path d="M22 92q2-5 7-7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/><path d="M79 81q2-5 7-7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>`,
    },
    {
      id: 'letter',
      name: { en: 'Letter', ja: '手紙', 'zh-Hans': '信', 'zh-Hant': '信' },
      art: `
        <rect x="14" y="27" width="92" height="67" rx="9" fill="#f49db0"/>
        <path d="M16.6 91.4L54 59q6-4 12 0l37.4 32.4A9 9 0 0 1 97 94H23a9 9 0 0 1-6.4-2.6z" fill="#fbc3ce"/>
        <path d="M16.6 29.6A9 9 0 0 1 23 27h74a9 9 0 0 1 6.4 2.6L68 66q-8 7-16 0z" fill="#d95f7f" opacity=".6"/>
        <path d="M16.6 29.6A9 9 0 0 1 23 27h74a9 9 0 0 1 6.4 2.6L68 61q-8 7-16 0z" fill="#fdd6dd"/>
        <path d="M57 77C49 71 43 65 43 57c0-6 4-10 9-10 3.5 0 6.5 2 8 5 1.5-3 4.5-5 8-5 5 0 9 4 9 10 0 8-6 14-14 20q-3 2-6 0z" fill="#e8514f"/>
        <path d="M27 34.5h9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>`,
    },
    {
      id: 'check',
      name: { en: 'Check mark', ja: 'チェックマーク', 'zh-Hans': '对勾', 'zh-Hant': '打勾' },
      art: `
        <circle cx="60" cy="60" r="46" fill="#5fae57"/>
        <path d="M106 60a46 46 0 0 1-46 46 46 46 0 0 1-41.3-25.7c37 16 74-6 78-48a46 46 0 0 1 9.3 27.7z" fill="#3f8a48" opacity=".6"/>
        <path d="M25 53q3-15 15-23" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
        <path d="M40 63l14 14 27-30" fill="none" stroke="#2f7039" stroke-width="12" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>
        <path d="M40 60l14 14 27-30" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`,
    },
    {
      id: 'hooray',
      name: { en: 'Hooray', ja: 'やった！', 'zh-Hans': '太棒了', 'zh-Hant': '太棒了' },
      art: `
        <path d="M56 16.6Q60 11.5 64 16.6L68.4 22.2Q71.1 25.8 75.4 24.5L82.3 22.6Q88.5 20.8 88.7 27.3L89 34.3Q89.1 38.8 93.4 40.4L100 42.8Q106.1 45 102.5 50.4L98.5 56.3Q96 60 98.5 63.7L102.5 69.6Q106.1 75 100 77.2L93.4 79.6Q89.1 81.2 89 85.7L88.7 92.7Q88.5 99.2 82.3 97.4L75.4 95.5Q71.1 94.2 68.4 97.8L64 103.4Q60 108.5 56 103.4L51.6 97.8Q48.9 94.2 44.6 95.5L37.7 97.4Q31.5 99.2 31.3 92.7L31 85.7Q30.9 81.2 26.6 79.6L20 77.2Q13.9 75 17.5 69.6L21.5 63.7Q24 60 21.5 56.3L17.5 50.4Q13.9 45 20 42.8L26.6 40.4Q30.9 38.8 31 34.3L31.3 27.3Q31.5 20.8 37.7 22.6L44.6 24.5Q48.9 25.8 51.6 22.2z" fill="#e4597c"/>
        <path d="M100.6 43.1C104.1 44.6 104.8 47 102.5 50.4L98.5 56.3C96.8 58.8 96.8 61.2 98.5 63.7L102.5 69.6C104.9 73.2 104.1 75.7 100 77.2L93.4 79.6C90.5 80.7 89.1 82.7 89 85.7L88.7 92.7C88.6 97 86.4 98.6 82.3 97.4L75.4 95.5C72.5 94.6 70.2 95.4 68.4 97.8L64 103.4C61.3 106.8 58.7 106.8 56 103.4L51.6 97.8C49.8 95.4 47.5 94.6 44.6 95.5L37.7 97.4C33.6 98.6 31.4 97 31.3 92.7L31.3 92C64.6 97.2 95.6 79.7 100.6 43.1z" fill="#b83a62" opacity=".5"/>
        <path d="M56.4 24.7Q60 20.5 63.6 24.7L66.7 28.4Q69.3 31.5 73.2 30.5L77.9 29.4Q83.2 28 83.6 33.5L84 38.4Q84.3 42.4 88 43.9L92.5 45.7Q97.6 47.8 94.7 52.5L92.1 56.6Q90 60 92.1 63.4L94.7 67.5Q97.6 72.2 92.5 74.3L88 76.1Q84.3 77.6 84 81.6L83.6 86.5Q83.2 92 77.9 90.6L73.2 89.5Q69.3 88.5 66.7 91.6L63.6 95.3Q60 99.5 56.4 95.3L53.3 91.6Q50.7 88.5 46.8 89.5L42.1 90.6Q36.8 92 36.4 86.5L36 81.6Q35.7 77.6 32 76.1L27.5 74.3Q22.4 72.2 25.3 67.5L27.9 63.4Q30 60 27.9 56.6L25.3 52.5Q22.4 47.8 27.5 45.7L32 43.9Q35.7 42.4 36 38.4L36.4 33.5Q36.8 28 42.1 29.4L46.8 30.5Q50.7 31.5 53.3 28.4z" fill="#fbb9c8"/>
        <path d="M41.5 57q4.5-6.5 9 0M69.5 57q4.5-6.5 9 0" fill="none" stroke="#3a2a22" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M50.5 65.5Q60 67.5 69.5 65.5Q71 65.5 70.8 67.5C70 74 65.5 78 60 78S50 74 49.2 67.5Q49 65.5 50.5 65.5z" fill="#3a2a22"/>
        <path d="M54 74.5Q60 69.5 66 74.5Q63.5 78 60 78T54 74.5z" fill="#f0766c"/>
        <ellipse cx="38" cy="66" rx="5" ry="3.3" fill="#e8514f" opacity=".5"/><ellipse cx="82" cy="66" rx="5" ry="3.3" fill="#e8514f" opacity=".5"/>
        <path d="M40.5 45q3-6.5 9-9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".85"/>`,
    },
  ],
};
