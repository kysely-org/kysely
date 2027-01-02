/**
 * Edit artwork in src/assets/brands/<id>.svg. The Docusaurus plugin combines
 * the files of entries that render (not "hidden") into a content-hashed
 * /img/brand-logos.<hash>.svg for both development and production.
 * Keep each source SVG's viewBox aligned with the metadata below.
 * Official brand marks normalized to single-tone `currentColor`, sourced
 * from each company's press kit, public repo, site assets, or Wikimedia
 * Commons (Bluesky, Deno, Mozilla 2024, Maersk). Maersk's badge plate is
 * dropped (the star carries the mark); Deco's lime blob plate is dropped
 * (the wordmark from decocms.com's deco-logo.svg carries the mark); Deno and RedwoodSDK are rebuilt as
 * single even-odd paths so the dino knocks out of the disc and the facets
 * out of the hexagon; Teable's white window plate is dropped and its frame
 * knocks out even-odd; Bluesky pairs the Commons butterfly with the
 * wordmark from their social-app Logotype component. Cypress is the
 * cypress.io header lockup (_astro/cypress-logo.svg); its ring arc that
 * fades out keeps the fade as an opacity mask so the external sprite
 * inherits the chip color (tonal opacity survives single-tone). Supabase
 * Lite is the docs.lite.dev site-title lockup (bolt + supabase wordmark,
 * black shading overlay dropped, hue gradient flattened); its label is
 * 'Supabase' so the chip appends 'Lite' the way their header suffixes
 * 'lite' (Prisma Studio pattern). Canton Network is the docs.canton.network
 * lockup rendered through a luminance mask: all 210 paths in original
 * stacking order, diamond fills as ink and outline rings as knockouts, so
 * the layered-C tunnel detail survives single-tone intact. Docmost and Sink
 * have no public vector mark and stay text; Reflect (raster-only orb) is text
 * pending a sourced mark; AWS stays text by policy.
 */
export type BrandLogo = { label: string; viewBox: string; id: string }

export const brandLogos: Record<string, BrandLogo> = {
  // Official lockup: a2a-protocol.org/latest/assets/a2a_logo/color/SVG/a2a_color.svg.
  // Its single blue fill inherits currentColor to match the proof wall.
  'A2A JavaScript SDK': {
    label: 'A2A',
    viewBox: '0 0 794.549 198.437',
    id: 'a2a-javascript-sdk',
  },
  AirTrail: {
    label: 'AirTrail',
    viewBox: '0 0 24 24',
    id: 'airtrail',
  },
  // Official mark: allurereport.org/public/img/allure-report.svg (embedded by
  // the allure-framework READMEs). Its five colored segments and gradients
  // become tonal opacity in a mask over currentColor; the name sits beside
  // it, since Allure's own ReportLogoFull pairs the bare mark with text.
  'Allure Report': {
    label: 'Allure Report',
    viewBox: '0 0 31.985 31.985',
    id: 'allure-report',
  },
  // Official getartcraft.com header mark (artcraft-icon.svg); its blue fill
  // becomes currentColor and the name sits beside it, since the header pairs
  // the bare mark with an "ArtCraft" alt.
  'ArtCraft AutoCraft': {
    label: 'ArtCraft AutoCraft',
    viewBox: '0 0 116.34 97.5',
    id: 'artcraft-autocraft',
  },
  // Wikimedia Commons Best_Western_Hotels_&_Resorts_logo.svg (public domain);
  // its single fill inherits currentColor.
  'Best Western': {
    label: 'Best Western',
    viewBox: '0 0 300 59.636',
    id: 'best-western',
  },
  'Better Auth': {
    label: 'Better Auth',
    viewBox: '0 0 400 51.657',
    id: 'better-auth',
  },
  bknd: {
    label: 'bknd',
    viewBox: '0 0 102 38',
    id: 'bknd',
  },
  Bluesky: {
    label: 'Bluesky',
    viewBox: '0 0 2000 530',
    id: 'bluesky',
  },
  'Bold.org': {
    label: 'Bold.org',
    viewBox: '0 0 140 27',
    id: 'bold-org',
  },
  'Cal.com': {
    label: 'Cal.com',
    viewBox: '0 0 101 22',
    id: 'cal-com',
  },
  'Canton Network': {
    label: 'Canton',
    viewBox: '0 0 1432 369',
    id: 'canton-network',
  },
  // Official header mark from capacities.io: a disc inside an arc, already
  // currentColor.
  Capacities: {
    label: 'Capacities',
    viewBox: '0 0 78 78',
    id: 'capacities',
  },
  Carbon: {
    label: 'Carbon',
    viewBox: '0 0 720 175',
    id: 'carbon',
  },
  // CDC mark from the cdc.gov masthead in CDCgov/cdh-lava-react
  // cdc_react/libs/easi/assets-img-cdclogo-mobile.svg (public domain): the blue
  // square inks through a mask, the white letters and rays knock out, and the
  // label is 'CDC' so the chip appends 'eCR Viewer'.
  'CDC eCR Viewer': {
    label: 'CDC',
    viewBox: '0.64 1.82 64.17 38.7',
    id: 'cdc-ecr-viewer',
  },
  Civitai: {
    label: 'Civitai',
    viewBox: '0 0 107 22.7',
    id: 'civitai',
  },
  Colanode: {
    label: 'Colanode',
    viewBox: '0 0 153 30',
    id: 'colanode',
  },
  // The stacked-S mark vectorized on colorstackgt.org (ColorStack at Georgia
  // Tech's colorstack-gt-light.svg) with the GT monogram and Buzz dropped;
  // it matches the mark in oyster's colorstack-wordmark.png.
  ColorStack: {
    label: 'ColorStack',
    viewBox: '0 0 1200 1251',
    id: 'colorstack',
  },
  // Monochrome trace of CraigChat/craig apps/dashboard/src/assets/craig.png.
  // Dark facial outlines and microphone inherit currentColor; other areas are cutouts.
  Craig: {
    label: 'Craig',
    viewBox: '0 0 723 723',
    id: 'craig',
  },
  // Official akiver/cs-demo-manager.com static/img/logo.svg: the film reel;
  // its white strokes and fills inherit currentColor.
  'CS Demo Manager': {
    label: 'CS Demo Manager',
    viewBox: '0 0 128 128',
    id: 'cs-demo-manager',
  },
  Cypress: {
    label: 'Cypress',
    viewBox: '0 0 119 48',
    id: 'cypress',
  },
  Deco: {
    label: 'Deco',
    viewBox: '0 0 482 200',
    id: 'deco',
  },
  Deno: {
    label: 'Deno',
    viewBox: '0 0 1025 331',
    id: 'deno',
  },
  Depot: {
    label: 'Depot',
    viewBox: '0 0 256 64',
    id: 'depot',
  },
  // Wikimedia Commons Disney_wordmark.svg (public domain), a single path.
  Disney: {
    label: 'Disney',
    viewBox: '0 0 700 294.42258',
    id: 'disney',
  },
  Documenso: {
    label: 'Documenso',
    viewBox: '0 0 2248 320',
    id: 'documenso',
  },
  // lissy93/domain-locker src/assets/logo.svg: keep the outer shadow's
  // opacity and leave the three inset stripes as transparent cutouts.
  'Domain Locker': {
    label: 'Domain Locker',
    viewBox: '0 0 959.7 998',
    id: 'domain-locker',
  },
  // duvo.ai/logo/duvo-logo-light.svg lockup; the mark's three fading
  // strokes keep their fades as opacity masks (Cypress pattern) so the
  // sprite inherits the chip color.
  Duvo: {
    label: 'Duvo',
    viewBox: '0 0 1924 475',
    id: 'duvo',
  },
  EmbedPDF: {
    label: 'EmbedPDF',
    viewBox: '58 58 134 134',
    id: 'embedpdf',
  },
  EmDash: {
    label: 'EmDash',
    viewBox: '0 0 471 118',
    id: 'emdash',
  },
  // Official l2beat/l2beat packages/frontend/static/brand-kit/logo-dark.svg:
  // the heart is a tonal plate under solid ETH letters, as in logo-light.svg.
  ETHBEAT: {
    label: 'ETHBEAT',
    viewBox: '0 0 1045 442',
    id: 'ethbeat',
  },
  Evolu: {
    label: 'Evolu',
    viewBox: '0 0 99 23',
    id: 'evolu',
  },
  // Official exelearning/exelearning doc/logo-only.svg; its single fill
  // inherits currentColor.
  eXeLearning: {
    label: 'eXeLearning',
    viewBox: '60 0 230 224',
    id: 'exelearning',
  },
  Farcaster: {
    label: 'Farcaster',
    viewBox: '0 0 683 95',
    id: 'farcaster',
  },
  // Official fastgpt.io header mark (logo-nav.svg); its blue gradient
  // flattens to currentColor and the name sits beside it as on their site.
  FastGPT: {
    label: 'FastGPT',
    viewBox: '3.89 2.18 14.22 18.43',
    id: 'fastgpt',
  },
  // Official wefortis.com header wordmark (683908c8cbef8b41806ae9db_logo.svg);
  // its single #0F3C55 fill inherits currentColor.
  Fortis: {
    label: 'Fortis',
    viewBox: '0 0 85 28',
    id: 'fortis',
  },
  Founderpath: {
    label: 'Founderpath',
    viewBox: '0 0 167 28',
    id: 'founderpath',
  },
  'Hot Updater': {
    label: 'Hot Updater',
    viewBox: '0 0 447 652',
    id: 'hot-updater',
  },
  // Official httptoolkit/httptoolkit-website full-logo.tsx lockup, already
  // currentColor; dropped the clipPath wrapper around the mark.
  'HTTP Toolkit': {
    label: 'HTTP Toolkit',
    viewBox: '0 0 170 26',
    id: 'http-toolkit',
  },
  Immich: {
    label: 'Immich',
    viewBox: '0 0 792 266.25',
    id: 'immich',
  },
  inlang: {
    label: 'inlang',
    viewBox: '0 0 256 256',
    id: 'inlang',
  },
  // jm-academy.com header lockup: the teal mark and ジョブメドレー take the
  // chip color, the grey アカデミー keeps its tone as opacity.
  'JobMedley Academy': {
    label: 'JobMedley Academy',
    viewBox: '0 0 180 26',
    id: 'jobmedley-academy',
  },
  // Official monochrome wordmark: https://langfuse.com/brand
  Langfuse: {
    label: 'Langfuse',
    viewBox: '0 0 2245 527',
    id: 'langfuse',
  },
  // Official wordmark: logtide-dev/logtide packages/frontend/static/logo/dark.svg.
  LogTide: {
    label: 'LogTide',
    viewBox: '-1 137 5387 1463',
    id: 'logtide',
  },
  Maersk: {
    label: 'Maersk',
    viewBox: '0 0 135 31',
    id: 'maersk',
  },
  Materialize: {
    label: 'Materialize',
    viewBox: '0 0 78 65',
    id: 'materialize',
  },
  MikroORM: {
    label: 'MikroORM',
    viewBox: '0 0 3063.6 460.827',
    id: 'mikroorm',
  },
  Mozilla: {
    label: 'Mozilla',
    viewBox: '-179.044 -17.834 1000 239.22326',
    id: 'mozilla',
  },
  Notesnook: {
    label: 'Notesnook',
    viewBox: '0 0 1024 1024',
    id: 'notesnook',
  },
  // Official header lockup from omnea.co; its solid fills inherit currentColor.
  Omnea: {
    label: 'Omnea',
    viewBox: '0 0 120 22',
    id: 'omnea',
  },
  'Open Collective': {
    label: 'Open Collective',
    viewBox: '0 0 137 23',
    id: 'open-collective',
  },
  // Official apps/mercato/public/open-mercato.svg; omit the gradient tile.
  'Open Mercato': {
    label: 'Open Mercato',
    viewBox: '38 33 100 111',
    id: 'open-mercato',
  },
  'Open.cx': {
    label: 'Open.cx',
    viewBox: '0 0 310 112',
    id: 'open-cx',
  },
  OpenClaw: {
    label: 'OpenClaw',
    viewBox: '0 0 120 120',
    id: 'openclaw',
  },
  // Official opencrvs/opencrvs-core packages/client/public/images/logo-90x90.svg,
  // cropped to the mark; its single blue fill inherits currentColor.
  OpenCRVS: {
    label: 'OpenCRVS',
    viewBox: '13 12.8 64 64',
    id: 'opencrvs',
  },
  // Official open-pencil/open-pencil assets/brand/mark.svg: grid dropped and
  // parts one fill like its monochrome artwork; handle centers knock out.
  OpenPencil: {
    label: 'OpenPencil',
    viewBox: '28 28 228 228',
    id: 'openpencil',
  },
  OpenSanctions: {
    label: 'OpenSanctions',
    viewBox: '0 0 505 78',
    id: 'opensanctions',
  },
  // opensteer.com header orb (.orb, also the opensteer.png app icon): an 18px
  // circle whose near-flat gray-to-peach gradient becomes currentColor, with
  // the name beside it as in their header.
  Opensteer: {
    label: 'Opensteer',
    viewBox: '0 0 18 18',
    id: 'opensteer',
  },
  // Official lockup: assets.openwork.jp/images/common/logo_with_icon.svg.
  // The gradient icon facets keep their depth as tonal opacity.
  OpenWork: {
    label: 'OpenWork',
    viewBox: '0 0 300.2 47',
    id: 'openwork',
  },
  // Official openzeppelin.com/brand-kit primary logo (cdn.sanity.io
  // 371093fe...-165x25.svg): the three blue mark parts and the near-black
  // wordmark inherit one currentColor, cropped to the artwork.
  OpenZeppelin: {
    label: 'OpenZeppelin',
    viewBox: '0 0.77 165 24.18',
    id: 'openzeppelin',
  },
  Parabol: {
    label: 'Parabol',
    viewBox: '0 0 132 27',
    id: 'parabol',
  },
  // Official prisma/presskit Assets/black/black.svg, the 2026 brand.
  'Prisma Studio': {
    label: 'Prisma',
    viewBox: '0 0 264 67',
    id: 'prisma-studio',
  },
  Profilarr: {
    label: 'Profilarr',
    viewBox: '573.4 107 1556.6 378',
    id: 'profilarr',
  },
  // Official knowledgefutures/pubplatform core/public/logos/icon.svg; the
  // group's 0.89 opacity is dropped so both shapes take currentColor.
  'PubPub Platform': {
    label: 'PubPub Platform',
    viewBox: '0 0 100 114',
    id: 'pubpub-platform',
  },
  RedwoodSDK: {
    label: 'RedwoodSDK',
    viewBox: '0 0 438 69',
    id: 'redwoodsdk',
  },
  // Official waveform mark: remnawave/panel static/img/logo.svg; the
  // gradient app-icon plate is dropped and the bars inherit currentColor.
  Remnawave: {
    label: 'Remnawave',
    viewBox: '1.25 1 13.5 14',
    id: 'remnawave',
  },
  Replicas: {
    label: 'Replicas',
    viewBox: '0 0 225 300',
    id: 'replicas',
  },
  // roboticsplus.co.nz RP_Logo_AW_Icon_RGB_BLK_300dpi.png (raster only),
  // rebuilt from its 500px grid of half-discs, triangles and a square.
  'Robotics Plus': {
    label: 'Robotics Plus',
    viewBox: '0 0 8 4',
    id: 'robotics-plus',
  },
  'ROOST Coop': {
    label: 'ROOST',
    viewBox: '0 0 156 48',
    id: 'roost-coop',
  },
  // sendou.ink's app icon (static-assets img/app-icon.png): the "S ink"
  // mark from its SiteLogoMark, outlined from the site's own Lexend at
  // weight 600 with the same 0.875em/0.75em sizes and quarter-em offsets.
  'sendou.ink': {
    label: 'sendou.ink',
    viewBox: '0 0 167.29 112.47',
    id: 'sendou-ink',
  },
  'Sesame Care': {
    label: 'Sesame Care',
    viewBox: '0 0 1556 502',
    id: 'sesame-care',
  },
  // Official lockup from the skyfall.co.jp footer, whose white fills
  // inherit currentColor.
  Skyfall: {
    label: 'Skyfall',
    viewBox: '0 0 563 141',
    id: 'skyfall',
  },
  // Official wordmark: store-craft/storecraft packages/assets/logo2.svg,
  // fills dropped so it inherits currentColor.
  Storecraft: {
    label: 'Storecraft',
    viewBox: '5 7.5 274.5 38.5',
    id: 'storecraft',
  },
  StudioCMS: {
    label: 'StudioCMS',
    viewBox: '0 0 755 792',
    id: 'studiocms',
  },
  'Supabase Lite': {
    label: 'Supabase',
    viewBox: '0 0 581 113',
    id: 'supabase-lite',
  },
  Tailor: {
    label: 'Tailor',
    viewBox: '0 0 82 31',
    id: 'tailor',
  },
  // Official header wordmark from talentir.com, already currentColor.
  Talentir: {
    label: 'Talentir',
    viewBox: '0 0 88 24',
    id: 'talentir',
  },
  // wannabespace/tamery packages/ui/src/components/brand/app-logo.tsx; its
  // currentColor fills carry over.
  Tamery: {
    label: 'Tamery',
    viewBox: '0 0 475 475',
    id: 'tamery',
  },
  Teable: {
    label: 'Teable',
    viewBox: '0 0 24 24',
    id: 'teable',
  },
  // Official wordmark: teamspective.com/_astro/logo-text.svg; its white fills
  // inherit currentColor.
  Teamspective: {
    label: 'Teamspective',
    viewBox: '0 0 578 93',
    id: 'teamspective',
  },
  // Official wordmark: tempoxyz/tempo-apps apps/og/public/tempo-lockup.svg;
  // its black fills inherit currentColor.
  Tempo: {
    label: 'Tempo',
    viewBox: '0 0 830 185',
    id: 'tempo',
  },
  // Official hexagon mark only, from the-guild-org/press-kit
  // full-dark-logo.svg; its dark fills inherit currentColor.
  'The Guild': {
    label: 'The Guild',
    viewBox: '0 0 268.4 289',
    id: 'the-guild',
  },
  tldraw: {
    label: 'tldraw',
    viewBox: '0 0 6530 1601',
    id: 'tldraw',
  },
  // Official HBAI-Ltd/Toonflow-app packages/assets/logo.svg: the pen and
  // film reel mark, cropped to its outline.
  Toonflow: {
    label: 'Toonflow',
    viewBox: '316 173 1459 1703',
    id: 'toonflow',
  },
  // Official lockup: liketrek/TREK client/public/logo-light.svg; its white
  // fills inherit currentColor and the icon's clip+rect flattens to a
  // direct path (the clip path already carried the four-facet shape).
  TREK: {
    label: 'TREK',
    viewBox: '0 0 158 60',
    id: 'trek',
  },
  // Official wordmark: truefoundry/trueforge docs/logo/light.svg
  TrueForge: {
    label: 'TrueForge',
    viewBox: '0 0 614 100',
    id: 'trueforge',
  },
  Tunarr: {
    label: 'Tunarr',
    viewBox: '0 3 32 25',
    id: 'tunarr',
  },
  // Official unicorn mark: Uniswap/interface
  // packages/mycelium/src/assets/icons/uniswap-logo.svg; already currentColor.
  Uniswap: {
    label: 'Uniswap',
    viewBox: '6 3 84 90',
    id: 'uniswap',
  },
  // Court seal from ustaxcourt/ef-cms web-client/src/images/ustc_seal.svg (public
  // domain): black inks through a luminance mask, white details knock out.
  'US Tax Court': {
    label: 'US Tax Court',
    viewBox: '0 0 719.992 720',
    id: 'united-states-tax-court',
  },
  // Wordmark from the vega-alts.com header; its single white fill inherits
  // currentColor.
  Vega: {
    label: 'Vega',
    viewBox: '0 0 91.56 24',
    id: 'vega',
  },
  // Wordmark from vessel.co/resources/press-kit (PNG only there); the
  // matching vector is the app.vessel.co header's, its single fill inherits
  // currentColor.
  Vessel: {
    label: 'Vessel',
    viewBox: '0 0 137 22',
    id: 'vessel',
  },
  'wevm curl.md': {
    label: 'wevm',
    viewBox: '0 0 311 63',
    id: 'wevm-curl-md',
  },
  // Official Voxelum/xmcl-page public/logo.svg: drop shadow and gradients
  // dropped; the X knocks out of the hexagon plate through a mask.
  'X Minecraft Launcher': {
    label: 'X Minecraft Launcher',
    viewBox: '34 2 442 508',
    id: 'x-minecraft-launcher',
  },
  // Official Synapse mark: zai-org/Synapse
  // packages/mobile-app/assets/images/synapse.svg; its fills inherit currentColor.
  'Z.ai Synapse': {
    label: 'Synapse',
    viewBox: '92 40 836 888',
    id: 'zai-synapse',
  },
  ZenStack: {
    label: 'ZenStack',
    viewBox: '0 0 36 36',
    id: 'zenstack',
  },
}
