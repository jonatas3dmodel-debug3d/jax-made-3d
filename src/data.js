// Estrutura do conteúdo (o que não depende de idioma). Os textos ficam em src/copy.js.
// Para adicionar um projeto: gere as imagens (WebP em 640/1280/1920 px) em public/work/<pasta>/, registre-as em
// src/work-manifest.json, inclua o item aqui e os textos (subtitle, description, tags, alts) em pt e en no copy.js.

export const artstation = "https://www.artstation.com/jonatas_araujo";
export const email = "jonatas3dmodel@gmail.com";
export const whatsapp = { number: "5511984516003", display: "+55 11 98451-6003" };

// Grupos da seção de trabalhos, na ordem em que aparecem. Cada projeto pertence a exatamente um grupo (`group`).
export const groupKeys = ["games", "environments", "creatures"];

// `images` são chaves do manifesto (public/work/<chave>-<largura>.webp); a primeira é a capa.
// `artstationId` liga o projeto ao do ArtStation (os títulos nem sempre coincidem): a galeria passa a mostrar o projeto completo.
export const projects = [
  {
    key: "autumnbound",
    title: "Autumnbound",
    group: "games",
    categories: ["jogos"],
    externalUrl: "https://hunterzinho.itch.io/autumnbound", // página do jogo no itch.io (thatgamejam #02)
    store: "itch",
    // vídeos: { video, poster } (o poster é uma imagem do manifesto); `loop` = repete mudo, sem controles
    images: [
      "autumnbound/00-cover",
      { video: "autumnbound/walkthrough", poster: "autumnbound/poster-walkthrough" },
      { video: "autumnbound/loop-season-shift", poster: "autumnbound/poster-season-shift", loop: true },
      { video: "autumnbound/loop-windmill", poster: "autumnbound/poster-windmill", loop: true },
      "autumnbound/01-title", "autumnbound/02-windmill-autumn", "autumnbound/03-forgotten-lake", "autumnbound/04-winter-waterfall",
    ],
  },
  {
    key: "block406",
    group: "games",
    title: "Block 406",
    categories: ["ambientes", "jogos"],
    externalUrl: "https://hunterzinho.itch.io/bloco-406", // versão alfa (protótipo de game jam) no itch.io
    store: "itch",
    // as seis primeiras são capturas do jogo; as três últimas são o blockout inicial (o "antes")
    images: [
      "block406/game/01-lobby",
      "block406/game/02-kitchen",
      "block406/game/03-living-room",
      "block406/game/04-bedroom",
      "block406/game/05-blood-corridor",
      "block406/game/06-kitchen-storage",
      "block406/01-apartment-lobby",
      "block406/02-blocking-bedroom-2",
      "block406/03-blocking-bedroom",
    ],
  },
  {
    key: "god",
    group: "games",
    title: "The God of Small Things",
    categories: ["jogos"],
    externalUrl: "https://hunterzinho.itch.io/the-god-of-small-things", // página do jogo no itch.io
    store: "itch",
    images: [
      "god/02-settlement-day",
      "god/01-cover",
      "god/03-build-menu",
      "god/04-miracles",
      "god/05-the-pact",
      "god/06-every-choice",
      "god/07-settlement-night",
    ],
  },
  {
    key: "cristal",
    group: "games",
    title: "A Lenda do Cristal",
    categories: ["jogos"],
    externalUrl: "https://play.google.com/store/apps/details?id=com.bighouse.alendadocristal", // página do jogo na Google Play
    store: "play",
    images: ["cristal/01-cover", "cristal/02-horde", "cristal/03-level-up", "cristal/04-bats", "cristal/05-forest"],
  },
  {
    key: "revee",
    group: "environments",
    title: "Revee Company",
    categories: ["ambientes"],
    images: [
      "revee/01-stadium-at-night",
      "revee/02-environment-at-night",
      "revee/03-aerial-view",
      "revee/04-facade-and-gardens",
      "revee/05-gardens",
      "revee/06-concourse",
      "revee/07-players-tunnel",
      "revee/08-theater",
    ],
  },
  {
    key: "resort",
    group: "environments",
    title: "ResortVR Sorocaba",
    categories: ["ambientes"],
    images: ["resort/01-full-resort", "resort/02-zipline", "resort/03-hotel", "resort/04-police-station", "resort/05-plaza", "resort/06-zipline-model"],
  },
  { key: "varkos", group: "creatures", title: "Varkos — Tyrannosaurus Rex", artstationId: "P4el1L", categories: ["criaturas"], images: ["covers/varkos-trex"] },
  { key: "virex", group: "creatures", title: "Virex, the Hollow Seer", artstationId: "qJx8bz", categories: ["criaturas"], images: ["covers/virex"] },
  { key: "wolf", group: "creatures", title: "Wolf Skull: Desert Relic", artstationId: "qJGWBL", categories: ["criaturas", "ambientes"], images: ["covers/wolf-skull"] },
  { key: "xenoform", group: "creatures", title: "Xenoform: Specimen 01", artstationId: "P6lwZL", categories: ["criaturas"], images: ["covers/xenoform"] },
];

// Criatura em destaque no grupo "creatures", com visualizador 3D carregado só quando o visitante pede (src/creature-viewer.js).
// O GLB (Draco + texturas WebP) e o pôster saem de D:\Projetos zBrush\Esculturas\FAB\Cachorro Esquesito\Modelo\CachorroFAB.fbx.
// `bytes` = GLB + decodificador Draco (public/draco), para o rótulo de peso do botão.
export const featuredCreature = {
  title: "Cachorro Esquisito",
  model: "/models/criatura-cachorro-esquisito.glb",
  decoderPath: "/draco/",
  bytes: 1295784 + 192420 + 58456,
  poster: {
    src: "/models/criatura-cachorro-esquisito-1018.webp",
    srcSet: "/models/criatura-cachorro-esquisito-720.webp 720w, /models/criatura-cachorro-esquisito-1018.webp 1018w",
    width: 1018,
    height: 822,
  },
};

// Números do topo (os rótulos estão em copy.hero.stats, na mesma ordem).
export const stats = [{ value: projects.filter((p) => p.group === "games").length }, { value: 3 }, { value: 2, years: true }, { value: 3 }];

// Faixa de ferramentas logo abaixo do topo (nomes próprios, não traduzidos).
export const marqueeTools = ["Unreal Engine 5", "Unity", "Roblox", "Autodesk Maya", "Blender", "ZBrush", "Substance 3D Painter", "Level Design", "Game Design", "Blockout", "World Building", "Cinematics"];

// Seção "Bloco a Bloco" (Roblox). Origem: C:\Users\HOME\Desktop\potifas\roblox (WebP em public/work/roblox/).
// `views` = chave de cada imagem em copy.roblox.views (vira o texto alternativo); a 1ª imagem é a capa e a 2ª aparece
// ao passar o mouse. `game` só quando o PO informou para qual jogo a peça foi feita. `wide` = card em 2 colunas;
// `full` = card na largura toda da grade.
export const robloxKinds = ["characters", "ugc", "props", "vfx"];
const rb = (folder, views) => views.map(([file, view]) => ({ image: `roblox/${folder}/${file}`, view }));
const shinobiViews = [["busto", "bust"], ["frente", "front"], ["cabeca-virada", "headTurned"], ["busto-costas", "bustBack"]];
export const robloxProjects = [
  // Shinobis R6: renders de D:\RobloxArts\pedidos\SHINOBIS_R6\Preview\<nome>
  {
    key: "itachi",
    title: "Itachi",
    kind: "characters",
    game: "Anime Lords",
    images: rb("itachi", shinobiViews),
  },
  {
    key: "kakashi",
    title: "Kakashi",
    kind: "characters",
    game: "Anime Lords",
    images: rb("kakashi", shinobiViews),
  },
  {
    key: "gaara",
    title: "Gaara",
    kind: "characters",
    game: "Anime Lords",
    images: rb("gaara", shinobiViews),
  },
  {
    key: "sakura",
    title: "Sakura",
    kind: "characters",
    game: "Anime Lords",
    images: rb("sakura", shinobiViews),
  },
  {
    key: "rock-lee",
    title: "Rock Lee",
    kind: "characters",
    game: "Anime Lords",
    images: rb("rock-lee", shinobiViews),
  },
  {
    key: "konohamaru",
    title: "Konohamaru",
    kind: "characters",
    game: "Anime Lords",
    images: rb("konohamaru", shinobiViews),
  },
  {
    key: "itachi-estudo",
    title: "Itachi (estudo)",
    kind: "characters",
    game: "Anime Lords",
    images: rb("itachi-estudo", [["rosto-frente", "face"], ["tres-quartos", "threeQuarter"], ["frente", "front"]]),
  },
  {
    key: "robo-coroa",
    title: "Robô Coroado",
    kind: "characters",
    game: "Cataclysm Rave",
    images: rb("robo-coroa", [["tex-rosto", "face"], ["tex-tres-quartos", "threeQuarter"], ["tex-frente", "front"], ["tex-costas", "back"], ["tex-coroa", "crown"], ["tex-mao", "hand"], ["tex-pe", "foot"], ["tex-vinil", "vinyl"], ["tres-quartos-arame", "wire"], ["rosto-arame", "wireFace"]]),
  },
  {
    key: "elmo-ugc",
    title: "Elmo de Chifres",
    kind: "ugc",
    images: rb("elmo-ugc", [["tres4", "threeQuarter"], ["cabeca", "onAvatar"], ["frente", "front"], ["lado", "side"], ["tras", "back"]]),
  },
  {
    key: "cabelo-coques-coracao",
    title: "Coques de Coração",
    kind: "ugc",
    images: rb("cabelo-coques-coracao", [["vestido-tres", "wornThreeQuarter"], ["cabelo-frente", "front"], ["vestido-frente", "wornFront"], ["vestido-perto", "wornClose"], ["vestido-costas", "wornBack"], ["vestido-tres-costas", "wornBackAngle"], ["cabelo-tres", "threeQuarter"], ["cabelo-lado", "side"], ["cabelo-costas", "back"], ["wire-textura", "wireTexture"], ["wire-frente", "wireFront"], ["wire-tres", "wire"], ["wire-costas", "wireBack"], ["wire-puro", "wirePure"], ["prancha-portfolio", "sheet"]]),
  },
  {
    key: "cabelo-maria-chiquinha",
    title: "Maria-Chiquinha",
    kind: "ugc",
    images: rb("cabelo-maria-chiquinha", [["vestido-tres", "wornThreeQuarter"], ["cabelo-frente", "front"], ["vestido-frente", "wornFront"], ["vestido-perto", "wornClose"], ["vestido-tres-costas", "wornBackAngle"], ["cabelo-tres", "threeQuarter"], ["cabelo-lado", "side"], ["cabelo-tres-costas", "backAngle"], ["wire-textura", "wireTexture"], ["wire-frente", "wireFront"], ["wire-tres", "wire"], ["wire-costas", "wireBack"], ["wire-puro", "wirePure"], ["prancha-portfolio", "sheet"]]),
  },
  {
    key: "cabelo-rabos-altos",
    title: "Rabos Altos",
    kind: "ugc",
    images: rb("cabelo-rabos-altos", [["vestido-tres", "wornThreeQuarter"], ["cabelo-frente", "front"], ["vestido-frente", "wornFront"], ["vestido-perto", "wornClose"], ["vestido-costas", "wornBack"], ["vestido-tres-costas", "wornBackAngle"], ["cabelo-tres", "threeQuarter"], ["cabelo-lado", "side"], ["cabelo-costas", "back"], ["wire-textura", "wireTexture"], ["wire-frente", "wireFront"], ["wire-tres", "wire"], ["wire-costas", "wireBack"], ["wire-puro", "wirePure"], ["prancha-portfolio", "sheet"]]),
  },
  {
    key: "espada-dk",
    title: "DK",
    kind: "props",
    wide: true,
    images: rb("espada-dk", [["heroi", "hero"], ["frente", "front"], ["lado", "side"], ["arame-frente", "wire"]]),
  },
  {
    key: "runp-o-meter",
    title: "RUNP-O-METER",
    kind: "props",
    images: rb("runp-o-meter", [["mostrador", "dial"], ["frente", "front"], ["lado", "side"], ["costas", "back"]]),
  },
  {
    key: "monitor-07",
    title: "Monitor 07",
    kind: "props",
    images: rb("monitor-07", [["tex-frente", "front"], ["tex-baixo", "lowAngle"], ["tex-topo", "topDetail"], ["tex-costas", "back"], ["arame-tres-quartos", "wire"], ["arame-frente", "wireFront"], ["arame-lado", "wireSide"], ["arame-tela", "wireScreen"]]),
  },
  {
    key: "cataclismo",
    title: "Cataclismo",
    kind: "vfx",
    full: true,
    // a prévia do card roda muda e em loop; na galeria o vídeo abre com som e controles
    preview: "roblox/vfx-cataclismo/demo",
    images: [{ video: "roblox/vfx-cataclismo/demo", poster: "roblox/vfx-cataclismo/poster", loop: false, view: "video" }],
  },
];

// Comparação "antes e depois" do topo: blockout e jogo final do mesmo saguão de Block 406 (chaves do manifesto).
export const compareImages = { before: "block406/01-apartment-lobby", after: "block406/game/01-lobby" };
