// 基本セットとして考える。
// type: "complete" はそれだけで食事として成立するもの。
// type: "main" は主菜。2段階目で基本セットの残りと組み合わせる。
// type: "genre" はジャンル。2段階目で種類を決める。
window.TROM_CANDIDATES = [
  { id: "spaghetti", name: "スパゲッティ", type: "genre" },
  { id: "niku-udon", name: "肉うどん", type: "complete" },
  { id: "miso-meat-rice", name: "味噌汁と肉とごはん", type: "complete" },
  { id: "ramen", name: "ラーメン", type: "complete" },
  { id: "yakisoba", name: "焼きそば", type: "complete" },
  { id: "chahan", name: "チャーハン", type: "complete" },
  { id: "soba", name: "そば", type: "complete" },
  { id: "sushi-sashimi", name: "寿司・刺身", type: "complete" },
  { id: "oyakodon", name: "親子丼", type: "complete" },
  { id: "curry", name: "カレー", type: "complete" },
  { id: "karaage", name: "唐揚げ", type: "main", setGroup: "rice" },
  { id: "stew", name: "シチュー", type: "main", setGroup: "bread" },
  { id: "hamburg", name: "ハンバーグ", type: "main", setGroup: "either" },
  { id: "omurice", name: "オムライス", type: "complete" },
  { id: "gyoza", name: "餃子", type: "main", setGroup: "rice" },
  { id: "mapo-tofu", name: "麻婆豆腐", type: "main", setGroup: "rice" },
  { id: "nikujaga", name: "肉じゃが", type: "main", setGroup: "rice" },
  { id: "salmon", name: "焼き鮭", type: "main", setGroup: "rice" },
  { id: "hayashi-rice", name: "ハヤシライス", type: "complete" },
  { id: "saba-miso", name: "さばの味噌煮", type: "main", setGroup: "rice" },
  { id: "okonomiyaki", name: "お好み焼き", type: "complete" },
  { id: "nabe", name: "鍋", type: "complete" },
  { id: "pizza", name: "ピザ", type: "complete" },
  { id: "sandwich", name: "サンドイッチ", type: "complete" },
  { id: "takoyaki", name: "たこ焼き", type: "complete" },
  { id: "tempura", name: "天ぷら", type: "main", setGroup: "rice" },
  { id: "yasai-itame", name: "野菜炒め", type: "main", setGroup: "rice" },
  { id: "gratin", name: "グラタン", type: "main", setGroup: "light" },
  { id: "chicken-nanban", name: "チキン南蛮", type: "main", setGroup: "rice" },
  { id: "ebi-fry", name: "エビフライ", type: "main", setGroup: "either" },
  { id: "hiyashi-chuka", name: "冷やし中華", type: "complete" },
  { id: "somen", name: "そうめん", type: "complete" },
  { id: "hamburger", name: "ハンバーガー", type: "complete" },
  { id: "tofu-hamburg", name: "豆腐ハンバーグ", type: "main", setGroup: "rice" },
  { id: "teriyaki-chicken", name: "照り焼きチキン", type: "main", setGroup: "rice" },
  { id: "chicken-steak", name: "チキンステーキ", type: "main", setGroup: "either" },
  { id: "buri-teriyaki", name: "ぶりの照り焼き", type: "main", setGroup: "rice" },
  { id: "ebi-chili", name: "エビチリ", type: "main", setGroup: "rice" },
  { id: "meuniere", name: "白身魚のムニエル", type: "main", setGroup: "either" },
  { id: "croquette", name: "コロッケ", type: "main", setGroup: "either" },
  { id: "aji-fry", name: "アジフライ", type: "main", setGroup: "rice" },
];

// ジャンルが出たときの2段階目。
window.TROM_GENRES = {
  spaghetti: [
    { id: "peperoncino", name: "ペペロンチーノ" },
    { id: "napolitan", name: "ナポリタン" },
    { id: "meat-sauce", name: "ミートソース" },
    { id: "wafu-spaghetti", name: "和風スパゲッティ" },
    { id: "carbonara", name: "カルボナーラ" },
    { id: "pescatora", name: "ペスカトーレ" },
    { id: "genovese", name: "ジェノベーゼ" },
    { id: "tuna-spaghetti", name: "ツナスパゲッティ" },
  ],
};

// 主菜が出たときの2段階目。単品は入れず、全部セットにする。
// ごはん・サラダ・汁物と主菜、という基本セットの残りの部分。
window.TROM_SETS = [
  { id: "rice-miso", name: "ごはんと味噌汁", group: "rice" },
  { id: "rice-salad", name: "ごはんとサラダ", group: "rice" },
  { id: "rice-tamagoyaki", name: "ごはんと卵焼き", group: "rice" },
  { id: "bread-soup", name: "パンとスープ", group: "bread" },
  { id: "bread-salad", name: "パンとサラダ", group: "bread" },
  { id: "salad-soup", name: "サラダとスープ", group: "light" },
  { id: "tamagoyaki-salad", name: "卵焼きとサラダ", group: "light" },
];
