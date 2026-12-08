import { HINT_IDS, TOUR_IDS, type HelpId } from '@/admin/help/storage'

export type TourPromptCopy = {
  id: HelpId
  title: string
  body: string
}

export type FeatureHintDef = {
  id: HelpId
  title: string
  body: string
  /** CSS selectors tried in order; first match wins. */
  selectors: string[]
  side?: 'top' | 'bottom' | 'left' | 'right'
}

export const TOUR_PROMPTS: Record<string, TourPromptCopy> = {
  [TOUR_IDS.dashboardNav]: {
    id: TOUR_IDS.dashboardNav,
    title: 'Tutorial administrace?',
    body: 'Krátký průvodce bočním panelem — kde najdete obsah, nastavení a správu. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.documentEditPanes]: {
    id: TOUR_IDS.documentEditPanes,
    title: 'Tutorial zprávy stránky?',
    body: 'Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.formsEdit]: {
    id: TOUR_IDS.formsEdit,
    title: 'Tutorial formuláře?',
    body: 'Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.sitesEdit]: {
    id: TOUR_IDS.sitesEdit,
    title: 'Tutorial administrace?',
    body: 'Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.mediaList]: {
    id: TOUR_IDS.mediaList,
    title: 'Tutorial médií?',
    body: 'Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.taxonomyList]: {
    id: TOUR_IDS.taxonomyList,
    title: 'Tutorial kategorizace?',
    body: 'Témata, cílové skupiny a typy publikací — společné napříč weby. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.lexicalEditor]: {
    id: TOUR_IDS.lexicalEditor,
    title: 'Tutorial textového editoru?',
    body: 'Lišta textového editoru: kde formátovat text, přidávat custom bloky a strukturovat obsah. Tutorial můžete obnovit v části Účet → Obnovit tutorial.',
  },
  [TOUR_IDS.blocksPicker]: {
    id: TOUR_IDS.blocksPicker,
    title: 'Tutorial výběru bloků?',
    body: 'Projdeme jednotlivé typy bloků — co dělají a jak vypadají na webu. Znovu: Účet → Obnovit tutorial.',
  },
}

/** Per-collection tabs hint body. */
export const DOC_TABS_COPY: Record<string, string> = {
  stranky: 'Záložky dělí stránku na obsah, CTA a meta. Postranní panel drží web, úvodní obrázek a štítky.',
  aktuality: 'Záložky: obsah článku, CTA a SEO/meta. Autor a web jsou v postranním panelu.',
  kalendar:
    'Záložky: Obsah, Místo a program (včetně propojení s workshopem), Call to Action a Meta.',
  projekty: 'Záložky: Obsah, Call to Action a Meta. Projekty patří k hlavnímu webu.',
  workshopy:
    'Záložky: Obsah, Call to Action, Naplánované termíny (propojené události z Kalendáře) a Meta.',
  publikace: 'Záložky: obsah publikace, CTA a meta. Typ a štítky najdete v postranním panelu.',
  lide: 'Editor člověka je bez záložek — hlavní sloupec a postranní panel (foto, web, štítky).',
  default: 'Záložky seskupují pole editoru. Postranní panel drží web, média a taxonomii.',
}

export function tabsHintBody(collectionSlug: string | null): string {
  if (!collectionSlug) return DOC_TABS_COPY.default
  return DOC_TABS_COPY[collectionSlug] ?? DOC_TABS_COPY.default
}

export const FEATURE_HINTS: FeatureHintDef[] = [
  {
    id: HINT_IDS.listViewCustomize,
    title: 'Vlastní pohled',
    body: 'Sloupce, filtry a hledání si můžete upravit. Nastavení platí zvlášť pro každou kolekci a pro uživatele — admin si je pamatuje.',
    selectors: ['.list-controls'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.docLivePreview,
    title: 'Živý náhled',
    body: 'Zobrazí koncept ve frontendu (draft režim). Nic tím nezveřejníte — jen kontrola před publikací. Pro náhled na nové kartě otevřete malý náhled a zvolte ikonu s diagonální šipkou v horní části náhledu.',
    selectors: ['[data-tour="doc-live-preview"]', '.live-preview-toggler'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.docVersions,
    title: 'Verze',
    body: 'Historie konceptů a publikovaných stavů. Můžete porovnat nebo obnovit starší verzi.',
    selectors: ['[data-tour="doc-versions"]', 'a[href*="/versions"]'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.docSavePublish,
    title: 'Koncept a publikace',
    body: 'Uložit koncept = jen v adminu, na webu nevidět. Publikovat = živý obsah. Dokud upravujete, držte koncept.',
    selectors: ['[data-tour="doc-save-publish"]', '.doc-controls__controls'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.docTabs,
    title: 'Záložky editoru',
    body: DOC_TABS_COPY.default,
    // resolveHintAnchor pins marker to the last tab button
    selectors: ['.tabs-field__tabs', '.tabs-field'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.docShowOnMain,
    title: 'Zobrazení na hlavním webu',
    body: 'U sub-webu se položka objeví i v přehledech na hlavním webu NaZemi, ale odkaz vede na sub-web.',
    selectors: ['#field-showOnMainSite', '[data-tour="doc-show-on-main"]'],
    side: 'left',
  },
  {
    id: HINT_IDS.docWorkshopCalendar,
    title: 'Workshop ↔ kalendář',
    body: 'Zde můžete propojit workshop s událostí z kalendáře. Na stránce workshopu se pak objeví tlačítko "Aktuální termíny" a na stránce kalendáře tlačítko s odkazem na workshop.',
    selectors: ['#field-workshop', '#field-scheduledWorkshops', '[data-tour="doc-workshop-calendar"]'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.formsEmails,
    title: 'E-mailová oznámení',
    body: 'Bez alespoň jednoho příjemce v E-mailech se po odeslání formuláře neodešle žádná notifikace.',
    selectors: ['#field-emails'],
    side: 'top',
  },
  {
    id: HINT_IDS.workshopMainOrder,
    title: 'Pořadí na hlavním webu',
    body: 'Na hlavním webu přetahování mění pořadí v přehledu NaZemi (i u položek ze sub-webu). Pořadí na sub-webu zůstane vlastní.',
    selectors: ['.list-controls', '.table', '.collection-list'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.lideListOrder,
    title: 'Pořadí lidí',
    body: 'Přetahováním řadíte lidi na tomto webu.',
    selectors: ['.list-controls', '.table', '.collection-list'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.siteSettingsRedirects,
    title: 'Nastavení webu',
    body: 'Navigace, Kontakt a Patička otevřou záložky Webu (Navigace / Kontakt / Patička).',
    selectors: ['.collection-edit--sites', '.document-fields', '.template-default__wrap'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.homepageField,
    title: 'Domovská stránka',
    body: 'Na webu smí být jen jedna. Zapnutím se předchozí domovská odznačí (případně se zkopíruje obsah homepage).',
    selectors: ['#field-isHomepage'],
    side: 'left',
  },
  {
    id: HINT_IDS.projektyMainOnly,
    title: 'Projekty jen na hlavním webu',
    body: 'Kolekce Projekty patří k hlavnímu webu. U sub-webu v menu není.',
    selectors: ['.list-controls', '.collection-list', '.document-fields'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.additionalColors,
    title: 'Doplňkové barvy',
    body: 'Paleta pochází z Webu → Branding → Doplňkové barvy. Chybí barva? Přidejte ji tam a uložte web.',
    selectors: ['#field-additionalColor', '[id*="additionalColor"]', '[id*="projectColor"]'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.speakersFromPerson,
    title: 'Lektor z člověka',
    body: 'Vyberte osobu z Lidé — jméno a údaje lektora se předvyplní. Upravíte je jen pro tento blok.',
    selectors: ['[data-tour="speakers-from-person"]'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.externalLinkOg,
    title: 'Načíst Open Graph',
    body: 'Po vložení URL tlačítko doplní název, popis a obrázek karty z odkazu (lze pak upravit).',
    selectors: ['[data-tour="external-link-og"]'],
    side: 'bottom',
  },
  {
    id: HINT_IDS.formEmailTokens,
    title: 'Proměnné v e-mailu',
    body: '{{siteName}}, {{formTitle}} a {{*:table}} jsou zástupné štítky, které se nahradí obsahem z formuláře při odeslání emailu.',
    selectors: ['#field-emails__0__subject', '#field-emails'],
    side: 'top',
  },
]
