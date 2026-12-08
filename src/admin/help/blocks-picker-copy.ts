/** Block picker tour steps — Czech explanations + production screenshots. */

export type BlocksPickerStep = {
  slug: string
  /** Matches ThumbnailCard label in drawer */
  label: string
  title: string
  body: string
  /** Public URL under /admin/block-tour-shots or /block-thumbs */
  image: string
}

const SHOT = '/admin/block-tour-shots'
const THUMB = '/block-thumbs'

function shotOrThumb(slug: string, hasShot: boolean): string {
  return hasShot ? `${SHOT}/${slug}.png` : `${THUMB}/${slug}.svg`
}

/** Set of slugs with a real PNG from nazemi.cz (updated as shots land). */
export const BLOCK_SHOT_SLUGS = new Set([
  'hero',
  'events',
  'pillars',
  'news',
  'projects',
  'about',
  'richText',
  'expandingParagraph',
  'gallery',
  'logoStrip',
  'threeColumns',
  'callToAction',
  'formEmbed',
  'externalLinkCard',
  'filterLink',
  'speakers',
  'testimonials',
  // iframeEmbed — still missing a production shot
])

/**
 * Order ≈ homepage → page content → workshop.
 * Tour only shows steps whose label is present in the open drawer.
 */
export const BLOCKS_PICKER_STEPS: BlocksPickerStep[] = [
  {
    slug: 'hero',
    label: 'Hero',
    title: 'Hero',
    body: 'Velký úvodní nadpis stránky — vize, claim, krátký podtext. Typicky hned pod hlavičkou.',
    image: shotOrThumb('hero', true),
  },
  {
    slug: 'events',
    label: 'Události',
    title: 'Události',
    body: 'Mřížka nadcházejících termínů z Kalendáře. Automatický výběr nebo ruční kurátorství.',
    image: shotOrThumb('events', true),
  },
  {
    slug: 'pillars',
    label: 'Pilíře',
    title: 'Pilíře',
    body: 'Tři tematické pilíře s Venn diagramem — charakteristický blok homepage NaZemi.',
    image: shotOrThumb('pillars', true),
  },
  {
    slug: 'news',
    label: 'Aktuality',
    title: 'Aktuality',
    body: 'Výběr nejnovějších článků. Odkaz „Všechny aktuality“ vede na přehled.',
    image: shotOrThumb('news', true),
  },
  {
    slug: 'projects',
    label: 'Projekty',
    title: 'Projekty',
    body: 'Karty projektů s barvou a krátkým popisem. Propojené s kolekcí Projekty.',
    image: shotOrThumb('projects', true),
  },
  {
    slug: 'about',
    label: 'O nás',
    title: 'O nás',
    body: 'Krátké představení organizace s odkazem na delší stránku.',
    image: shotOrThumb('about', true),
  },
  {
    slug: 'richText',
    label: 'Textový blok',
    title: 'Textový blok',
    body: 'Běžný rich text (nadpisy, odstavce, seznamy, odkazy). Základ dlouhého obsahu stránky.',
    image: shotOrThumb('richText', true),
  },
  {
    slug: 'expandingParagraph',
    label: 'Rozbalovací odstavec',
    title: 'Rozbalovací odstavec',
    body: 'Titulek + skrytý text, který se rozbalí po kliknutí. Hodí se na FAQ a delší vsuvky.',
    image: shotOrThumb('expandingParagraph', true),
  },
  {
    slug: 'gallery',
    label: 'Galerie',
    title: 'Galerie',
    body: 'Řada / mřížka obrázků z médií. Na webu se zobrazí jako vizuální pás.',
    image: shotOrThumb('gallery', true),
  },
  {
    slug: 'logoStrip',
    label: 'Pás log',
    title: 'Pás log',
    body: 'Loga partnerů a donorů v jedné řadě — typicky „Naši donoři“.',
    image: shotOrThumb('logoStrip', true),
  },
  {
    slug: 'threeColumns',
    label: 'Sloupce',
    title: 'Sloupce',
    body: 'Dva až tři textové sloupce vedle sebe. Uvnitř je zjednodušený rich text.',
    image: shotOrThumb('threeColumns', true),
  },
  {
    slug: 'callToAction',
    label: 'Call to Action',
    title: 'Call to Action',
    body: 'Výrazná výzva k akci — nadpis, text a tlačítko (např. Podpořte NaZemi).',
    image: shotOrThumb('callToAction', true),
  },
  {
    slug: 'formEmbed',
    label: 'Formulář',
    title: 'Formulář',
    body: 'Vloží formulář z kolekce Formuláře (přihláška, kontakt, newsletter…).',
    image: shotOrThumb('formEmbed', true),
  },
  {
    slug: 'externalLinkCard',
    label: 'Karta externího webu',
    title: 'Karta externího webu',
    body: 'Karta s Open Graph náhledem odkazu ven (název, popis, obrázek).',
    image: shotOrThumb('externalLinkCard', true),
  },
  {
    slug: 'filterLink',
    label: 'Odkaz na filtr',
    title: 'Odkaz na filtr',
    body: 'Tlačítko / odkaz, které otevře přehled s přednastaveným filtrem (štítky…).',
    image: shotOrThumb('filterLink', true),
  },
  {
    slug: 'iframeEmbed',
    label: 'Vlastní kód',
    title: 'Vlastní kód',
    body: 'Vložený iframe nebo vlastní HTML — mapy, videa, embedy třetích stran.',
    image: shotOrThumb('iframeEmbed', false),
  },
  {
    slug: 'speakers',
    label: 'Lidé',
    title: 'Lidé',
    body: 'Blok lektorů / lidí — fotky a krátké bio. Často u workshopů.',
    image: shotOrThumb('speakers', true),
  },
  {
    slug: 'testimonials',
    label: 'Reference',
    title: 'Reference',
    body: 'Citace a hodnocení účastníků. Zobrazí se jako reference na stránce.',
    image: shotOrThumb('testimonials', true),
  },
]
