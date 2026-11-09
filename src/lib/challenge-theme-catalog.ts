// Metadata stays separate from challenge text so the selector never parses the entire corpus.
const existingThemes = [
  ["english-learning", "英語学習"], ["fish-types", "魚の種類"],
  ["conveyor-sushi", "回転すし"], ["luxury-sushi", "高級寿司"],
  ["ramen-history", "ラーメンの歴史"], ["ramen-types", "ラーメンの種類"],
  ["music-genres", "音楽のジャンル"], ["commuter-trains", "通勤電車"],
  ["communication-basics", "コミュニケーションの基本"], ["buying-computer", "パソコン購入"],
  ["buying-smartphone", "スマホ購入"], ["social-media", "SNS"],
  ["earphone-preferences", "イヤホンのこだわり"], ["grocery-shopping", "食料品の買い出し"],
  ["arithmetic-math", "算数・数学"], ["card-games", "カードゲーム"],
  ["medicine", "薬"], ["relationships", "恋愛"], ["fan-activities", "推し活"],
  ["cloud-services", "クラウドサービス"], ["walking", "散歩"], ["photo-stickers", "写真シール"],
] as const;

export const generalThemeCatalog = [
  ["manga", "漫画"], ["guitar", "ギター"], ["clocks", "時計"],
  ["online-meetings", "オンライン会議"], ["lessons", "授業"], ["cram-school", "塾"],
  ["graduation", "卒業"], ["sports", "スポーツ一般"], ["swimming", "水泳"],
  ["folktales", "昔話"], ["anime", "アニメ"], ["valentines", "バレンタイン"],
  ["halloween", "ハロウィン"], ["christmas", "クリスマス"], ["massage", "マッサージ"],
] as const;

export const additionalThemeCatalog = [
  ["diary", "日記"], ["email", "メール"], ["backup", "バックアップ"], ["security", "セキュリティ"],
  ["dolls", "人形"], ["sea", "海"], ["summer-vacation", "夏休み"], ["winter-vacation", "冬休み"],
  ["obon", "お盆"], ["spring-vacation", "春休み"], ["studying", "勉強"], ["live-music", "ライブ鑑賞"],
  ["japanese-paintings", "日本の名画"], ["world-paintings", "世界の名画"],
  ["psychology", "心理学"], ["linguistics", "言語学"], ["statistics", "統計学"], ["investing", "投資"],
  ["insect-collecting", "虫取り"], ["mountain-hiking", "山登り"], ["optical-discs", "DVDとCD"],
  ["condiments", "調味料"], ["zoo", "動物園"], ["calculator", "電卓"], ["stationery", "文房具"],
  ["online-shopping", "通販"], ["cryptocurrency", "仮想通貨"], ["university-systems", "大学のシステム"],
  ["university-life", "大学生活"], ["earthquake-evacuation", "地震と避難"],
  ["websites", "ウェブサイト"], ["blogs", "ブログ"], ["app-development", "アプリ開発"],
  ["household-budget", "家計簿"], ["savings", "貯金"], ["home-bath", "家のお風呂"],
  ["public-bath", "銭湯"], ["hot-springs", "温泉"],
] as const;

export const dailyAndAcademicThemeCatalog = [
  ["rice-side-dishes", "ご飯のおかず"], ["healthy-longevity", "健康寿命"], ["strength-training", "筋トレ"],
  ["sandbox-games", "サンドボックスゲーム"], ["city-simulation-games", "都市シミュレーション・ゲーム"],
  ["smartphone-tips", "スマホの裏技"], ["mobile-data", "モバイル通信"], ["fps-games", "FPS"],
  ["shirts", "シャツ"], ["trousers", "ズボン"], ["lighting", "照明"],
  ["restaurant-part-time", "飲食店アルバイト"], ["subscriptions", "サブスクリプション"],
  ["password-managers", "パスワードマネージャー"], ["english-conversation", "英会話"],
  ["internet-access", "インターネット接続"], ["routers", "ルーター"], ["qualification-study", "資格の勉強"],
  ["airsoft", "サバゲー"], ["keyboard-preferences", "キーボードのこだわり"],
  ["3d-printing", "3Dプリンター"], ["chargers", "充電器"], ["astronomy", "天文学"],
  ["mathematics", "数学"], ["logic", "論理学"], ["social-sciences", "社会科学"],
  ["economics", "経済学"], ["literature", "文学"], ["business-administration", "経営学"],
  ["education-studies", "教育学"], ["art-studies", "芸術学"], ["physical-education", "体育学"],
  ["physics", "物理学"], ["science", "科学"], ["biology", "生物学"], ["architecture", "建築学"],
  ["electronic-engineering", "電子工学"], ["agriculture", "農学"], ["fisheries-science", "水産学"],
  ["medical-science", "医学"], ["dentistry", "歯学"], ["pharmaceutical-science", "薬学"],
  ["nursing", "看護学"], ["health-sciences", "保健学"],
] as const;

// Presentation categories are independent of the established weekly rotation order.
export const generalThemeGroups = {
  "暮らし・記録": ["diary", "home-bath", "public-bath", "hot-springs", "commuter-trains", "shirts", "trousers", "lighting"],
  "食べ物・買い物": ["fish-types", "conveyor-sushi", "luxury-sushi", "ramen-history", "ramen-types",
    "grocery-shopping", "condiments", "buying-computer", "buying-smartphone", "online-shopping", "rice-side-dishes"],
  "IT・ウェブ": ["email", "backup", "security", "social-media", "cloud-services", "websites", "blogs",
    "app-development", "optical-discs", "smartphone-tips", "mobile-data", "password-managers", "internet-access", "routers"],
  "学び・学校": ["english-learning", "arithmetic-math", "lessons", "cram-school", "graduation", "studying",
    "university-systems", "university-life", "calculator", "stationery", "english-conversation", "qualification-study"],
  "学問・データ": ["statistics", "mathematics", "logic"],
  "人文・社会科学": ["psychology", "linguistics", "social-sciences", "economics", "literature", "business-administration",
    "education-studies", "art-studies"],
  "自然科学": ["astronomy", "physics", "science", "biology", "agriculture", "fisheries-science"],
  "工学・ものづくり": ["3d-printing", "chargers", "architecture", "electronic-engineering"],
  "医療・保健": ["physical-education", "medical-science", "dentistry", "pharmaceutical-science", "nursing", "health-sciences"],
  "お金・経済": ["investing", "cryptocurrency", "household-budget", "savings", "subscriptions", "restaurant-part-time"],
  "趣味・エンタメ": ["manga", "anime", "music-genres", "guitar", "live-music", "dolls",
    "earphone-preferences", "fan-activities", "photo-stickers", "clocks", "keyboard-preferences"],
  "ゲーム・遊び": ["card-games", "sandbox-games", "city-simulation-games", "fps-games", "airsoft"],
  "芸術・文化": ["japanese-paintings", "world-paintings", "folktales"],
  "人との関わり": ["communication-basics", "relationships", "online-meetings"],
  "自然・お出かけ": ["sea", "insect-collecting", "mountain-hiking", "zoo", "walking"],
  "健康・安全": ["medicine", "massage", "earthquake-evacuation", "sports", "swimming", "healthy-longevity", "strength-training"],
  "季節・行事": ["summer-vacation", "winter-vacation", "obon", "spring-vacation", "valentines", "halloween", "christmas"],
} as const;

type GeneralThemeId = (typeof existingThemes | typeof generalThemeCatalog | typeof additionalThemeCatalog |
  typeof dailyAndAcademicThemeCatalog)[number][0];
const generalGroupById = new Map<string, string>(Object.entries(generalThemeGroups)
  .flatMap(([group, ids]) => ids.map(id => [id, group] as const)));
function generalThemeMetadata([id, label]: readonly [GeneralThemeId, string]) {
  const group = generalGroupById.get(id);
  if (!group) throw new Error(`Missing challenge theme category: ${id}`);
  return { id, label, group };
}

export const challengeThemeGroupOrder = [
  ...Object.keys(generalThemeGroups), "国内旅行", "europe", "africa", "asia", "north-america", "south-america", "oceania", "タイピング",
] as const;

export const prefectureThemeCatalog = [
  ["hokkaido", "北海道"], ["aomori", "青森県"], ["iwate", "岩手県"], ["miyagi", "宮城県"],
  ["akita", "秋田県"], ["yamagata", "山形県"], ["fukushima", "福島県"],
  ["ibaraki", "茨城県"], ["tochigi", "栃木県"], ["gunma", "群馬県"],
  ["saitama", "埼玉県"], ["chiba", "千葉県"], ["tokyo", "東京都"], ["kanagawa", "神奈川県"],
  ["niigata", "新潟県"], ["toyama", "富山県"], ["ishikawa", "石川県"], ["fukui", "福井県"],
  ["yamanashi", "山梨県"], ["nagano", "長野県"], ["gifu", "岐阜県"], ["shizuoka", "静岡県"],
  ["aichi", "愛知県"], ["mie", "三重県"], ["shiga", "滋賀県"], ["kyoto", "京都府"],
  ["osaka", "大阪府"], ["hyogo", "兵庫県"], ["nara", "奈良県"], ["wakayama", "和歌山県"],
  ["tottori", "鳥取県"], ["shimane", "島根県"], ["okayama", "岡山県"], ["hiroshima", "広島県"],
  ["yamaguchi", "山口県"], ["tokushima", "徳島県"], ["kagawa", "香川県"], ["ehime", "愛媛県"],
  ["kochi", "高知県"], ["fukuoka", "福岡県"], ["saga", "佐賀県"], ["nagasaki", "長崎県"],
  ["kumamoto", "熊本県"], ["oita", "大分県"], ["miyazaki", "宮崎県"],
  ["kagoshima", "鹿児島県"], ["okinawa", "沖縄県"],
] as const;

// UN members and the two UN observer states, excluding Japan. Regional grouping follows M49.
export const countryThemeCatalog = {
  europe: [
    ["al", "アルバニア"], ["ad", "アンドラ"], ["at", "オーストリア"], ["by", "ベラルーシ"],
    ["be", "ベルギー"], ["ba", "ボスニア・ヘルツェゴビナ"], ["bg", "ブルガリア"],
    ["hr", "クロアチア"], ["cz", "チェコ"], ["dk", "デンマーク"], ["ee", "エストニア"],
    ["fi", "フィンランド"], ["fr", "フランス"], ["de", "ドイツ"], ["gr", "ギリシャ"],
    ["hu", "ハンガリー"], ["is", "アイスランド"], ["ie", "アイルランド"], ["it", "イタリア"],
    ["lv", "ラトビア"], ["li", "リヒテンシュタイン"], ["lt", "リトアニア"],
    ["lu", "ルクセンブルク"], ["mt", "マルタ"], ["md", "モルドバ"], ["mc", "モナコ"],
    ["me", "モンテネグロ"], ["nl", "オランダ"], ["mk", "北マケドニア"], ["no", "ノルウェー"],
    ["pl", "ポーランド"], ["pt", "ポルトガル"], ["ro", "ルーマニア"], ["ru", "ロシア"],
    ["sm", "サンマリノ"], ["rs", "セルビア"], ["sk", "スロバキア"], ["si", "スロベニア"],
    ["es", "スペイン"], ["se", "スウェーデン"], ["ch", "スイス"], ["ua", "ウクライナ"],
    ["gb", "イギリス"], ["va", "バチカン"],
  ],
  africa: [
    ["dz", "アルジェリア"], ["ao", "アンゴラ"], ["bj", "ベナン"], ["bw", "ボツワナ"],
    ["bf", "ブルキナファソ"], ["bi", "ブルンジ"], ["cv", "カーボベルデ"], ["cm", "カメルーン"],
    ["cf", "中央アフリカ"], ["td", "チャド"], ["km", "コモロ"], ["cg", "コンゴ共和国"],
    ["cd", "コンゴ民主共和国"], ["ci", "コートジボワール"], ["dj", "ジブチ"], ["eg", "エジプト"],
    ["gq", "赤道ギニア"], ["er", "エリトリア"], ["sz", "エスワティニ"], ["et", "エチオピア"],
    ["ga", "ガボン"], ["gm", "ガンビア"], ["gh", "ガーナ"], ["gn", "ギニア"],
    ["gw", "ギニアビサウ"], ["ke", "ケニア"], ["ls", "レソト"], ["lr", "リベリア"],
    ["ly", "リビア"], ["mg", "マダガスカル"], ["mw", "マラウイ"], ["ml", "マリ"],
    ["mr", "モーリタニア"], ["mu", "モーリシャス"], ["ma", "モロッコ"], ["mz", "モザンビーク"],
    ["na", "ナミビア"], ["ne", "ニジェール"], ["ng", "ナイジェリア"], ["rw", "ルワンダ"],
    ["st", "サントメ・プリンシペ"], ["sn", "セネガル"], ["sc", "セーシェル"],
    ["sl", "シエラレオネ"], ["so", "ソマリア"], ["za", "南アフリカ"], ["ss", "南スーダン"],
    ["sd", "スーダン"], ["tz", "タンザニア"], ["tg", "トーゴ"], ["tn", "チュニジア"],
    ["ug", "ウガンダ"], ["zm", "ザンビア"], ["zw", "ジンバブエ"],
  ],
  asia: [
    ["af", "アフガニスタン"], ["am", "アルメニア"], ["az", "アゼルバイジャン"],
    ["bh", "バーレーン"], ["bd", "バングラデシュ"], ["bt", "ブータン"], ["bn", "ブルネイ"],
    ["kh", "カンボジア"], ["cn", "中国"], ["cy", "キプロス"], ["ge", "ジョージア"],
    ["in", "インド"], ["id", "インドネシア"], ["ir", "イラン"], ["iq", "イラク"],
    ["il", "イスラエル"], ["jo", "ヨルダン"], ["kz", "カザフスタン"], ["kw", "クウェート"],
    ["kg", "キルギス"], ["la", "ラオス"], ["lb", "レバノン"], ["my", "マレーシア"],
    ["mv", "モルディブ"], ["mn", "モンゴル"], ["mm", "ミャンマー"], ["np", "ネパール"],
    ["kp", "北朝鮮"], ["om", "オマーン"], ["pk", "パキスタン"], ["ps", "パレスチナ"],
    ["ph", "フィリピン"], ["qa", "カタール"], ["sa", "サウジアラビア"], ["sg", "シンガポール"],
    ["kr", "韓国"], ["lk", "スリランカ"], ["sy", "シリア"], ["tj", "タジキスタン"],
    ["th", "タイ"], ["tl", "東ティモール"], ["tr", "トルコ"], ["tm", "トルクメニスタン"],
    ["ae", "アラブ首長国連邦"], ["uz", "ウズベキスタン"], ["vn", "ベトナム"], ["ye", "イエメン"],
  ],
  "north-america": [
    ["ag", "アンティグア・バーブーダ"], ["bs", "バハマ"], ["bb", "バルバドス"],
    ["bz", "ベリーズ"], ["ca", "カナダ"], ["cr", "コスタリカ"], ["cu", "キューバ"],
    ["dm", "ドミニカ国"], ["do", "ドミニカ共和国"], ["sv", "エルサルバドル"],
    ["gd", "グレナダ"], ["gt", "グアテマラ"], ["ht", "ハイチ"], ["hn", "ホンジュラス"],
    ["jm", "ジャマイカ"], ["mx", "メキシコ"], ["ni", "ニカラグア"], ["pa", "パナマ"],
    ["kn", "セントクリストファー・ネービス"], ["lc", "セントルシア"],
    ["vc", "セントビンセント及びグレナディーン諸島"], ["tt", "トリニダード・トバゴ"],
    ["us", "アメリカ合衆国"],
  ],
  "south-america": [
    ["ar", "アルゼンチン"], ["bo", "ボリビア"], ["br", "ブラジル"], ["cl", "チリ"],
    ["co", "コロンビア"], ["ec", "エクアドル"], ["gy", "ガイアナ"], ["py", "パラグアイ"],
    ["pe", "ペルー"], ["sr", "スリナム"], ["uy", "ウルグアイ"], ["ve", "ベネズエラ"],
  ],
  oceania: [
    ["au", "オーストラリア"], ["fj", "フィジー"], ["ki", "キリバス"], ["mh", "マーシャル諸島"],
    ["fm", "ミクロネシア連邦"], ["nr", "ナウル"], ["nz", "ニュージーランド"], ["pw", "パラオ"],
    ["pg", "パプアニューギニア"], ["ws", "サモア"], ["sb", "ソロモン諸島"], ["to", "トンガ"],
    ["tv", "ツバル"], ["vu", "バヌアツ"],
  ],
} as const;

export const challengeThemeCatalog = [
  ...existingThemes.map(generalThemeMetadata),
  ...generalThemeCatalog.map(generalThemeMetadata),
  ...prefectureThemeCatalog.map(([code, name]) => ({
    id: `travel-jp-${code}` as const, label: `国内旅行・${name}`, group: "国内旅行",
  })),
  ...Object.entries(countryThemeCatalog).flatMap(([region, countries]) => countries.map(([code, name]) => ({
    id: `travel-${code}` as const, label: `国外旅行・${name}`, group: region,
  }))),
  ...additionalThemeCatalog.map(generalThemeMetadata),
  ...dailyAndAcademicThemeCatalog.map(generalThemeMetadata),
  { id: "typing-tips", label: "タイピングのコツ", group: "タイピング" } as const,
] as const;

export type ChallengeThemeId = (typeof challengeThemeCatalog)[number]["id"];
