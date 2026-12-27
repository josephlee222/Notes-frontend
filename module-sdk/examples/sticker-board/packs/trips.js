// Trips and transport.
export default {
  id: 'trips',
  name: { en: 'Trips', ja: 'おでかけ', 'zh-Hans': '出行', 'zh-Hant': '出遊' },
  icon: 'plane',
  stickers: [
    {
      id: 'plane',
      name: { en: 'Plane', ja: '飛行機', 'zh-Hans': '飞机', 'zh-Hant': '飛機' },
      art: `
        <g transform="rotate(-17 60 60)">
        <path d="M73 48 60 27H55L60 48z" fill="#dc8632" stroke="#dc8632" stroke-width="9" stroke-linejoin="round"/>
        <path d="M31 46 27 28H33L47 48z" fill="#f2a24b" stroke="#f2a24b" stroke-width="9" stroke-linejoin="round"/>
        <path d="M106 63C106 51 94.5 43 78 43H47C39 43 33 42 27 40.5 21 39 19 43 21 48 28 68 46 83 68 83H80C96 83 106 75 106 63z" fill="#5aa9e6"/>
        <path d="M106 63C106 75 96 83 80 83H68C54 83 42.2 77 33 67.5 54 76 86 78 106 63z" fill="#3b7fc4" opacity=".6"/>
        <path d="M91.5 48.5c6 2.5 10.3 6 12.3 10.5H92.5q-4 0-4-4v-4.5q0-3.5 3-2z" fill="#e4f3fd"/>
        <circle cx="78" cy="56" r="4" fill="#e4f3fd"/><circle cx="65" cy="56" r="4" fill="#e4f3fd"/><circle cx="52" cy="56" r="4" fill="#e4f3fd"/>
        <path d="M81.5 71.5L55.5 97Q53.5 98.5 51 98.5H43Q37 98.5 40 93L55 69Q57 66.5 60 66.5H78Q85.5 67 81.5 71.5z" fill="#f2a24b"/>
        <path d="M39 57H34L25 66H31z" fill="#f2a24b" stroke="#f2a24b" stroke-width="7" stroke-linejoin="round"/>
        </g>`,
    },
    {
      id: 'train',
      name: { en: 'Train', ja: '電車', 'zh-Hans': '火车', 'zh-Hant': '火車' },
      art: `
        <path d="M33 95.5H87M28 103.5H92" fill="none" stroke="#a86f45" stroke-width="5" stroke-linecap="round"/>
        <path d="M45 88 38.5 103.5M75 88 81.5 103.5" fill="none" stroke="#98a1ae" stroke-width="5.5" stroke-linecap="round"/>
        <rect x="33" y="78" width="54" height="14" rx="5" fill="#3f4f7a"/>
        <path d="M60 14C82 14 92 20 94 33L97 68Q98 85 82 85H38Q22 85 23 68L26 33C28 20 38 14 60 14z" fill="#5fae57"/>
        <path d="M94 33L97 68C97.7 79.3 92.7 85 82 85L38 85C32.4 85 28.4 83.5 25.9 80.4C60.4 83 92.2 71.8 94 33z" fill="#3f8a48" opacity=".6"/>
        <path d="M31.5 30q3-6 9-8" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>
        <rect x="48" y="19" width="24" height="7" rx="3.5" fill="#ffc83d"/>
        <rect x="34" y="31" width="52" height="26" rx="8" fill="#3f4f7a"/>
        <path d="M43 49l8-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5"/>
        <circle cx="35" cy="72" r="5.5" fill="#ffe08a"/><circle cx="85" cy="72" r="5.5" fill="#ffe08a"/>
        <circle cx="50" cy="67" r="4.2" fill="#3a2a22"/><circle cx="70" cy="67" r="4.2" fill="#3a2a22"/>
        <path d="M55 71.5q5 5.5 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>`,
    },
    {
      id: 'bicycle',
      name: { en: 'Bicycle', ja: '自転車', 'zh-Hans': '自行车', 'zh-Hant': '腳踏車' },
      art: `
        <path d="M35 76 46 38H72L85 76z" fill="#fff"/>
        <circle cx="35" cy="75.5" r="17.5" fill="#fff" stroke="#3f4f7a" stroke-width="7"/><circle cx="85" cy="75.5" r="17.5" fill="#fff" stroke="#3f4f7a" stroke-width="7"/>
        <path d="M20.5 67.5q2.5-5.5 7.5-7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".5"/>
        <path d="M80 36H102Q106.5 36 105.5 40.5L102.5 53Q101.5 57 97.5 57H88Q84 57 83 53z" fill="#b57d4e"/>
        <path d="M103.1 36.1C105.3 36.4 106.1 37.9 105.5 40.5L102.5 53C101.8 55.7 100.2 57 97.5 57L88 57C85.7 57 84.1 56 83.3 53.9C94.9 53.3 103.1 49.2 103.1 36.1z" fill="#7d4e30" opacity=".45"/>
        <path d="M84 43.5h17.5" fill="none" stroke="#f3dcbb" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M60 76 61 91" fill="none" stroke="#98a1ae" stroke-width="5" stroke-linecap="round"/>
        <path d="M56.5 92.5h9" fill="none" stroke="#7d4e30" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M35 75.5 50.5 51H76L60 76zM60 76 47 40" fill="none" stroke="#e8514f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M85 75.5 73 33Q71.5 27.5 66 27.5H61" fill="none" stroke="#e8514f" stroke-width="7" stroke-linecap="round"/>
        <path d="M52.5 50h14" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>
        <path d="M66 27.5H59" fill="none" stroke="#7d4e30" stroke-width="8.5" stroke-linecap="round"/>
        <path d="M30.5 38.5Q30.5 32.5 37 32.5H54Q60 32.5 60 36.5T53.5 41.5 46 44.5 37.5 45.5 30.5 38.5z" fill="#7d4e30"/>
        <path d="M37 36.5h9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".4"/>
        <circle cx="60" cy="76" r="6.5" fill="#ffc83d"/><circle cx="35" cy="75.5" r="4.5" fill="#c9ced6"/><circle cx="85" cy="75.5" r="4.5" fill="#c9ced6"/>`,
    },
    {
      id: 'car',
      name: { en: 'Car', ja: '車', 'zh-Hans': '汽车', 'zh-Hant': '汽車' },
      art: `
        <path d="M51 26v-3q0-3 3-3h6q3 0 3 3v3" fill="none" stroke="#7d4e30" stroke-width="4.5" stroke-linecap="round"/>
        <rect x="38" y="25" width="38" height="20" rx="5" fill="#a86f45"/>
        <path d="M46.5 25V44M67.5 25V44" fill="none" stroke="#f3dcbb" stroke-width="4"/>
        <path d="M20 88Q14 88 14 82V74C14 65 19 61 27 59.5L31 58.5C36 45 44 40 58 40 72 40 79 46 86 58L94 60C102 62 106 67 106 75V82Q106 88 100 88z" fill="#ffc83d"/>
        <path d="M103 65.3C105 67.8 106 71 106 75V82Q106 88 100 88H20Q14 88 14 82V78C45 83 88 81 103 65.3z" fill="#f7a62b" opacity=".65"/>
        <path d="M38 58C41 49 46 45.5 55 45.5V58zM62 45.5C70 46 74.5 50 79 58H62z" fill="#cfe9fa" stroke="#cfe9fa" stroke-width="2" stroke-linejoin="round"/>
        <path d="M23 69q2-4 8-5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".65"/>
        <path d="M63 67h7" fill="none" stroke="#dc8632" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="100.5" cy="73" rx="3.5" ry="5" fill="#fff3e2"/><ellipse cx="18" cy="77" rx="2.8" ry="4" fill="#e8514f"/>
        <circle cx="36" cy="87" r="12" fill="#3f4f7a"/><circle cx="84" cy="87" r="12" fill="#3f4f7a"/>
        <circle cx="36" cy="87" r="5" fill="#e6e9ee"/><circle cx="84" cy="87" r="5" fill="#e6e9ee"/>`,
    },
    {
      id: 'boat',
      name: { en: 'Sailing boat', ja: 'ヨット', 'zh-Hans': '帆船', 'zh-Hant': '帆船' },
      art: `
        <path d="M60 17V82" fill="none" stroke="#a86f45" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M52.5 32Q52.5 25.5 49 31C43 47 34 60 22 68.5Q17.5 74 24 74H48.5Q52.5 74 52.5 70z" fill="#ffc83d"/>
        <path d="M34.9 74L48.5 74C51.2 74 52.5 72.7 52.5 70L52.5 32C52.5 30.4 52.3 29.3 52 28.8C51.8 49.4 45.7 64 34.9 74z" fill="#f7a62b" opacity=".6"/>
        <path d="M68 23Q68 17 73 20.5C88 33 98 50 101 69Q101.5 74 96.5 74H72Q68 74 68 70z" fill="#e8514f"/>
        <path d="M90.8 41.1C95.9 49.6 99.4 59 101 69C101.3 72.3 99.8 74 96.5 74L74 74C85 69.2 91.8 59.2 90.8 41.1z" fill="#c93b45" opacity=".6"/>
        <path d="M75 34v17" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <path d="M19 80H101Q107 80 105.5 86C101.5 99 93 106 80 106H40C27 106 18.5 99 14.5 86Q13 80 19 80z" fill="#3f4f7a"/>
        <path d="M98.3 80L101 80C105 80 106.5 82 105.5 86C101.5 99 93 106 80 106L40 106C32.2 106 26 103.5 21.4 98.6C49.4 101.3 88.6 97.3 98.4 80z" fill="#2c3859" opacity=".65"/>
        <path d="M22 87.5q1.5 4.5 4.5 7.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>
        <circle cx="43" cy="91" r="4.8" fill="#fff3e2"/><circle cx="60" cy="91" r="4.8" fill="#fff3e2"/><circle cx="77" cy="91" r="4.8" fill="#fff3e2"/>`,
    },
    {
      id: 'balloon',
      name: { en: 'Hot air balloon', ja: '気球', 'zh-Hans': '热气球', 'zh-Hant': '熱氣球' },
      art: `
        <path d="M50 82 52 94M70 82 68 94" fill="none" stroke="#7d4e30" stroke-width="3.5"/>
        <path d="M60 14C81 14 95 28 95 46 95 63 80 73 72 84H48C40 73 25 63 25 46 25 28 39 14 60 14z" fill="#f7a8b8"/>
        <path d="M60 14C77 14 87 28 87 46 87 63 75 74 68 84H52C45 74 33 63 33 46 33 28 43 14 60 14z" fill="#fff3e2"/>
        <path d="M60 14C71 14 79 28 79 46 79 63 69 74 64 84H56C51 74 41 63 41 46 41 28 49 14 60 14z" fill="#f7a8b8"/>
        <path d="M85.4 23.3C91.5 29 95 37 95 46 95 63 80 73 72 84H48C44 78.5 38.3 73.3 33.5 67.3 62 74 88 56 85.4 23.3z" fill="#e4798f" opacity=".5"/>
        <path d="M32 38q3-9 10-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <path d="M49 94H71L69.5 102Q69 106 65 106H55Q51 106 50.5 102z" fill="#a86f45"/>
        <rect x="46.5" y="91" width="27" height="6" rx="3" fill="#7d4e30"/>
        <circle cx="51" cy="48" r="4" fill="#3a2a22"/><circle cx="69" cy="48" r="4" fill="#3a2a22"/>
        <path d="M55 53q5 6 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="46.5" cy="55.5" rx="4" ry="2.8" fill="#ee7f6d" opacity=".6"/><ellipse cx="73.5" cy="55.5" rx="4" ry="2.8" fill="#ee7f6d" opacity=".6"/>`,
    },
    {
      id: 'suitcase',
      name: { en: 'Suitcase', ja: 'スーツケース', 'zh-Hans': '行李箱', 'zh-Hant': '行李箱' },
      art: `
        <path d="M48 22H72V36H48z" fill="#fff"/>
        <path d="M46 38V22q0-5 5-5h18q5 0 5 5V38" fill="none" stroke="#98a1ae" stroke-width="6" stroke-linecap="round"/>
        <rect x="35" y="92" width="14" height="14" rx="5" fill="#3f4f7a"/><rect x="71" y="92" width="14" height="14" rx="5" fill="#3f4f7a"/>
        <rect x="26" y="33" width="68" height="66" rx="13" fill="#8fd3b6"/>
        <path d="M92.3 39.5A13 13 0 0 1 94 46V86A13 13 0 0 1 81 99H39A13 13 0 0 1 27.7 92.5C64 92 90 74 92.3 39.5z" fill="#58ab8c" opacity=".6"/>
        <path d="M43 47V86M60 47V86M77 47V86" fill="none" stroke="#58ab8c" stroke-width="5" stroke-linecap="round"/>
        <path d="M33 53q0-11 8-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>
        <path d="M74 27 80 43" fill="none" stroke="#dc8632" stroke-width="3" stroke-linecap="round"/>
        <g transform="rotate(-8 81 50)"><path d="M75 46 81 39.5 87 46V60Q87 63 84 63H78Q75 63 75 60z" fill="#ffc83d" stroke="#ffc83d" stroke-width="1" stroke-linejoin="round"/><circle cx="81" cy="47" r="2.2" fill="#dc8632"/></g>`,
    },
    {
      id: 'camera',
      name: { en: 'Camera', ja: 'カメラ', 'zh-Hans': '相机', 'zh-Hant': '相機' },
      art: `
        <rect x="23" y="27" width="16" height="14" rx="4" fill="#e8514f"/>
        <path d="M40 40l5-13q2-5 7-5h16q5 0 7 5l5 13z" fill="#7c62bd"/>
        <rect x="14" y="34" width="92" height="62" rx="13" fill="#a58be0"/>
        <path d="M104.3 40.5A13 13 0 0 1 106 47V83A13 13 0 0 1 93 96H27A13 13 0 0 1 15.7 89.5C60 90 98 76 104.3 40.5z" fill="#7c62bd" opacity=".6"/>
        <circle cx="60" cy="65" r="25" fill="#e6e9ee"/><circle cx="60" cy="65" r="18.5" fill="#3f4f7a"/><circle cx="60" cy="65" r="11" fill="#5aa9e6"/>
        <circle cx="55" cy="59" r="4.5" fill="#fff" opacity=".85"/>
        <rect x="86" y="42" width="12" height="8" rx="3" fill="#fff3e2"/>
        <path d="M22 54q0-11 9-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`,
    },
    {
      id: 'pin',
      name: { en: 'Map pin', ja: '地図ピン', 'zh-Hans': '地图标记', 'zh-Hant': '地圖標記' },
      art: `
        <path d="M60 14C80 14 94 28 94 47 94 71 72 88 63.5 103Q60 109 56.5 103C48 88 26 71 26 47 26 28 40 14 60 14z" fill="#e8514f"/>
        <path d="M84.5 23.4C90.5 29.3 94 37.5 94 47 94 71 72 88 63.5 103Q60 109 56.5 103C52.3 95.5 44.6 87.5 38.1 78.4 68 78 90 56 84.5 23.4z" fill="#c93b45" opacity=".6"/>
        <circle cx="60" cy="47" r="21" fill="#fff3e2"/>
        <path d="M33 43q2-13 12-18" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <circle cx="52" cy="46" r="4" fill="#3a2a22"/><circle cx="68" cy="46" r="4" fill="#3a2a22"/>
        <path d="M55.5 51q4.5 5.5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="46.5" cy="53" rx="3.5" ry="2.5" fill="#ee7f6d" opacity=".6"/><ellipse cx="73.5" cy="53" rx="3.5" ry="2.5" fill="#ee7f6d" opacity=".6"/>`,
    },
    {
      id: 'tent',
      name: { en: 'Tent', ja: 'テント', 'zh-Hans': '帐篷', 'zh-Hant': '帳篷' },
      art: `
        <path d="M53.5 17.5 62 32M66.5 17.5 58 32" fill="none" stroke="#7d4e30" stroke-width="6" stroke-linecap="round"/>
        <path d="M14 98Q14 91.5 22 91C46 89 74 89 98 91Q106 91.5 106 98.5Q106 105.5 98 105.5H22Q14 105.5 14 98z" fill="#6cbb5e"/>
        <path d="M105.5 95.3C105.8 96.2 106 97.3 106 98.5C106 103.2 103.3 105.5 98 105.5L22 105.5C16.7 105.5 14 103 14 98L14 97.4C43.9 102.7 77 102.8 105.5 95.3z" fill="#3f8a48" opacity=".5"/>
        <path d="M60 25C64 25 66.5 27.5 69 32L99.5 85Q105 96 93 96H27Q15 96 20.5 85L51 32C53.5 27.5 56 25 60 25z" fill="#f2a24b"/>
        <path d="M66.2 27.9C67.2 29 68.1 30.4 69 32L99.5 85C103.2 92.3 101 96 93 96L80.6 96C83.3 76.4 79.6 53.7 66.2 27.9z" fill="#dc8632" opacity=".6"/>
        <path d="M60 40C68 58 77 77 88 96H32C43 77 52 58 60 40z" fill="#fff3e2"/>
        <path d="M60 40C68 58 77 77 88 96H60z" fill="#f3dcbb"/>
        <path d="M60 44C62 64 68 82 76 96H44C52 82 58 64 60 44z" fill="#7d4e30"/>
        <path d="M32 77L42.5 58.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`,
    },
    {
      id: 'globe',
      name: { en: 'Globe', ja: '地球儀', 'zh-Hans': '地球仪', 'zh-Hant': '地球儀' },
      art: `
        <path d="M56 88V98" fill="none" stroke="#7d4e30" stroke-width="8"/>
        <path d="M70.3 17.2A36.5 36.5 0 1 1 41.6 83.5" fill="none" stroke="#a86f45" stroke-width="7" stroke-linecap="round"/>
        <path d="M36.5 106Q32 106 33 101C35 95 45 92.5 56 92.5S77 95 79 101Q80 106 75.5 106z" fill="#a86f45"/>
        <path d="M73.1 95.4C76.1 96.7 78.2 98.6 79 101C79.7 104.3 78.5 106 75.5 106L36.5 106C33.8 106 32.6 104.7 32.8 102.1C51.8 103.7 69.1 102.3 73.1 95.4z" fill="#7d4e30" opacity=".5"/>
        <circle cx="56" cy="50" r="30" fill="#5aa9e6"/>
        <path d="M50.8 20.5A30 30 0 0 0 27 42.2C31 44 33 50 38 51 41 52 40 57 45 59 47 57 45 53 48 51 52 49 50 45 54 42 60 38 60 30 56 28 52 26 54 22 50.8 20.5z" fill="#5fae57"/>
        <path d="M50 60C56 57 66 60 69 65 70 70 63 72 61 76 58 78 56 74 55 70 53 66 48 64 50 60z" fill="#5fae57"/>
        <path d="M83.2 37.3A30 30 0 0 1 85 57.8C78 57 72 50 74 44 75 39 80 40 83.2 37.3z" fill="#5fae57"/>
        <path d="M86 50A30 30 0 0 1 29 63C55 74 78 58 79 31A30 30 0 0 1 86 50z" fill="#2c3859" opacity=".2"/>
        <path d="M32 40q3-9 11-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <path d="M81.2 21.5Q87.5 26.5 91 34" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`,
    },
    {
      id: 'house',
      name: { en: 'House', ja: '家', 'zh-Hans': '房子', 'zh-Hant': '房子' },
      art: `
        <rect x="78" y="24" width="14" height="28" fill="#a86f45"/><rect x="76" y="20" width="18" height="7" rx="3" fill="#7d4e30"/>
        <path d="M26 52H94V98Q94 106 86 106H34Q26 106 26 98z" fill="#ffe3b3"/>
        <path d="M94 52V98Q94 106 86 106H34Q30 106 28 103.7C62 100 86 84 88 52z" fill="#f2a24b" opacity=".4"/>
        <path d="M60 20 101 55H19z" fill="#e8514f" stroke="#e8514f" stroke-width="10" stroke-linejoin="round"/>
        <path d="M77.6 28.5 104.3 51.2A5 5 0 0 1 101 60H34C62 58 78 46 77.6 28.5z" fill="#c93b45" opacity=".6"/>
        <path d="M50 106V84Q50 74 60 74T70 84V106z" fill="#3b7fc4"/><circle cx="65" cy="91" r="2.2" fill="#ffc83d"/>
        <rect x="31" y="70" width="14" height="15" rx="3" fill="#5aa9e6"/><rect x="75" y="70" width="14" height="15" rx="3" fill="#5aa9e6"/>
        <path d="M38 70v15M31 77.5h14M82 70v15M75 77.5h14" fill="none" stroke="#fff3e2" stroke-width="2.5"/>
        <circle cx="60" cy="43" r="7" fill="#fff3e2"/>
        <path d="M30 47 43 36" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>`,
    },
    {
      id: 'compass',
      name: { en: 'Compass', ja: 'コンパス', 'zh-Hans': '指南针', 'zh-Hant': '指南針' },
      art: `
        <circle cx="60" cy="22.5" r="6" fill="#fff" stroke="#dc8632" stroke-width="5"/>
        <circle cx="60" cy="66" r="40" fill="#ffc83d"/>
        <path d="M100 66A40 40 0 0 1 24 83.4C56 98 92 76 92.5 42.7A40 40 0 0 1 100 66z" fill="#f7a62b" opacity=".65"/>
        <circle cx="60" cy="66" r="30" fill="#fff3e2"/>
        <path d="M90 66A30 30 0 0 1 33 79C58 88 82 74 83.5 47.4A30 30 0 0 1 90 66z" fill="#f3dcbb" opacity=".7"/>
        <path d="M25.5 60q3-15 16-23" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>
        <path d="M60 42v4M60 86v4M36 66h4M80 66h4" fill="none" stroke="#98a1ae" stroke-width="5" stroke-linecap="round"/>
        <path d="M74 47 67.5 70 52.5 62z" fill="#e8514f" stroke="#e8514f" stroke-width="2" stroke-linejoin="round"/><path d="M46 85 52.5 62 67.5 70z" fill="#3f4f7a" stroke="#3f4f7a" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="60" cy="66" r="4" fill="#fff"/>`,
    },
    {
      id: 'island',
      name: { en: 'Island', ja: '南の島', 'zh-Hans': '小岛', 'zh-Hant': '小島' },
      art: `
        <path d="M14 94.5C14 86 34 81 60 81S106 86 106 94.5 86 106 60 106 14 103 14 94.5z" fill="#5aa9e6"/>
        <path d="M104.6 90.8C105.5 92 106 93.2 106 94.5C106 103 86 106 60 106C38.6 106 21.3 104 15.8 98.5C40.7 105.4 86.1 103.9 104.6 90.8z" fill="#3b7fc4" opacity=".5"/>
        <path d="M26 93C28 80 43 73 60 73S92 80 94 93C84 99 36 99 26 93z" fill="#ffe08a"/>
        <path d="M83.5 78.6C89.2 82 93 86.8 94 93C84 99 36 99 26 93L26.3 91.3C50.9 94.4 79.1 90.6 83.5 78.6z" fill="#f7a62b" opacity=".4"/>
        <path d="M51 83C58.5 69 61 56 59 42L69.5 41C73 56 71.5 69 67.5 83Q59 86 51 83z" fill="#a86f45"/>
        <path d="M66.3 41.3L69.5 41C73 56 71.5 69 67.5 83C64.8 84 62.1 84.5 59.5 84.5C65.8 69.2 67.6 56.6 66.3 41.3z" fill="#7d4e30" opacity=".45"/>
        <path d="M62.5 57h6M60.5 68h7" fill="none" stroke="#7d4e30" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M64 40C50 34 35 42 32.5 57Q32.5 61 36 59C43 53.5 49 53 55.5 56Q58 56.5 58 53.5C58.5 48 61 43 64 40z" fill="#3f8a48"/><path d="M64 40C78 34 93 42 95.5 57C95.5 59.7 94.3 60.3 92 59C85 53.5 79 53 72.5 56C70.8 56.3 70 55.5 70 53.5C69.5 48 67 43 64 40z" fill="#3f8a48"/>
        <path d="M64 40C57 24 40 17 26 26Q23.5 29 27 30C37 30 44 35 48.5 43Q50.5 45 52 42.5C55 39.5 60 38.5 64 40z" fill="#5fae57"/><path d="M64 40C71 24 88 17 102 26C103.7 28 103.3 29.3 101 30C91 30 84 35 79.5 43C78.2 44.3 77 44.2 76 42.5C73 39.5 68 38.5 64 40z" fill="#5fae57"/>
        <path d="M56 34Q47 26 37 25.5M72 34Q81 26 91 25.5" fill="none" stroke="#a5dc96" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="59" cy="44" r="4.8" fill="#7d4e30"/><circle cx="69" cy="44" r="4.8" fill="#7d4e30"/>
        <path d="M30 98.5h13M76 101h12" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".65"/>`,
    },
    {
      id: 'backpack',
      name: { en: 'Backpack', ja: 'リュック', 'zh-Hans': '背包', 'zh-Hant': '背包' },
      art: `
        <path d="M49 28V23q0-6 6-6h10q6 0 6 6v5" fill="none" stroke="#3f4f7a" stroke-width="6" stroke-linecap="round"/>
        <rect x="16" y="62" width="22" height="34" rx="9" fill="#3f4f7a"/><rect x="82" y="62" width="22" height="34" rx="9" fill="#3f4f7a"/>
        <path d="M60 25C84 25 94 38 94 58V92Q94 106 80 106H40Q26 106 26 92V58C26 38 36 25 60 25z" fill="#5aa9e6"/>
        <path d="M86 34C91.5 39.8 94 48 94 58V92Q94 106 80 106H40Q33 106 29.5 102.5C66 104 90 84 86 34z" fill="#3b7fc4" opacity=".6"/>
        <path d="M34 52q1-13 12-17" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>
        <rect x="37" y="71" width="46" height="28" rx="9" fill="#f2a24b"/>
        <path d="M83 82V90A9 9 0 0 1 74 99H46A9 9 0 0 1 38.2 94.5C60 96 78 92 83 82z" fill="#dc8632" opacity=".6"/>
        <path d="M44 80H76" fill="none" stroke="#fff3e2" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M68 80v6" fill="none" stroke="#fff3e2" stroke-width="4" stroke-linecap="round"/>
        <circle cx="50" cy="55" r="4" fill="#3a2a22"/><circle cx="70" cy="55" r="4" fill="#3a2a22"/>
        <path d="M55 60q5 6 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="42" cy="62" rx="4.5" ry="3" fill="#f7a8b8" opacity=".75"/><ellipse cx="78" cy="62" rx="4.5" ry="3" fill="#f7a8b8" opacity=".75"/>`,
    },
    {
      id: 'ticket',
      name: { en: 'Ticket', ja: 'チケット', 'zh-Hans': '门票', 'zh-Hant': '門票' },
      art: `
        <g transform="rotate(-14 60 60)">
          <path d="M25 34H65A8 8 0 0 0 81 34H95Q102 34 102 41V79Q102 86 95 86H81A8 8 0 0 0 65 86H25Q18 86 18 79V41Q18 34 25 34z" fill="#f7a8b8"/>
          <path d="M102 50V79Q102 86 95 86H81A8 8 0 0 0 65 86H25Q18 86 18 79V75C50 80 90 74 102 50z" fill="#e4798f" opacity=".5"/>
          <path d="M73 50v3M73 59v3M73 68v3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
          <path d="M43 47 46.5 55.1 55.4 56 48.7 61.9 50.6 70.5 43 66 35.4 70.5 37.3 61.9 30.6 56 39.5 55.1z" fill="#ffc83d" stroke="#ffc83d" stroke-width="4" stroke-linejoin="round"/>
          <path d="M84 50h9M84 60h9M84 70h9" fill="none" stroke="#c93b45" stroke-width="4" stroke-linecap="round" opacity=".6"/>
          <path d="M25 50V47q0-6 6-6h3" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
        </g>`,
    },
  ],
};
