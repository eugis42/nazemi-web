# Admin tutorial & tips — copy

Edit titles/bodies below. Keep `id:` lines unchanged (code keys).
When done, ask agent to sync this file into the app.

Format per entry:

```
### human label
- id: machine-id
- where: when / what UI
- title: …
- body: …
```

Tour steps use `step-N` under their tour id.

---

## Account page (Účet)

### Tutorial settings block
- id: account-help-ui
- where: `/admin/account` — section above Payload settings
- heading: Tutorial
- description: Průvodce administrací a tipy u ovládacích prvků. Na mobilu je tutorial vypnutý.
- mobile_note: Tutorial a tipy jsou na mobilu vypnuté. Zapnou se automaticky na větším displeji.
- disable_label: Vypnout tutorial
- reset_button: Obnovit tutorial
- reset_note: Tutorial se znovu nabídne při další návštěvě příslušných stránek.
- storage: account (`payload-preferences` key `nazemi-admin-help`); mobile ≤768px = completely off

---

## Tour opt-in prompts (bottom-right modal)

Buttons (shared): `Teď ne` · `Ano, ukázat`

### Dashboard nav
- id: dashboard-nav
- where: first visit `/admin` (dashboard)
- title: Tutorial administrace?
- body: Krátký průvodce bočním panelem — kde najdete obsah, nastavení a správu. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Document editor panes
- id: document-edit-panes
- where: first edit of stranky / aktuality / kalendar / projekty / workshopy / publikace / lide
- title: Tutorial zprávy stránky?
- body: Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Forms edit
- id: forms-edit
- where: first edit of a Formulář
- title: Tutorial formuláře?
- body: Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Sites edit
- id: sites-edit
- where: first edit of a Web (Sites), including after Navigace/Kontakt/Patička redirect
- title: Tutorial administrace?
- body: Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Media list
- id: media-list
- where: first visit Média list
- title: Tutorial médií?
- body: Jak se orientovat a kde co hledat. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Taxonomy list
- id: taxonomy-list
- where: first visit Témata / Cílové skupiny / Typy publikací list
- title: Tutorial kategorizace?
- body: Témata, cílové skupiny a typy publikací — společné napříč weby. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Lexical editor
- id: lexical-editor
- where: first time a Lexical fixed toolbar is on screen (any collection document with rich text); after route tours if those still pending
- title: Tutorial textového editoru?
- body: Lišta textového editoru: kde formátovat text, přidávat custom bloky a strukturovat obsah. Tutorial můžete obnovit v části Účet → Obnovit tutorial.

### Blocks picker (big Add Block drawer)
- id: blocks-picker
- where: first time Payload blocks drawer opens (page/workshop blocks field — not Lexical toolbar)
- title: Tutorial výběru bloků?
- body: Projdeme jednotlivé typy bloků — co dělají a jak vypadají na webu. Znovu: Účet → Obnovit tutorial.
- note: Step copy lives in `src/admin/help/blocks-picker-copy.ts` (screenshots in `public/admin/block-tour-shots/`)

---

## Tour steps

Driver chrome (shared): `Další` · `Zpět` · `Hotovo` · progress `{{current}} / {{total}}`

### dashboard-nav steps
- where: sidebar + dashboard after accepting dashboard-nav prompt

#### step-1
- title: Boční panel
- body: Tady je celá navigace administrace. Skupiny nahoře patří k vybranému webu, níže jsou společné sekce (média, tagy, správa).

#### step-2
- title: Přepínač webů
- body: Vyberte, který web právě upravujete (hlavní NaZemi nebo sub-web). Obsah ve skupinách „Obsah webu“ a „Nastavení webu“ se filtruje podle této volby.

#### step-3
- title: Obsah webu
- body: Zde je veškerý hlavní obsah vybraného webu.

#### step-4
- title: Formuláře
- body: Vytváření a zpráva formulářů. Najdete zde také přijaté odpovědi / poptávky pro aktuální web.

#### step-5
- title: Nastavení webu
- body: Navigace, kontakt a patička vybraného webu.

#### step-6
- title: Média
- body: Společná knihovna obrázků a souborů pro všechny weby. Tady zpravujete všechny nahrané soubory. Knihovna je sdílená pro všechny weby.

#### step-7
- title: Kategorizace obsahu
- body: Štítky, typy publikací a cílové skupiny workshopů — filtry a taxonomie sdílené napříč všemi weby.

#### step-8
- title: Administrace
- body: Weby, uživatelé a vyhledávací index.

#### step-9
- title: Účet a ovládání panelu
- body: V dolní části panelu najdete odhlášení.

#### step-10
- title: Plocha administrace
- body: Zde se zobrazí obsah sekce z bočního panelu, nebo editor obsahu.

---

### document-edit-panes steps
- where: content document editor

#### step-1
- title: Hlavní sloupec
- body: Tady najdete obsah — je rozdělen do záložek pro lepší přehled (Obsah, CTA, Meta…).

#### step-2
- title: Postranní panel
- body: Web, média, štítky, a definice mateřského webu, kam obsah patří.

#### step-3
- title: Horní lišta
- body: Uložení konceptu, publikace a stav dokumentu. Koncept není veřejný, publikace ano.

#### step-4
- title: Živý náhled
- body: Otevře náhled konceptu na webu bez publikování. Hodí se před zveřejněním.

#### step-5
- title: Verze
- body: Historie uložených stavů — porovnání a obnova starší verze. Ne vždy je poslední verze stejná jak ta publikovaná - zde jednoduše zjistíte aktuální stav.

#### step-6
- title: Přepínač webu
- body: Určuje, na který web patří tento obsah. Patří-li na některý sub-web, můžete jej zde jednoduše zobrazit i na hlavním webu NaZemi. Odkaz na obsah odvede uživatele z hlavního webu na sub-web.

---

### forms-edit steps
- where: Formulář document

#### step-1
- title: Pole formuláře
- body: Zde sestavíte otázky a typy polí.

#### step-2
- title: Po odeslání
- body: Zpráva, která se uživateli zobrazí přímo na stránce, nebo přesměrování na stránku webu.

#### step-3
- title: E-mailová oznámení
- body: Tady nastavte příjemce. Bez e-mailů se po odeslání formuláře neodešle žádná notifikace — odpověď se pouze uloží do Odpovědí.

#### step-4
- title: Web formuláře
- body: Formulář je přiřazen k jednému z webů. Formulář lze použít pouze pro CTA tlačítka stejného webu.

---

### sites-edit steps
- where: Weby document tabs

#### step-1
- title: Obecné
- body: Název, slug, typ webu (hlavní / sub) a způsob zveřejnění (parametr, subdoména, vlastní doména). Pozor, tyto nastavení můžou způsobit nefunkčnost webu, není li na úrovni serveru nastaven správný routing domény nebo subdomény.

#### step-2
- title: Branding
- body: Logo, favicon, barvy webu. Hlavní a doplňkové barvy se propisují do celé administrace a definují, jaké barvy se dají použít pro CTA tlačítka, text nebo pozadí bloků.

#### step-3
- title: Navigace, Kontakt, Patička
- body: Tyto záložky jsou totéž, co položky Navigace / Kontakt / Patička v bočním menu.

#### step-4
- title: Funkcionalita
- body: Povolené sekce a jejich názvy na webu. Vypnutá sekce zmizí z menu i z adminu pro tento web. Sekce můžete pro jednotlivé weby přejmenovat a přidat k nim krátký úvod, aby uživatelé lépe porozuměli obsahu.

#### step-5
- title: Meta
- body: Výchozí SEO webu — titulek, popis, sdílený obrázek, canonical, noindex.

---

### media-list steps
- where: Média collection list

#### step-1
- title: Knihovna médií
- body: Společná pro všechny weby — obrázky a soubory sem nahráváte jednou a používáte napříč obsahem. Média se sem dají také nahrát přímu z editoru obsahu.

#### step-2
- title: Nahrání
- body: Nové soubory přidáte tlačítkem Vytvořit / nahrát.

#### step-3
- title: Hledání a filtry
- body: V seznamu najdete soubory podle názvu. Sloupce a filtry si můžete upravit.

#### step-4
- title: Alt a autorství
- body: U média vyplňte alt (přístupnost) a případně autorství. Prázdný alt se při uložení doplní z názvu souboru, ale je dobré tam mít něco, co dobře popisuje obsah souboru.

---

### taxonomy-list steps
- where: Témata / Cílové skupiny / Typy publikací lists  
- note: step-2 body inserts the current kind (`témata (štítky)` / `cílové skupiny workshopů` / `typy publikací`)

#### step-1
- title: Kategorizace obsahu
- body: Témata, cílové skupiny workshopů a typy publikací jsou společné napříč weby — nemění se přepnutím webu.

#### step-2
- title: Tato kolekce
- body: Právě prohlížíte {kind}. Položky tu spravujete jednou a obsah pak na ně napojíte v editoru obsahu.

#### step-3
- title: Kde se použijí
- body: V editoru aktualit, workshopů, publikací atd. je přiřadíte jako štítky / publikum / typ — filtrují výpisy na webu.

---

### lexical-editor steps
- where: first Lexical fixed toolbar on a document edit/create page

#### step-1
- title: Přidat (+)
- body: Vloží média, odkaz na záznam nebo vodorovnou čáru. Rychlé vložení bez bloků obsahu.

#### step-2
- title: Bloky
- body: Galerie, lidé, sloupce, rozbalovací a další embed bloky — sestavují bohatší obsah stránky.

#### step-3
- title: Text a nadpisy
- body: Odstavec, nadpisy (H2–H6), seznamy a citace. Nadpis první úrovně (H1) je rezervován pro titulek, zde používejte hierarchii od H2.

#### step-4
- title: Barvy textu
- body: Barvy z palety aktuálního webu (v sekci Branding). Označte text a vyberte barvu, nebo výchozí styl.

#### step-5
- title: Pevná mezera
- body: Vloží nezlomitelnou mezeru (non-breaking space) mezi dvě slova, aby se nerozdělily na konci řádku.

---

## Feature tips (i markers)

Tip chrome: minimise · `Rozumím (zavřít)`

### list-view-customize
- where: any collection list toolbar (search / columns / filters)
- title: Vlastní pohled
- body: Sloupce, filtry a hledání si můžete upravit. Nastavení platí zvlášť pro každou kolekci a pro uživatele — admin si je pamatuje.

### doc-live-preview
- where: content editor — live preview toggler
- title: Živý náhled
- body: Zobrazí koncept ve frontendu (draft režim). Nic tím nezveřejníte — jen kontrola před publikací. Pro náhled na nové kartě otevřete malý náhled a zvolte ikonu s diagonální šipkou v horní části náhledu.

### doc-versions
- where: content editor — versions link
- title: Verze
- body: Historie konceptů a publikovaných stavů. Můžete porovnat nebo obnovit starší verzi.

### doc-save-publish
- where: content editor — save draft / publish controls
- title: Koncept a publikace
- body: Uložit koncept = jen v adminu, na webu nevidět. Publikovat = živý obsah. Dokud upravujete, držte koncept.

### doc-tabs
- where: content editor — last tab button  
- note: body is per collection (see below); fallback = `default`
- title: Záložky editoru
- body: (see doc-tabs by collection)

#### doc-tabs / stranky
- body: Záložky dělí stránku na obsah, CTA a meta. Postranní panel drží web, úvodní obrázek a štítky.

#### doc-tabs / aktuality
- body: Záložky: obsah článku, CTA a SEO/meta. Autor a web jsou v postranním panelu.

#### doc-tabs / kalendar
- body: Záložky: Obsah, Místo a program (včetně propojení s workshopem), Call to Action a Meta.

#### doc-tabs / projekty
- body: Záložky: Obsah, Call to Action a Meta. Projekty patří k hlavnímu webu.

#### doc-tabs / workshopy
- body: Záložky: Obsah, Call to Action, Naplánované termíny (propojené události z Kalendáře) a Meta.

#### doc-tabs / publikace
- body: Záložky: obsah publikace, CTA a meta. Typ a štítky najdete v postranním panelu.

#### doc-tabs / lide
- body: Editor člověka je bez záložek — hlavní sloupec a postranní panel (foto, web, štítky).

#### doc-tabs / default
- body: Záložky seskupují pole editoru. Postranní panel drží web, média a taxonomii.

### doc-show-on-main
- where: sub-site content — checkbox „Zobrazit i na hlavním webu“ (marker on label)
- title: Zobrazení na hlavním webu
- body: U sub-webu se položka objeví i v přehledech na hlavním webu NaZemi, ale odkaz vede na sub-web.

### doc-workshop-calendar
- where: Kalendář field Workshop, or Workshopy tab Naplánované termíny
- title: Workshop ↔ kalendář
- body: Zde můžete propojit workshop s událostí z kalendáře. Na stránce workshopu se pak objeví tlačítko "Aktuální termíny" a na stránce kalendáře tlačítko s odkazem na workshop.

### forms-emails
- where: Formulář — emails array field
- title: E-mailová oznámení
- body: Bez alespoň jednoho příjemce v E-mailech se po odeslání formuláře neodešle žádná notifikace.

### form-email-tokens
- where: Formulář — email subject / emails block
- title: Proměnné v e-mailu
- body: {{siteName}}, {{formTitle}} a {{*:table}} jsou zástupné štítky, které se nahradí obsahem z formuláře při odeslání emailu.

### workshop-main-order
- where: Workshopy list while site switcher = hlavní NaZemi
- title: Pořadí na hlavním webu
- body: Na hlavním webu přetahování mění pořadí v přehledu NaZemi (i u položek ze sub-webu). Pořadí na sub-webu zůstane vlastní.

### lide-list-order
- where: Lidé list
- title: Pořadí lidí
- body: Přetahováním řadíte lidi na tomto webu.

### site-settings-redirects
- where: after opening Navigace / Kontakt / Patička (Sites doc with siteSettings=)
- title: Nastavení webu
- body: Navigace, Kontakt a Patička otevřou záložky Webu (Navigace / Kontakt / Patička).

### homepage-field
- where: Stránky — Domovská stránka checkbox (marker on label)
- title: Domovská stránka
- body: Na webu smí být jen jedna. Zapnutím se předchozí domovská odznačí (případně se zkopíruje obsah homepage).

### projekty-main-only
- where: Projekty list or edit
- title: Projekty jen na hlavním webu
- body: Kolekce Projekty patří k hlavnímu webu. U sub-webu v menu není.

### additional-colors
- where: content fields that pick doplňkové barvy (e.g. project colour)
- title: Doplňkové barvy
- body: Paleta pochází z Webu → Branding → Doplňkové barvy. Chybí barva? Přidejte ji tam a uložte web.

### speakers-from-person
- where: workshop block — person → speaker autofill
- title: Lektor z člověka
- body: Vyberte osobu z Lidé — jméno a údaje lektora se předvyplní. Upravíte je jen pro tento blok.

### external-link-og
- where: external link card block — „Načíst Open Graph“
- title: Načíst Open Graph
- body: Po vložení URL tlačítko doplní název, popis a obrázek karty z odkazu (lze pak upravit).

---

## Field description (always visible, not a tip)

### forms emails field (Payload admin.description)
- where: Formulář → E-maily array
- body: Bez vyplněných příjemců se po odeslání formuláře neodešle žádný e-mail — odpověď se jen uloží. Proměnné v předmětu/těle: {{siteName}}, {{formTitle}}, {{*:table}}.
