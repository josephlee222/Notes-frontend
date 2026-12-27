// Plants and weather.
export default {
  id: 'outside',
  name: { en: 'Outside', ja: '自然', 'zh-Hans': '自然', 'zh-Hant': '自然' },
  icon: 'sun',
  stickers: [
    {
      id: 'sun',
      name: { en: 'Sun', ja: '太陽', 'zh-Hans': '太阳', 'zh-Hant': '太陽' },
      art: `
        <path d="M60 14v10M60 96v10M14 60h10M96 60h10M27.5 27.5l7 7M85.5 85.5l7 7M92.5 27.5l-7 7M34.5 85.5l-7 7" fill="none" stroke="#f7a62b" stroke-width="8" stroke-linecap="round"/>
        <circle cx="60" cy="60" r="29" fill="#ffc83d"/>
        <path d="M85.5 46.1C87.7 50.2 89 55 89 60C89 76 76 89 60 89C48.4 89 38.4 82.2 33.8 72.4C57.4 83.7 80 72.7 85.5 46.1z" fill="#f7a62b" opacity=".6"/>
        <path d="M40 51q4-9 12-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <circle cx="50" cy="60" r="4" fill="#3a2a22"/><circle cx="70" cy="60" r="4" fill="#3a2a22"/>
        <path d="M54 66q6 7 12 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="42" cy="68" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/><ellipse cx="78" cy="68" rx="4.5" ry="3" fill="#ee7f6d" opacity=".6"/>`,
    },
    {
      id: 'cloud',
      name: { en: 'Cloud', ja: '雲', 'zh-Hans': '云', 'zh-Hant': '雲' },
      art: `
        <path d="M34 90A20 20 0 0 1 29.1 50.6 25 25 0 0 1 78.2 46.8 22 22 0 1 1 84 90z" fill="#cbe5f8"/>
        <path d="M102.5 56A22 22 0 0 1 84 90H34A20 20 0 0 1 16.5 79.7C24 85 37 84 45 77 55 84 71 83 79 75 91 75 101 67 102.5 56z" fill="#8fc0e8" opacity=".6"/>
        <path d="M37 48q4-10 14-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>
        <circle cx="49" cy="64" r="4.5" fill="#3a2a22"/><circle cx="73" cy="64" r="4.5" fill="#3a2a22"/>
        <path d="M56 69q5 6 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="40" cy="72" rx="5.5" ry="3.5" fill="#ee7f6d" opacity=".55"/><ellipse cx="82" cy="72" rx="5.5" ry="3.5" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'rainbow',
      name: { en: 'Rainbow', ja: '虹', 'zh-Hans': '彩虹', 'zh-Hant': '彩虹' },
      art: `
        <path d="M47 92V69a13 13 0 0 1 26 0v23z" fill="#fff"/>
        <path d="M21.5 88V69a38.5 38.5 0 0 1 77 0v19" fill="none" stroke="#e8514f" stroke-width="7"/>
        <path d="M27.5 88V69a32.5 32.5 0 0 1 65 0v19" fill="none" stroke="#ffc83d" stroke-width="7"/>
        <path d="M33.5 88V69a26.5 26.5 0 0 1 53 0v19" fill="none" stroke="#5fae57" stroke-width="7"/>
        <path d="M39.5 88V69a20.5 20.5 0 0 1 41 0v19" fill="none" stroke="#5aa9e6" stroke-width="7"/>
        <path d="M45.5 88V69a14.5 14.5 0 0 1 29 0v19" fill="none" stroke="#a58be0" stroke-width="7"/>
        <path d="M43.5 98H23.5A9.5 9.5 0 0 1 23.5 79 10.5 10.5 0 0 1 43.7 76 11 11 0 0 1 43.5 98zM76.5 98H96.5A9.5 9.5 0 0 0 96.5 79 10.5 10.5 0 0 0 76.3 76 11 11 0 0 0 76.5 98z" fill="#dcedfa"/>
        <path d="M54.3 85.1A11 11 0 0 1 43.5 98H23.5A9.5 9.5 0 0 1 14.1 90.1C18 93 24 92 27 89 32 92 39 91 42 88 47 90 52 88 54.3 85.1zM105.9 86.9A9.5 9.5 0 0 1 96.5 98H76.5A11 11 0 0 1 65.9 89.8C70 93 76 92 79 88.5 84 92 91 91 94 88 98 90 103 90 105.9 86.9z" fill="#a3cbec" opacity=".6"/>`,
    },
    {
      id: 'moon',
      name: { en: 'Moon', ja: '月', 'zh-Hans': '月亮', 'zh-Hant': '月亮' },
      art: `
        <path d="M65.7 16.9A43.5 43.5 0 1 0 102.6 68.6 32 32 0 1 1 65.7 16.9z" fill="#ffdf7e" stroke="#ffdf7e" stroke-width="5" stroke-linejoin="round"/>
        <path d="M104.8 70.3A46 46 0 0 1 23.3 87.7C46 99 82 95 104.8 70.3z" fill="#f2b04a" opacity=".6"/>
        <path d="M23 51q4-13 14-20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
        <g transform="rotate(-6 42 71)"><path d="M28 68q4.5 5 9 0M48 68q4.5 5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M39 75.5q3.5 5 7 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="27.5" cy="76.5" rx="4.5" ry="3" fill="#ee7f6d" opacity=".55"/><ellipse cx="57.5" cy="76.5" rx="4.5" ry="3" fill="#ee7f6d" opacity=".55"/></g>`,
    },
    {
      id: 'star',
      name: { en: 'Shooting star', ja: '流れ星', 'zh-Hans': '流星', 'zh-Hant': '流星' },
      art: `
        <path d="M51.8 49.3A101 101 0 0 1 97.6 24" fill="none" stroke="#f58fae" stroke-width="9.3" stroke-linecap="round"/>
        <path d="M58.1 55.8A92 92 0 0 1 107.6 31.1" fill="none" stroke="#a58be0" stroke-width="9.3" stroke-linecap="round"/>
        <path d="M64.3 62.3A83 83 0 0 1 103.3 41.1" fill="none" stroke="#6cb6ec" stroke-width="9.3" stroke-linecap="round"/>
        <path d="M36.3 46.3Q41.6 35.6 50.3 43.9L52.3 45.8Q58.1 51.3 66 52.5L68.8 52.9Q80.7 54.6 75.5 65.4L74.2 68Q70.8 75.2 72.1 83.1L72.6 85.9Q74.6 97.7 62.7 96.1L59.9 95.7Q52 94.7 44.9 98.4L42.4 99.7Q31.8 105.3 29.6 93.4L29.1 90.7Q27.7 82.8 22 77.2L19.9 75.2Q11.4 66.9 21.9 61.2L24.4 59.8Q31.5 56 35 48.9z" fill="#ffc83d"/>
        <path d="M77.1 59.6C77.1 61.3 76.6 63.2 75.5 65.4L74.2 68C71.9 72.8 71.2 77.8 72.1 83.1L72.6 85.9C73.9 93.8 70.6 97.2 62.7 96.1L59.9 95.7C54.6 95 49.6 95.9 44.9 98.4L42.4 99.7C35.3 103.4 31.1 101.3 29.6 93.4L29.1 90.7L28.8 89.3C51.1 94.1 72.3 82.7 77.1 59.6z" fill="#f7a62b" opacity=".6"/>
        <path d="M27.5 61q5.5-.5 10.5-3.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".7"/>
        <circle cx="38" cy="73" r="4.2" fill="#3a2a22"/><circle cx="57" cy="73" r="4.2" fill="#3a2a22"/>
        <path d="M42.5 78q5 5.5 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="31.5" cy="81" rx="4.2" ry="2.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="63.5" cy="81" rx="4.2" ry="2.8" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'umbrella',
      name: { en: 'Umbrella', ja: '傘', 'zh-Hans': '雨伞', 'zh-Hant': '雨傘' },
      art: `
        <path d="M60 65V95a8 8 0 0 1-16 0M60 37v-7" fill="none" stroke="#ec9a3f" stroke-width="6" stroke-linecap="round"/>
        <path d="M14 71C14 48 35 34 60 34s46 14 46 37q-11.5-9-23 0-11.5-8-23 0-11.5-8-23 0-11.5-9-23 0z" fill="#a58be0"/>
        <path d="M60 34C46 43 38 55 37 71q11.5-8 23 0 11.5-8 23 0C82 55 74 43 60 34z" fill="#cdbdf3"/>
        <path d="M60 34c25 0 46 14 46 37q-11.5-9-23 0C82 55 74 43 60 34z" fill="#7c62bd" opacity=".5"/>
        <path d="M24.5 57q5-10 14-14" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <path d="M20 29c4.5 5.5 6 8 6 10.5a6 6 0 0 1-12 0c0-2.5 1.5-5 6-10.5zM40 14.5c4.5 5.5 6 8 6 10.5a6 6 0 0 1-12 0c0-2.5 1.5-5 6-10.5zM80 14.5c4.5 5.5 6 8 6 10.5a6 6 0 0 1-12 0c0-2.5 1.5-5 6-10.5zM100 29c4.5 5.5 6 8 6 10.5a6 6 0 0 1-12 0c0-2.5 1.5-5 6-10.5z" fill="#5aa9e6"/>`,
    },
    {
      id: 'snowman',
      name: { en: 'Snowman', ja: '雪だるま', 'zh-Hans': '雪人', 'zh-Hant': '雪人' },
      art: `
        <path d="M40 82 19 69M27.5 74l-2.5-12M80 82l21-13M92.5 74l2.5-12" fill="none" stroke="#a86f45" stroke-width="5.5" stroke-linecap="round"/>
        <path d="M35 81A25 25 0 0 1 85 81A25 25 0 0 1 35 81z" fill="#e4f0fa"/>
        <path d="M83.7 72.9C84.5 75.4 85 78.2 85 81C85 94.8 73.8 106 60 106C49.9 106 41.2 100 37.2 91.4C57.6 99.2 80.2 95.1 83.7 72.9z" fill="#a9c9e6" opacity=".65"/>
        <path d="M37.5 50A22.5 22.5 0 0 1 82.5 50A22.5 22.5 0 0 1 37.5 50z" fill="#e4f0fa"/>
        <path d="M81.6 43.6C82.2 45.6 82.5 47.8 82.5 50C82.5 62.4 72.4 72.5 60 72.5C52.1 72.5 45.1 68.4 41.1 62.2C58.9 68.8 78.1 64.3 81.6 43.6z" fill="#a9c9e6" opacity=".65"/>
        <path d="M68 71l9.5-2 4.5 18q-5.5 3.5-11 2.5z" fill="#c93b45"/>
        <path d="M42 66q18 10 36 0 3.5 3 1 8.5-19 9.5-38 0-2.5-5.5 1-8.5z" fill="#e8514f"/>
        <path d="M43 17.5q-.3-3.5 3-3.5h28q3.3 0 3 3.5L75 32H45z" fill="#3f4f7a"/>
        <path d="M44 24.5h32l-1 7.5H45z" fill="#e8514f"/>
        <path d="M37 33h46" fill="none" stroke="#3f4f7a" stroke-width="6.5" stroke-linecap="round"/>
        <path d="M49.5 19v2" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".45"/>
        <circle cx="49.5" cy="48" r="4" fill="#3a2a22"/><circle cx="70.5" cy="48" r="4" fill="#3a2a22"/>
        <path d="M58.5 50.5q2.5-1 4 0.3l6 3q1.5 1-.2 1.6l-7 1.2q-3 .3-4-2-.7-3 1.2-4.1z" fill="#f28a3b"/>
        <path d="M54.5 60.5q5 4.5 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="43.5" cy="56" rx="4.2" ry="2.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="76.5" cy="56" rx="4.2" ry="2.8" fill="#ee7f6d" opacity=".55"/>
        <circle cx="60" cy="85.5" r="3.2" fill="#3f4f7a"/><circle cx="60" cy="96" r="3.2" fill="#3f4f7a"/>
        <path d="M40.5 86q0-4 2-7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".95"/>`,
    },
    {
      id: 'cactus',
      name: { en: 'Cactus', ja: 'サボテン', 'zh-Hans': '仙人掌', 'zh-Hant': '仙人掌' },
      art: `
        <path d="M46 66H37q-10 0-10-10V48" fill="none" stroke="#5fae57" stroke-width="14" stroke-linecap="round"/>
        <path d="M74 60h9q10 0 10-10V42" fill="none" stroke="#4f9d50" stroke-width="14" stroke-linecap="round"/>
        <path d="M40 82V44a20 20 0 0 1 40 0v38z" fill="#5fae57"/>
        <path d="M72.3 28.2C77 31.8 80 37.6 80 44L80 82L58.8 82C73.8 70.5 79 52.5 72.3 28.2z" fill="#3f8a48" opacity=".45"/>
        <path d="M60 38v4M70 41v4M50 67.5v3.5M61 70v3M93 45v4M35.5 64.5v3" fill="none" stroke="#c4e8b4" stroke-width="3" stroke-linecap="round"/>
        <path d="M46.5 46q0-7 5-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>
        <path d="M24.5 53v-4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".4"/>
        <path d="M37 80h46l-3.5 21q-1 5-6 5H46.5q-5 0-6-5z" fill="#e58a5a"/>
        <path d="M79.9 80L83 80L79.5 101C78.8 104.3 76.8 106 73.5 106L46.5 106C43.2 106 41.2 104.3 40.5 101L40.1 98.4C58.8 101.6 78.5 97.6 79.9 80z" fill="#c4683f" opacity=".6"/>
        <path d="M34.5 79.5h51" fill="none" stroke="#f0a378" stroke-width="10.5" stroke-linecap="round"/>
        <g fill="#f7a8b8"><circle cx="60" cy="19.2" r="4.8"/><circle cx="65.5" cy="23.2" r="4.8"/><circle cx="63.4" cy="29.7" r="4.8"/><circle cx="56.6" cy="29.7" r="4.8"/><circle cx="54.5" cy="23.2" r="4.8"/></g><circle cx="60" cy="25" r="3.2" fill="#ffc83d"/>
        <circle cx="51.5" cy="54" r="4" fill="#3a2a22"/><circle cx="68.5" cy="54" r="4" fill="#3a2a22"/>
        <path d="M55.5 58.5q4.5 5.5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="45" cy="61" rx="3.8" ry="2.7" fill="#f79a8b" opacity=".85"/><ellipse cx="75" cy="61" rx="3.8" ry="2.7" fill="#f79a8b" opacity=".85"/>`,
    },
    {
      id: 'plant',
      name: { en: 'Potted plant', ja: '観葉植物', 'zh-Hans': '盆栽', 'zh-Hant': '盆栽' },
      art: `
        <path d="M60 72C47.3 79.5 24.2 72 15.9 58.9C12.3 53 13.9 49.3 20.8 48C36.1 45.4 57 57.5 60 72z" fill="#5fae57"/><path d="M60 72C63 57.5 83.9 45.4 99.2 48C106.1 49.3 107.7 53 104.1 58.9C95.8 72 72.7 79.5 60 72z" fill="#3f8a48"/>
        <path d="M60 72C43.2 71.5 25.4 50.5 25.3 32.8C25.4 24.8 29.2 22.2 36.7 25.1C53 31.8 65.9 56.2 60 72z" fill="#7cc46f"/><path d="M60 72C54.1 56.2 67 31.8 83.3 25.1C90.8 22.2 94.6 24.8 94.7 32.8C94.6 50.5 76.8 71.5 60 72z" fill="#4f9d50"/>
        <path d="M60 72C46 62 43 34 53 19C57.7 12.3 62.3 12.3 67 19C77 34 74 62 60 72z" fill="#6dba62"/>
        <path d="M60 54V32M46.6 52.1L37.6 38.8M73.4 52.1L82.4 38.8M34.4 60.6L25.3 56.5M85.6 60.6L94.7 56.5" fill="none" stroke="#c4e8b4" stroke-width="3.4" stroke-linecap="round" opacity=".75"/>
        <path d="M34 68H86L83 97Q82 106 73 106H47Q38 106 37 97z" fill="#5aa9e6"/>
        <path d="M80.5 68L86 68L83 97C82.3 103 79 106 73 106L47 106C41.5 106 38.2 103.5 37.2 98.4C65 101.1 81.4 92.4 80.5 68z" fill="#3b7fc4" opacity=".55"/>
        <path d="M34 68H86" fill="none" stroke="#8cc7f3" stroke-width="10" stroke-linecap="round"/>
        <circle cx="50" cy="84" r="4" fill="#3a2a22"/><circle cx="68" cy="84" r="4" fill="#3a2a22"/>
        <path d="M54.5 88.5q4.5 5.5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="42.5" cy="90.5" rx="4" ry="2.7" fill="#f7a8b8" opacity=".75"/><ellipse cx="75.5" cy="90.5" rx="4" ry="2.7" fill="#f7a8b8" opacity=".75"/>`,
    },
    {
      id: 'leaf',
      name: { en: 'Leaf', ja: '葉っぱ', 'zh-Hans': '叶子', 'zh-Hant': '葉子' },
      art: `
        <g transform="translate(64.1 60) rotate(210)"><path d="M0-20V-42" fill="none" stroke="#5fae57" stroke-width="6" stroke-linecap="round"/>
        <path d="M0-21.8C2.7-34.6 14.6-41 25.5-37.3 36.4-33.7 41-23.7 40-13.7Q39.6-10 35.9-10.5C28.2-11.4 20.9-12.7 14.6-15Q10.9-15.5 12.7-11.8C19.1-7.3 28.2-3.6 36.4-1.8Q40 0 39.1 3.6C37.8 10 35.5 14.6 32.8 18.2Q30.5 20.9 27.3 19.1C20.9 15.5 15.5 10 10.9 4.5Q7.3 1.8 8.2 6.4C11.8 14.6 18.2 20.9 24.6 25Q27.8 27.3 25 30C17.3 37.3 4.5 40 0 53.7z" fill="#5fae57"/><path transform="scale(-1 1)" d="M0-21.8C2.7-34.6 14.6-41 25.5-37.3 36.4-33.7 41-23.7 40-13.7Q39.6-10 35.9-10.5C28.2-11.4 20.9-12.7 14.6-15Q10.9-15.5 12.7-11.8C19.1-7.3 28.2-3.6 36.4-1.8Q40 0 39.1 3.6C37.8 10 35.5 14.6 32.8 18.2Q30.5 20.9 27.3 19.1C20.9 15.5 15.5 10 10.9 4.5Q7.3 1.8 8.2 6.4C11.8 14.6 18.2 20.9 24.6 25Q27.8 27.3 25 30C17.3 37.3 4.5 40 0 53.7z" fill="#3f8a48"/>
        <path d="M0-18V41M0-19Q15-32 28-28M0-6Q15-1 27 9M0 12Q8 20 15 26M0-19Q-15-32-28-28M0-6Q-15-1-27 9M0 12Q-8 20-15 26" fill="none" stroke="#9ad68c" stroke-width="2.8" stroke-linecap="round"/></g>`,
    },
    {
      id: 'sunflower',
      name: { en: 'Sunflower', ja: 'ひまわり', 'zh-Hans': '向日葵', 'zh-Hant': '向日葵' },
      art: `
        <path d="M60 70V103" fill="none" stroke="#3f8a48" stroke-width="6" stroke-linecap="round"/>
        <path d="M60 102C42 106 26 98 17.5 84.5Q15.5 80.5 20.5 80C40 77.5 55 86 60 102z" fill="#7cc46f"/>
        <path d="M60 102C78 106 94 98 102.5 84.5C103.8 81.8 102.8 80.3 99.5 80C80 77.5 65 86 60 102z" fill="#5fae57"/>
        <path d="M61.7 44.2C53.5 31.4 61.5 12.9 70.1 15.5C78.8 18 75.5 37.9 61.7 44.2zM64.5 46.1C64.6 30.8 81.3 19.6 87.2 26.4C93.1 33.2 79.6 48.2 64.5 46.1zM65.9 49.1C74.2 36.3 94.4 36 95.6 44.9C96.9 53.8 77.5 59.1 65.9 49.1zM65.5 52.5C79.3 46.2 96.5 56.8 92.7 65C89 73.1 69.8 67.1 65.5 52.5zM63.2 55C78.3 57.2 87 75.4 79.5 80.3C71.9 85.2 59 69.7 63.2 55zM60 56C71.5 66 69 86 60 86C51 86 48.5 66 60 56zM56.8 55C61 69.7 48.1 85.2 40.5 80.3C33 75.4 41.7 57.2 56.8 55zM54.5 52.5C50.2 67.1 31 73.1 27.3 65C23.5 56.8 40.7 46.2 54.5 52.5zM54.1 49.1C42.5 59.1 23.1 53.8 24.4 44.9C25.6 36 45.8 36.3 54.1 49.1zM55.5 46.1C40.4 48.2 26.9 33.2 32.8 26.4C38.7 19.6 55.4 30.8 55.5 46.1zM58.3 44.2C44.5 37.9 41.2 18 49.9 15.5C58.5 12.9 66.5 31.4 58.3 44.2z" fill="#f7a62b"/>
        <path d="M60 44C48.5 34 51 14 60 14C69 14 71.5 34 60 44zM63.2 45C59 30.3 71.9 14.8 79.5 19.7C87 24.6 78.3 42.8 63.2 45zM65.5 47.5C69.8 32.9 89 26.9 92.7 35C96.5 43.2 79.3 53.8 65.5 47.5zM65.9 50.9C77.5 40.9 96.9 46.2 95.6 55.1C94.4 64 74.2 63.7 65.9 50.9zM64.5 53.9C79.6 51.8 93.1 66.8 87.2 73.6C81.3 80.4 64.6 69.2 64.5 53.9zM61.7 55.8C75.5 62.1 78.8 82 70.1 84.5C61.5 87.1 53.5 68.6 61.7 55.8zM58.3 55.8C66.5 68.6 58.5 87.1 49.9 84.5C41.2 82 44.5 62.1 58.3 55.8zM55.5 53.9C55.4 69.2 38.7 80.4 32.8 73.6C26.9 66.8 40.4 51.8 55.5 53.9zM54.1 50.9C45.8 63.7 25.6 64 24.4 55.1C23.1 46.2 42.5 40.9 54.1 50.9zM54.5 47.5C40.7 53.8 23.5 43.2 27.3 35C31 26.9 50.2 32.9 54.5 47.5zM56.8 45C41.7 42.8 33 24.6 40.5 19.7C48.1 14.8 61 30.3 56.8 45z" fill="#ffc83d"/>
        <path d="M40 50A20 20 0 0 1 80 50A20 20 0 0 1 40 50z" fill="#a86f45"/>
        <path d="M76.4 38.6C78.7 41.8 80 45.7 80 50C80 61 71 70 60 70C53 70 46.8 66.4 43.2 60.9C59.4 72.2 79 60 76.4 38.6z" fill="#7d4e30" opacity=".6"/>
        <path d="M46 45q2-6 7.5-8.5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".5"/>
        <circle cx="52" cy="50.5" r="3.8" fill="#3a2a22"/><circle cx="68" cy="50.5" r="3.8" fill="#3a2a22"/>
        <path d="M56 55q4 5 8 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="46.5" cy="57" rx="3.4" ry="2.4" fill="#ee7f6d" opacity=".75"/><ellipse cx="73.5" cy="57" rx="3.4" ry="2.4" fill="#ee7f6d" opacity=".75"/>`,
    },
    {
      id: 'tulip',
      name: { en: 'Tulip', ja: 'チューリップ', 'zh-Hans': '郁金香', 'zh-Hant': '鬱金香' },
      art: `
        <path d="M60 60V103" fill="none" stroke="#3f8a48" stroke-width="6" stroke-linecap="round"/>
        <path d="M60 106C36 102 20 82 18 52 42 60 60 80 60 106z" fill="#7cc46f"/>
        <path d="M60 106C84 102 100 82 102 52 78 60 60 80 60 106z" fill="#5fae57"/>
        <path d="M36 18C26 42 33 64 60 67 87 64 94 42 84 18 72 22 66 26 60 34 54 26 48 22 36 18z" fill="#de5578"/>
        <path d="M60 14C79 28 83 54 60 67 37 54 41 28 60 14z" fill="#f78ba2"/>
        <path d="M71.3 26.4C79.3 40.2 77.3 57.3 60 67 53.1 63.1 48.6 58 46.3 52.5 61 53 71 43 71.3 26.4z" fill="#e4597c" opacity=".5"/>
        <path d="M50 42q0-8 4-13" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>`,
    },
    {
      id: 'mushroom',
      name: { en: 'Mushroom', ja: 'きのこ', 'zh-Hans': '蘑菇', 'zh-Hant': '蘑菇' },
      art: `
        <path d="M77 60C77 74 83 83 83 93Q83 106 71 106H49Q37 106 37 93C37 83 43 74 43 60z" fill="#fff0da"/>
        <path d="M77 60C77 74 83 83 83 93Q83 106 71 106H49Q37 106 37 93C60 100 73 88 70 60z" fill="#e8c79b" opacity=".6"/>
        <path d="M43 64h34l1 7q-18 7-36 0z" fill="#dcb98a" opacity=".7"/>
        <path d="M14 54C14 31 34 14 60 14S106 31 106 54Q106 64 95 65.5 60 69.5 25 65.5 14 64 14 54z" fill="#e8514f"/>
        <path d="M101.6 36.3C104.4 41.6 106 47.6 106 54Q106 64 95 65.5 60 69.5 25 65.5 14 64 14 54C48 62 86 57 101.6 36.3z" fill="#c93b45" opacity=".6"/>
        <circle cx="50" cy="34" r="8.5" fill="#fff3e2"/><circle cx="77" cy="37" r="6.5" fill="#fff3e2"/><circle cx="33" cy="51" r="5.5" fill="#fff3e2"/><circle cx="62" cy="55" r="5" fill="#fff3e2"/><circle cx="91" cy="52" r="5" fill="#fff3e2"/>
        <path d="M25 39q4-8 11-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <circle cx="51" cy="82" r="4" fill="#3a2a22"/><circle cx="69" cy="82" r="4" fill="#3a2a22"/>
        <path d="M55.5 87q4.5 5.5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="45" cy="89" rx="4" ry="2.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="75" cy="89" rx="4" ry="2.8" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'blossom',
      name: { en: 'Cherry blossom', ja: '桜', 'zh-Hans': '樱花', 'zh-Hant': '櫻花' },
      art: `
        <circle cx="60" cy="62" r="12" fill="#f9b0c2"/>
        <path d="M60 61C56.1 54.2 41.1 46.5 41.1 31.9C41.1 21.7 48.4 15.4 54.7 16.4C56.9 16.7 58.7 18.5 60 21.7C61.3 18.5 63.1 16.7 65.3 16.4C71.6 15.4 78.9 21.7 78.9 31.9C78.9 46.5 63.9 54.2 60 61zM61 61.7C66.2 55.9 68.9 39.2 82.8 34.7C92.5 31.6 100.7 36.6 101.7 42.9C102.1 45.1 101 47.3 98.3 49.5C101.8 49.8 104 50.9 105 52.9C107.9 58.6 104.2 67.5 94.5 70.7C80.6 75.2 68.6 63.3 61 61.7zM60.6 62.8C67.7 66 84.4 63.4 93 75.2C99 83.5 96.8 92.9 91.1 95.8C89.1 96.8 86.6 96.4 83.7 94.6C84.5 98 84.1 100.5 82.5 102C78 106.5 68.4 105.7 62.4 97.5C53.8 85.6 61.4 70.6 60.6 62.8zM59.4 62.8C58.6 70.6 66.2 85.6 57.6 97.5C51.6 105.7 42 106.5 37.5 102C35.9 100.5 35.5 98 36.3 94.6C33.4 96.4 30.9 96.8 28.9 95.8C23.2 92.9 21 83.5 27 75.2C35.6 63.4 52.3 66 59.4 62.8zM59 61.7C51.4 63.3 39.4 75.2 25.5 70.7C15.8 67.5 12.1 58.6 15 52.9C16 50.9 18.2 49.8 21.7 49.5C19 47.3 17.9 45.1 18.3 42.9C19.3 36.6 27.5 31.6 37.2 34.7C51.1 39.2 53.8 55.9 59 61.7z" fill="#fcc3d0"/>
        <path d="M78.9 32C78.8 46.5 63.9 54.2 60 61C56.1 54.2 41.2 46.5 41.1 32C51 44.7 69 44.7 78.9 32zM94.4 70.7C80.6 75.1 68.6 63.3 61 61.7C66.2 55.9 68.9 39.3 82.7 34.8C73.7 48.1 79.2 65.2 94.4 70.7zM62.3 97.4C53.9 85.6 61.4 70.6 60.6 62.8C67.7 66 84.3 63.5 92.9 75.2C77.4 70.7 62.9 81.3 62.3 97.4zM27.1 75.2C35.7 63.5 52.3 66 59.4 62.8C58.6 70.6 66.1 85.6 57.7 97.4C57.1 81.3 42.6 70.7 27.1 75.2zM37.3 34.8C51.1 39.3 53.8 55.9 59 61.7C51.4 63.3 39.4 75.1 25.6 70.7C40.8 65.2 46.3 48.1 37.3 34.8z" fill="#f391aa" opacity=".45"/>
        <path d="M60 62L60 42.5M60 62L78.5 56M60 62L71.5 77.8M60 62L48.5 77.8M60 62L41.5 56" fill="none" stroke="#d6547a" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="60" cy="42" r="3" fill="#d6547a"/><circle cx="79" cy="55.8" r="3" fill="#d6547a"/><circle cx="71.8" cy="78.2" r="3" fill="#d6547a"/><circle cx="48.2" cy="78.2" r="3" fill="#d6547a"/><circle cx="41" cy="55.8" r="3" fill="#d6547a"/>
        <circle cx="60" cy="62" r="7.5" fill="#ffc83d"/>
        <path d="M46.5 33q-.5-7 4.5-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>`,
    },
    {
      id: 'clover',
      name: { en: 'Four-leaf clover', ja: '四つ葉のクローバー', 'zh-Hans': '四叶草', 'zh-Hant': '幸運草' },
      art: `
        <path d="M60 55Q61 86 72 103" fill="none" stroke="#3f8a48" stroke-width="6" stroke-linecap="round"/>
        <path d="M60 55C61.1 46.3 61.7 33.1 63.5 22.3C66.2 8.3 87.2 13.8 84 31C101.1 27.8 106.7 48.8 92.7 51.5C81.9 53.3 68.7 53.9 60 55zM60 55C68.7 56.1 81.9 56.7 92.7 58.5C106.7 61.2 101.2 82.2 84 79C87.2 96.1 66.2 101.7 63.5 87.7C61.7 76.9 61.1 63.7 60 55zM60 55C58.9 63.7 58.3 76.9 56.5 87.7C53.8 101.7 32.8 96.2 36 79C18.9 82.2 13.3 61.2 27.3 58.5C38.1 56.7 51.3 56.1 60 55zM60 55C51.3 53.9 38.1 53.3 27.3 51.5C13.3 48.8 18.8 27.8 36 31C32.8 13.9 53.8 8.3 56.5 22.3C58.3 33.1 58.9 46.3 60 55z" fill="#5fae57"/>
        <path d="M60 55L84 31C101.1 27.8 106.7 48.8 92.7 51.5C81.9 53.3 68.7 53.9 60 55zM60 55L84 79C87.2 96.1 66.2 101.7 63.5 87.7C61.7 76.9 61.1 63.7 60 55zM60 55L36 79C18.9 82.2 13.3 61.2 27.3 58.5C38.1 56.7 51.3 56.1 60 55zM60 55L36 31C32.8 13.9 53.8 8.3 56.5 22.3C58.3 33.1 58.9 46.3 60 55z" fill="#3f8a48" opacity=".45"/>
        <path d="M64.9 50.1L76.3 38.7M64.9 59.9L76.3 71.3M55.1 59.9L43.7 71.3M55.1 50.1L43.7 38.7" fill="none" stroke="#a5dc96" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="60" cy="55" r="4" fill="#5fae57"/>
        <path d="M42 28q0-6 4.5-9" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>`,
    },
    {
      id: 'mountain',
      name: { en: 'Mountain', ja: '山', 'zh-Hans': '山', 'zh-Hant': '山' },
      art: `
        <path d="M54 94L74 52Q82 37 90 52L104 94z" fill="#93a7d8"/>
        <path d="M91 55.1L104 94L90.6 94C92.5 81.9 93.6 68.9 91 55.1z" fill="#4f6299" opacity=".4"/>
        <path d="M74 52Q82 37 90 52L96 69C92 72.5 89 71.5 87 67.5C84 73 79 73 76.5 67.5C74 71.5 70 71.5 67 66.5z" fill="#eaf3fb"/>
        <path d="M87.1 47.5C88.1 48.7 89 50.2 90 52L96 69C93.8 70.9 92 71.5 90.4 71C90.9 63.2 90.8 56 87.1 47.5z" fill="#a9c9e6" opacity=".6"/>
        <path d="M17 94L39 34Q48 15 57 34L83 94z" fill="#7189c4"/>
        <path d="M60.1 41.1L83 94L62.7 94C65.1 78.5 65.3 61.1 60.1 41.1z" fill="#4f6299" opacity=".5"/>
        <path d="M39 34Q48 15 57 34L66.5 56C62 61 58 60 55.5 55C52 62.5 44.5 62.5 41 55C38 60 34 60.5 30.2 56.8z" fill="#eaf3fb"/>
        <path d="M53.2 27.7C54.5 29.3 55.7 31.4 57 34L66.5 56C64.4 58.4 62.4 59.4 60.6 59.3C60.5 49.5 58.9 39.4 53.2 27.7z" fill="#a9c9e6" opacity=".6"/>
        <path d="M14 95Q14 88 23 86C44 80 76 80 97 86Q106 88 106 95.5Q106 103 98 103H22Q14 103 14 95z" fill="#6cbb5e"/>
        <path d="M105.3 91.6C105.8 92.8 106 94.1 106 95.5C106 100.5 103.3 103 98 103L22 103C16.7 103 14 100.3 14 95L14 94.4C43.8 100.6 76.9 100.8 105.3 91.6z" fill="#3f8a48" opacity=".5"/>
        <circle cx="38" cy="72" r="4" fill="#3a2a22"/><circle cx="56" cy="72" r="4" fill="#3a2a22"/>
        <path d="M42.5 76.5q4.5 5.5 9 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="31.5" cy="79" rx="3.8" ry="2.7" fill="#f7a8b8" opacity=".75"/><ellipse cx="62.5" cy="79" rx="3.8" ry="2.7" fill="#f7a8b8" opacity=".75"/>`,
    },
  ],
};
