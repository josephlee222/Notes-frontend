// Animals.
export default {
  id: 'animals',
  name: { en: 'Animals', ja: '動物', 'zh-Hans': '动物', 'zh-Hant': '動物' },
  icon: 'cat', // the sticker on its tab
  stickers: [
    {
      id: 'cat',
      name: { en: 'Cat', ja: 'ねこ', 'zh-Hans': '猫', 'zh-Hant': '貓' },
      art: `
        <path d="M25 50 22 22q0-5 5-3l20 11zM95 50l3-28q0-5-5-3L73 30z" fill="#f2a24b"/>
        <path d="M29.5 45 27.5 26.5Q27.5 24 30 25.2L43.5 33zM90.5 45 92.5 26.5Q92.5 24 90 25.2L76.5 33z" fill="#f7b9ac"/>
        <path d="M60 26c27 0 42 16 42 39S84 103 60 103 18 88 18 65s15-39 42-39z" fill="#f2a24b"/>
        <path d="M102 65.8C101.6 88.4 83.7 103 60 103C39.9 103 23.9 92.4 19.3 75.4C29.3 88.1 44.2 93 62 93C81.4 93 96.1 85.5 102 65.8z" fill="#dc8632" opacity=".55"/>
        <path d="M60 31v10M49 32l1.6 8M71 32l-1.6 8" fill="none" stroke="#c96f22" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="60" cy="80" rx="19" ry="14" fill="#fff3e2"/>
        <circle cx="41" cy="65" r="5.5" fill="#3a2a22"/><circle cx="79" cy="65" r="5.5" fill="#3a2a22"/>
        <circle cx="43" cy="63" r="1.8" fill="#fff"/><circle cx="81" cy="63" r="1.8" fill="#fff"/>
        <path d="M56 73h8q1 3-4 5-5-2-4-5z" fill="#e4746a"/>
        <path d="M60 78q-1 6-7 5M60 78q1 6 7 5" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="31" cy="76" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="89" cy="76" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/>
        <path d="M25.5 59q2.5-7 8-11.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>`,
    },
    {
      id: 'dog',
      name: { en: 'Dog', ja: 'いぬ', 'zh-Hans': '狗', 'zh-Hant': '狗' },
      art: `
        <path d="M60 24C85 24 98 41 98 65C98 90 82 105 60 105C38 105 22 90 22 65C22 41 35 24 60 24z" fill="#f6d9ae"/>
        <path d="M77 47C87 47 91 55 91 63C91 72 85 78 77 78C69 78 65 71 65 63C65 54 69 47 77 47z" fill="#c98a55"/>
        <path d="M98 65C98 90 82 105 60 105C44.6 105 32.1 97.7 26 84.7C32 90 46 95 60 95C80 95 94 85 98 65z" fill="#d9a566" opacity=".6"/>
        <path d="M45 26C33 15 14 27 14 53C14 70 18 84 27 84C36 84 38 70 38 58C38 44 40 34 45 26zM75 26C87 15 106 27 106 53C106 70 102 84 93 84C84 84 82 70 82 58C82 44 80 34 75 26z" fill="#a86f45"/>
        <path d="M14 53C14 70 18 84 27 84C36 84 38 70 38 58C35 70 31 74 26 73C19 72 15 64 14 53zM106 53C106 70 102 84 93 84C84 84 82 70 82 58C85 70 89 74 94 73C101 72 105 64 106 53z" fill="#7d4e30" opacity=".55"/>
        <ellipse cx="60" cy="83" rx="20" ry="14.5" fill="#fff"/>
        <path d="M55 88.5Q60 84 65 88.5V92q0 5.5-5 5.5t-5-5.5z" fill="#ee7f8d"/>
        <circle cx="45" cy="63" r="5.5" fill="#3a2a22"/><circle cx="75" cy="63" r="5.5" fill="#3a2a22"/>
        <circle cx="47" cy="61" r="1.8" fill="#fff"/><circle cx="77" cy="61" r="1.8" fill="#fff"/>
        <path d="M60 70C66 70 69 72 69 75C69 79 64 82 60 82C56 82 51 79 51 75C51 72 54 70 60 70z" fill="#3a2a22"/>
        <path d="M60 80v5M60 85q-2 5-9 3M60 85q2 5 9 3" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M21 49q1.5-11 9.5-16.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".45"/>`,
    },
    {
      id: 'rabbit',
      name: { en: 'Rabbit', ja: 'うさぎ', 'zh-Hans': '兔子', 'zh-Hant': '兔子' },
      art: `
        <path d="M33 64C24 46 22 14 36 14C49 14 55 38 54 60zM87 64C96 46 98 14 84 14C71 14 65 38 66 60L87 64z" fill="#fbdcdf"/>
        <path d="M38 56C32 44 30 22 37 22C44 22 48 40 48 54zM82 56C88 44 90 22 83 22C76 22 72 40 72 54L82 56z" fill="#f094a6"/>
        <path d="M60 50C84 50 100 62 100 79C100 96 83 106 60 106C37 106 20 96 20 79C20 62 36 50 60 50z" fill="#fbdcdf"/>
        <path d="M100 79C100 96 83 106 60 106C42.8 106 28.9 100.4 23 90.4C32 94 44 98 60 98C82 98 96 92 100 79z" fill="#eda5b3" opacity=".6"/>
        <ellipse cx="60" cy="87" rx="15" ry="10.5" fill="#fff"/>
        <circle cx="41" cy="78" r="5.5" fill="#3a2a22"/><circle cx="79" cy="78" r="5.5" fill="#3a2a22"/>
        <circle cx="43" cy="76" r="1.8" fill="#fff"/><circle cx="81" cy="76" r="1.8" fill="#fff"/>
        <path d="M55.5 81h9q1 3.5-4.5 5.5-5.5-2-4.5-5.5z" fill="#e4627c"/>
        <path d="M60 86q-1 6-7 5M60 86q1 6 7 5" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="32" cy="87" rx="5.5" ry="3.6" fill="#ee7f6d" opacity=".55"/><ellipse cx="88" cy="87" rx="5.5" ry="3.6" fill="#ee7f6d" opacity=".55"/>
        <path d="M28 71q4-7 11-10.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".75"/>`,
    },
    {
      id: 'bear',
      name: { en: 'Bear', ja: 'くま', 'zh-Hans': '熊', 'zh-Hant': '熊' },
      art: `
        <circle cx="31" cy="33" r="16" fill="#b67c4d"/><circle cx="89" cy="33" r="16" fill="#b67c4d"/>
        <circle cx="32" cy="34" r="8.5" fill="#f0c090"/><circle cx="88" cy="34" r="8.5" fill="#f0c090"/>
        <path d="M60 27C86 27 102 43 102 67C102 91 84 105 60 105C36 105 18 91 18 67C18 43 34 27 60 27z" fill="#b67c4d"/>
        <path d="M102 67C102 91 84 105 60 105C43.2 105 29.3 98.1 22.5 85.8C30 91 46 95 60 95C82 95 98 86 102 67z" fill="#7d4e30" opacity=".5"/>
        <path d="M31 49q5-9 13-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".45"/>
        <ellipse cx="60" cy="82" rx="21" ry="16" fill="#fff3e2"/>
        <circle cx="41" cy="66" r="5.5" fill="#3a2a22"/><circle cx="79" cy="66" r="5.5" fill="#3a2a22"/>
        <circle cx="43" cy="64" r="1.8" fill="#fff"/><circle cx="81" cy="64" r="1.8" fill="#fff"/>
        <ellipse cx="60" cy="76" rx="7.5" ry="5.5" fill="#3a2a22"/><ellipse cx="57.5" cy="74" rx="2.2" ry="1.4" fill="#fff" opacity=".7"/>
        <path d="M60 81v4M60 85q-2 5-8 3M60 85q2 5 8 3" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="30" cy="78" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="90" cy="78" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'fox',
      name: { en: 'Fox', ja: 'きつね', 'zh-Hans': '狐狸', 'zh-Hant': '狐狸' },
      art: `
        <path d="M20 60C16 44 16 30 19 19Q21 13 27 17C37 23 46 30 53 40zM100 60C104 44 104 30 101 19Q99 13 93 17C83 23 74 30 67 40L100 60z" fill="#ef7d3c"/>
        <path d="M26 48C23 39 23 32 25 26C32 30 38 35 43 41zM94 48C97 39 97 32 95 26C88 30 82 35 77 41L94 48z" fill="#6b3a26"/>
        <path d="M60 34C78 34 90 40 96 52C99 58 104 62 106 69C98 90 78 105 60 105C42 105 22 90 14 69C16 62 21 58 24 52C30 40 42 34 60 34z" fill="#ef7d3c"/>
        <path d="M60 90C70 74 88 68 106 69C98 90 78 105 60 105C42 105 22 90 14 69C32 68 50 74 60 90z" fill="#fff3e2"/>
        <path d="M106 69C98 90 78 105 60 105C46.5 105 31.9 96.6 22 83.5C36 93 48 99 60 99C76 99 93 91 106 69z" fill="#e0b98c" opacity=".55"/>
        <circle cx="42" cy="66" r="5.5" fill="#3a2a22"/><circle cx="78" cy="66" r="5.5" fill="#3a2a22"/>
        <circle cx="44" cy="64" r="1.8" fill="#fff"/><circle cx="80" cy="64" r="1.8" fill="#fff"/>
        <ellipse cx="60" cy="87" rx="6.5" ry="5" fill="#3a2a22"/>
        <path d="M54 95q6 5 12 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="30" cy="78" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/><ellipse cx="90" cy="78" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/>
        <path d="M33 53q4-7 11.5-10" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>`,
    },
    {
      id: 'panda',
      name: { en: 'Panda', ja: 'パンダ', 'zh-Hans': '熊猫', 'zh-Hant': '熊貓' },
      art: `
        <circle cx="30" cy="32" r="15.5" fill="#454350"/><circle cx="90" cy="32" r="15.5" fill="#454350"/>
        <path d="M60 26C87 26 103 42 103 66C103 90 84 105 60 105C36 105 17 90 17 66C17 42 33 26 60 26z" fill="#f7f8fb"/>
        <path d="M103 66C103 90 84 105 60 105C43.2 105 28.8 97.7 21.8 85C30 91 46 95 60 95C82 95 98 86 103 66z" fill="#b9c1d0" opacity=".6"/>
        <path d="M47 54C54 57 54 66 50 73C46 80 36 82 31 77C27 72 29 64 34 59C38 55 43 52 47 54zM73 54C66 57 66 66 70 73C74 80 84 82 89 77C93 72 91 64 86 59C82 55 77 52 73 54z" fill="#454350"/>
        <circle cx="42" cy="67" r="5.5" fill="#1f1820"/><circle cx="78" cy="67" r="5.5" fill="#1f1820"/>
        <circle cx="44" cy="65" r="2.2" fill="#fff"/><circle cx="80" cy="65" r="2.2" fill="#fff"/>
        <ellipse cx="60" cy="78" rx="6" ry="4.2" fill="#3a2a22"/>
        <path d="M60 82q-1 6-7 5M60 82q1 6 7 5" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="32" cy="86" rx="5.5" ry="3.5" fill="#ee7f6d" opacity=".55"/><ellipse cx="88" cy="86" rx="5.5" ry="3.5" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'frog',
      name: { en: 'Frog', ja: 'かえる', 'zh-Hans': '青蛙', 'zh-Hant': '青蛙' },
      art: `
        <circle cx="35" cy="37" r="17" fill="#6cbb5e"/><circle cx="85" cy="37" r="17" fill="#6cbb5e"/>
        <path d="M60 38C90 38 106 50 106 69C106 90 86 101 60 101C34 101 14 90 14 69C14 50 30 38 60 38z" fill="#6cbb5e"/>
        <path d="M106 69C106 90 86 101 60 101C40.5 101 24.4 94.8 17.5 82.9C26 90 42 92 60 92C84 92 101 86 106 69z" fill="#3f8a48" opacity=".55"/>
        <circle cx="35" cy="37" r="11" fill="#fff"/><circle cx="85" cy="37" r="11" fill="#fff"/>
        <circle cx="37" cy="38" r="6.5" fill="#3a2a22"/><circle cx="83" cy="38" r="6.5" fill="#3a2a22"/><circle cx="39.5" cy="35.5" r="2.2" fill="#fff"/><circle cx="85.5" cy="35.5" r="2.2" fill="#fff"/>
        <path d="M55 60h.1M65 60h.1" fill="none" stroke="#3f8a48" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M36 69q24 19 48 0" fill="none" stroke="#3a2a22" stroke-width="3.2" stroke-linecap="round"/>
        <ellipse cx="25" cy="72" rx="7" ry="4.5" fill="#f79a8b" opacity=".85"/><ellipse cx="95" cy="72" rx="7" ry="4.5" fill="#f79a8b" opacity=".85"/>
        <path d="M21.5 61q4-6 11-8.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>`,
    },
    {
      id: 'penguin',
      name: { en: 'Penguin', ja: 'ペンギン', 'zh-Hans': '企鹅', 'zh-Hant': '企鵝' },
      art: `
        <path d="M29 46C20 54 14 66 14 76C14 83 20 83 25 78L34 68zM91 46C100 54 106 66 106 76C106 83 100 83 95 78L86 68L91 46z" fill="#2c3859"/>
        <ellipse cx="45" cy="101" rx="12" ry="5.5" fill="#f2a24b"/><ellipse cx="75" cy="101" rx="12" ry="5.5" fill="#f2a24b"/>
        <path d="M60 14C84 14 95 34 95 60C95 87 82 102 60 102C38 102 25 87 25 60C25 34 36 14 60 14z" fill="#46588a"/>
        <path d="M93.7 45.2C94.6 49.8 95 54.8 95 60C95 87 82 102 60 102C46.8 102 36.8 96.6 31 86.4C46 97 78 97 86 68C89 58 91 50 93.7 45.2z" fill="#2c3859" opacity=".6"/>
        <path d="M60 38C66 28 85 30 85 47C85 54 82 57 82 66C82 84 76 96 60 96C44 96 38 84 38 66C38 57 35 54 35 47C35 30 54 28 60 38z" fill="#fff"/>
        <path d="M82 66C82 84 76 96 60 96C48.8 96 42.5 90.1 39.7 80.4C50 92 74 92 82 66z" fill="#c9ced6" opacity=".55"/>
        <path d="M36 34q4-9 11-12" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".5"/>
        <circle cx="47" cy="48" r="5" fill="#3a2a22"/><circle cx="73" cy="48" r="5" fill="#3a2a22"/>
        <circle cx="49" cy="46" r="1.8" fill="#fff"/><circle cx="75" cy="46" r="1.8" fill="#fff"/>
        <path d="M60 50C66 50 70 53 69 55C67 59 63 61 60 61C57 61 53 59 51 55C50 53 54 50 60 50z" fill="#f2a24b"/>
        <ellipse cx="43" cy="58" rx="4.8" ry="3.2" fill="#ee7f6d" opacity=".55"/><ellipse cx="77" cy="58" rx="4.8" ry="3.2" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'owl',
      name: { en: 'Owl', ja: 'ふくろう', 'zh-Hans': '猫头鹰', 'zh-Hant': '貓頭鷹' },
      art: `
        <ellipse cx="47" cy="101" rx="10" ry="5" fill="#f2a24b"/><ellipse cx="73" cy="101" rx="10" ry="5" fill="#f2a24b"/>
        <path d="M60 25C72 25 81 21 89 15Q95 11 96 19C97 30 100 44 100 62C100 86 82 101 60 101C38 101 20 86 20 62C20 44 23 30 24 19Q25 11 31 15C39 21 48 25 60 25z" fill="#a58be0"/>
        <ellipse cx="60" cy="78" rx="24" ry="19" fill="#e9e0fb"/>
        <path d="M45 75q4 5 8 0M56 75q4 5 8 0M67 75q4 5 8 0M50.5 84q4 5 8 0M61.5 84q4 5 8 0" fill="none" stroke="#a58be0" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M100 62C100 86 82 101 60 101C44.6 101 31.2 93.7 24.5 81C34 91 46 94 60 94C82 94 95 84 100 62z" fill="#5f479f" opacity=".4"/>
        <path d="M99.9 57.8C100 59.1 100 60.6 100 62C100 74.5 95.1 84.5 87.4 91.3C78 92 72 62 99.9 57.8zM20.1 57.8C20 59.1 20 60.6 20 62C20 74.5 24.9 84.5 32.6 91.3C42 92 48 62 20.1 57.8z" fill="#7c62bd"/>
        <circle cx="42" cy="48" r="18" fill="#fff"/><circle cx="78" cy="48" r="18" fill="#fff"/>
        <circle cx="44" cy="49" r="8.5" fill="#3a2a22"/><circle cx="76" cy="49" r="8.5" fill="#3a2a22"/><circle cx="47" cy="46" r="2.8" fill="#fff"/><circle cx="79" cy="46" r="2.8" fill="#fff"/>
        <path d="M54 57Q60 52 66 57Q65 65 60 68Q55 65 54 57z" fill="#f7a62b"/>`,
    },
    {
      id: 'hedgehog',
      name: { en: 'Hedgehog', ja: 'はりねずみ', 'zh-Hans': '刺猬', 'zh-Hant': '刺蝟' },
      art: `
        <path d="M33.6 45.2L30 36.5L39.3 38.4L38.1 29.1L46.5 33.3L47.9 24L54.9 30.3L58.6 21.6L63.7 29.5L69.6 22.2L72.4 31.2L80 25.6L80.4 35L89.2 31.7L87.1 40.9L96.5 39.9L92.1 48.2L101.3 49.8L94.9 56.7L103.4 60.6L95.4 65.5L102.6 71.6L93.6 74.2L98.9 81.9L89.5 82.1L92.7 91L83.5 88.7L50 88z" fill="#7d4e30" stroke="#7d4e30" stroke-width="5" stroke-linejoin="round"/>
        <ellipse cx="41" cy="96" rx="9" ry="5" fill="#dcae7d"/><ellipse cx="74" cy="96" rx="9" ry="5" fill="#dcae7d"/>
        <path d="M48 47.8L47.7 39.3L54.2 44.8L56.8 36.7L61.1 44L66.2 37.2L67.9 45.5L74.9 40.7L73.8 49.2L82 46.9L78.2 54.5L86.7 55L80.6 61L88.5 64.3L80.8 67.9L87.2 73.6L78.7 74.5L82.9 82L74.6 80.1L66 82L52 66z" fill="#a86f45" stroke="#a86f45" stroke-width="4" stroke-linejoin="round"/>
        <path d="M50 36C36 40 30 54 22 64C16 69 14 73 16 77C21 88 36 95 54 95L74 95C82 95 87 91 88 86C68 86 52 68 50 36z" fill="#fbe3c0"/>
        <path d="M21.5 84.5C28.7 91.1 40.5 95 54 95L74 95C82 95 87 91 88 86C72 91 40 92 21.5 84.5z" fill="#dcae7d" opacity=".6"/>
        <circle cx="51" cy="51" r="7.5" fill="#dcae7d"/><circle cx="50" cy="52" r="4" fill="#f0a09a"/>
        <circle cx="19" cy="72" r="5.5" fill="#3a2a22"/>
        <circle cx="37" cy="67" r="5" fill="#3a2a22"/><circle cx="35.5" cy="65" r="1.8" fill="#fff"/>
        <path d="M27 80q5 4 10 1" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="47" cy="76" rx="6" ry="3.8" fill="#ee7f6d" opacity=".55"/>`,
    },
    {
      id: 'whale',
      name: { en: 'Whale', ja: 'くじら', 'zh-Hans': '鲸鱼', 'zh-Hant': '鯨魚' },
      art: `
        <path d="M44 32C44 23 38 17 30 20M44 32C44 23 50 17 58 20" fill="none" stroke="#9fd6f5" stroke-width="6" stroke-linecap="round"/>
        <path d="M14 68C14 48 30 38 48 38C67 38 73 55 81 54C86 53 87 49 86 46C76 45 71 38 71 29C79 27 86 30 90 36C94 30 99 27 106 29C106 38 102 45 95 47C99 64 95 81 86 90C76 98 62 101 48 101C28 101 14 88 14 68z" fill="#5aa9e6"/>
        <path d="M94.8 73.7C93.1 80.3 90 86 86 90C76 98 62 101 48 101C31 101 18.3 91.6 14.9 76.5C26 83 46 85 60 79C72 74 82 72 94.8 73.7z" fill="#e8f5fd"/>
        <path d="M96 52.1C98.1 67.3 94.1 81.9 86 90C76 98 62 101 48 101C36 101 26.2 96.3 20.2 88.3C46 95 84 96 96 52.1z" fill="#3b7fc4" opacity=".3"/>
        <path d="M36 86v7M49 87v7M62 85v7" fill="none" stroke="#a3cce8" stroke-width="3" stroke-linecap="round"/>
        <path d="M24 56q6-9 16-11" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".55"/>
        <circle cx="34" cy="67" r="5" fill="#3a2a22"/><circle cx="32.5" cy="65" r="1.8" fill="#fff"/>
        <ellipse cx="45" cy="74" rx="5.5" ry="3.5" fill="#f79bb0" opacity=".85"/>`,
    },
    {
      id: 'octopus',
      name: { en: 'Octopus', ja: 'たこ', 'zh-Hans': '章鱼', 'zh-Hant': '章魚' },
      art: `
        <path d="M45 72C45 86 41 95 32 98M75 72C75 86 79 95 88 98" fill="none" stroke="#d9584f" stroke-width="12.5" stroke-linecap="round"/>
        <path d="M31 62C31 76 28 83 20.5 83M89 62C89 76 92 83 99.5 83" fill="none" stroke="#f27d72" stroke-width="12.5" stroke-linecap="round"/>
        <path d="M55 72C55 86 54 94 50 99.5M65 72C65 86 66 94 70 99.5" fill="none" stroke="#f27d72" stroke-width="12.5" stroke-linecap="round"/>
        <path d="M60 14C83 14 97 30 97 49C97 62 90 71 82 75Q72 78 60 78Q48 78 38 75C30 71 23 62 23 49C23 30 37 14 60 14z" fill="#f27d72"/>
        <path d="M97 49C97 62 90 71 82 75Q72 78 60 78Q48 78 38 75C34.8 73.4 31.8 71 29.3 67.9C30 68 44 70 60 70C78 70 92 64 97 49z" fill="#d9584f" opacity=".5"/>
        <path d="M34 40q5-12 15-16" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>
        <circle cx="46" cy="53" r="5.5" fill="#3a2a22"/><circle cx="74" cy="53" r="5.5" fill="#3a2a22"/>
        <circle cx="48" cy="51" r="1.8" fill="#fff"/><circle cx="76" cy="51" r="1.8" fill="#fff"/>
        <path d="M55 59q5 6 10 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="36" cy="60" rx="5.6" ry="3.6" fill="#d9464f" opacity=".5"/><ellipse cx="83" cy="60" rx="5.6" ry="3.6" fill="#d9464f" opacity=".5"/>`,
    },
    {
      id: 'turtle',
      name: { en: 'Turtle', ja: 'かめ', 'zh-Hans': '乌龟', 'zh-Hant': '烏龜' },
      art: `
        <path d="M25 85L18.5 90.5" fill="none" stroke="#7fcf9f" stroke-width="8.5" stroke-linecap="round"/>
        <path d="M62 90C76 86 71 72 71 54C71 40 78 32 88.5 32S106 40 106 53C106 65 100 71 94 73C91 86 80 94 62 92z" fill="#7fcf9f"/>
        <path d="M103.4 64.9C101 69.3 97.5 71.8 94 73C91 86 80 94 62 92L62 90C67.4 88.5 70 85.4 71.1 81.2C85 72.1 95.9 71.9 103.4 64.9z" fill="#58ab8c" opacity=".6"/>
        <path d="M30 80H70V93H30z" fill="#f6dcae"/>
        <path d="M34 84V90M66 84V90" fill="none" stroke="#7fcf9f" stroke-width="17" stroke-linecap="round"/>
        <path d="M16 79C13 48 26 23 49.5 23S86 48 83 79z" fill="#e8a04c"/>
        <path d="M67.1 28.8C79.2 38 85.1 57 83 79L25.9 79C58.7 72.5 72.1 53.9 67.1 28.8z" fill="#b9691f" opacity=".38"/>
        <ellipse cx="49.5" cy="56" rx="11" ry="10" fill="#c4742a"/>
        <ellipse cx="49.5" cy="32.5" rx="7.5" ry="4.6" fill="#c4742a"/>
        <ellipse cx="29.5" cy="64" rx="5.2" ry="6.8" fill="#c4742a"/><ellipse cx="69.5" cy="64" rx="5.2" ry="6.8" fill="#c4742a"/>
        <path d="M25.5 48q2.5-9 9-14.5" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" opacity=".6"/>
        <path d="M21 78.5Q49.5 84 78 78.5" fill="none" stroke="#f9d08f" stroke-width="9.5" stroke-linecap="round"/>
        <circle cx="94" cy="50" r="5.3" fill="#3a2a22"/><circle cx="95.8" cy="48" r="1.8" fill="#fff"/>
        <path d="M94.5 60.5q4.5 1.5 7-3" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="89" cy="60.5" rx="4" ry="2.9" fill="#f79a8b" opacity=".9"/>`,
    },
    {
      id: 'butterfly',
      name: { en: 'Butterfly', ja: 'ちょうちょ', 'zh-Hans': '蝴蝶', 'zh-Hant': '蝴蝶' },
      art: `
        <path d="M60 62C42 62 24 68 24 83C24 95 33 103 42 100C53 96 60 80 60 62zM60 62C78 62 96 68 96 83C96 95 87 103 78 100C67 96 60 80 60 62z" fill="#a58be0"/>
        <path d="M54 67C42 68 33 74 33 83C33 90 38 93 43 91C49 88 53 78 54 67zM66 67C78 68 87 74 87 83C87 90 82 93 77 91C71 88 67 78 66 67z" fill="#d3c4f4"/>
        <path d="M60 60C52 38 38 18 23 18C12 18 13 37 17 49C22 63 42 67 60 63zM60 60C68 38 82 18 97 18C108 18 107 37 103 49C98 63 78 67 60 63L60 60z" fill="#f58fae"/>
        <path d="M16.9 21.2C12.7 27.1 14 40 17 49C21.8 62.3 40 66.6 57.3 63.5C42 62 21 60 16.9 21.2zM103.1 21.2C107.3 27.1 106 40 103 49C98.2 62.3 80 66.6 62.7 63.5C78 62 99 60 103.1 21.2z" fill="#d95f86" opacity=".55"/>
        <path d="M54 56C47 40 36 27 26 27C20 27 21 38 24 46C28 55 41 58 54 56zM66 56C73 40 84 27 94 27C100 27 99 38 96 46C92 55 79 58 66 56z" fill="#fcc7d3"/>
        <circle cx="31" cy="38" r="5" fill="#fff"/><circle cx="89" cy="38" r="5" fill="#fff"/>
        <path d="M60 46C58 34 54 26 48 22M60 46C62 34 66 26 72 22" fill="none" stroke="#5b4337" stroke-width="4.5" stroke-linecap="round"/>
        <circle cx="47" cy="21" r="4" fill="#5b4337"/><circle cx="73" cy="21" r="4" fill="#5b4337"/>
        <path d="M60 48v38" fill="none" stroke="#5b4337" stroke-width="11" stroke-linecap="round"/>
        <path d="M58 49v9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>`,
    },
    {
      id: 'bee',
      name: { en: 'Bee', ja: 'みつばち', 'zh-Hans': '蜜蜂', 'zh-Hant': '蜜蜂' },
      art: `
        <path d="M94 62L105 68Q107 70 105 72L94 78z" fill="#3a2a22"/>
        <path d="M31 46C30 36 26 31 19 31M43 42C43 33 41 27 35 24" fill="none" stroke="#3a2a22" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="57" cy="70" rx="41" ry="29" fill="#ffc83d"/>
        <path d="M98 70A41 29 0 0 1 21 84C40 94 82 92 94 58A41 29 0 0 1 98 70z" fill="#f0902b" opacity=".45"/>
        <path d="M60 41.1A41 29 0 0 1 70 42.5Q77 70 70 97.5A41 29 0 0 1 60 98.9Q67 70 60 41.1z" fill="#5b4033"/><path d="M79 45.5A41 29 0 0 1 88 51Q92 70 88 89A41 29 0 0 1 79 94.5Q83 70 79 45.5z" fill="#5b4033"/>
        <path d="M63 51Q59 51 56 46C48 35 44 19 54 15C65 12 71 32 69 46Q68 51 63 51z" fill="#c6e5f7"/>
        <path d="M68 53Q64 51 66 46C70 34 81 19 91 22C101 26 90 43 75 51Q71 54 68 53z" fill="#aed8f2"/>
        <path d="M23.5 59q3-5 8-7.5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/>
        <circle cx="32" cy="69" r="5" fill="#3a2a22"/><circle cx="50" cy="69" r="5" fill="#3a2a22"/><circle cx="33.8" cy="67" r="1.8" fill="#fff"/><circle cx="51.8" cy="67" r="1.8" fill="#fff"/>
        <path d="M37 75q4 5 8 0" fill="none" stroke="#3a2a22" stroke-width="2.6" stroke-linecap="round"/>
        <ellipse cx="26" cy="78" rx="5" ry="3.2" fill="#ee7f6d" opacity=".55"/><ellipse cx="56" cy="78" rx="5" ry="3.2" fill="#ee7f6d" opacity=".55"/>`,
    },
  ],
};
