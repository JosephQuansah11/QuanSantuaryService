import {BOOK_BY_NR} from '../data/bibleData';
import {
  BibleVerse,
  BibleVersionMeta,
  InternetBibleCatalogEntry,
} from '../types/domain';
import {offlineStore} from './OfflineStore';

const GETBIBLE_CATALOG_URL = 'https://api.getbible.net/v2/translations.json';

interface GetBibleFullResponse {
  translation: string;
  abbreviation: string;
  lang: string;
  language: string;
  books: {
    nr: number;
    name: string;
    chapters: {
      chapter: number;
      verses: {
        chapter: number;
        verse: number;
        text: string;
      }[];
    }[];
  }[];
}

// Complete Asante Twi & Akuapem Twi online Bible modules (from Beblia Holy-Bible-XML-Format)
export const TWI_ONLINE_BIBLES: InternetBibleCatalogEntry[] = [
  {
    abbreviation: 'asna',
    translation: 'Asante Twi Nkwa Asɛm (Biblica 2020)',
    lang: 'tw',
    language: 'Asante Twi (Ghana)',
    sourceType: 'beblia-xml',
    sourceUrl: 'https://cdn.jsdelivr.net/gh/Beblia/Holy-Bible-XML-Format@master/TwiAsanteBible.xml',
    fallbackUrl: 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/TwiAsanteBible.xml',
  },
  {
    abbreviation: 'aswdc',
    translation: 'Asante Twi Twerɛ Kronkron (Bible Society of Ghana 2017)',
    lang: 'tw',
    language: 'Asante Twi (Ghana)',
    sourceType: 'beblia-xml',
    sourceUrl: 'https://cdn.jsdelivr.net/gh/Beblia/Holy-Bible-XML-Format@master/TwiKronkronBible.xml',
    fallbackUrl: 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/TwiKronkronBible.xml',
  },
  {
    abbreviation: 'asw',
    translation: 'New Revised Asante Twi Bible (BSG 2012)',
    lang: 'tw',
    language: 'Asante Twi (Ghana)',
    sourceType: 'beblia-xml',
    sourceUrl: 'https://cdn.jsdelivr.net/gh/Beblia/Holy-Bible-XML-Format@master/TwiRevisedBible.xml',
    fallbackUrl: 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/TwiRevisedBible.xml',
  },
  {
    abbreviation: 'akna',
    translation: 'Akuapem Twi Nkwa Asɛm (Biblica 2020)',
    lang: 'tw',
    language: 'Akuapem Twi (Ghana)',
    sourceType: 'beblia-xml',
    sourceUrl: 'https://cdn.jsdelivr.net/gh/Beblia/Holy-Bible-XML-Format@master/TwiAkuapemBible.xml',
    fallbackUrl: 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/TwiAkuapemBible.xml',
  },
  {
    abbreviation: 'atwdb',
    translation: 'Revised Akuapem Twi Kyerɛw Kronkron (BSG 2017)',
    lang: 'tw',
    language: 'Akuapem Twi (Ghana)',
    sourceType: 'beblia-xml',
    sourceUrl: 'https://cdn.jsdelivr.net/gh/Beblia/Holy-Bible-XML-Format@master/TwiDCBible.xml',
    fallbackUrl: 'https://raw.githubusercontent.com/Beblia/Holy-Bible-XML-Format/master/TwiDCBible.xml',
  },
];

// Curated featured list combining every Asante/Akuapem Twi version + top international translations
export const FEATURED_INTERNET_BIBLES: InternetBibleCatalogEntry[] = [
  ...TWI_ONLINE_BIBLES,
  {abbreviation: 'kjv', translation: 'King James Version (1769)', lang: 'en', language: 'English', sourceType: 'getbible'},
  {abbreviation: 'web', translation: 'World English Bible', lang: 'en', language: 'English', sourceType: 'getbible'},
  {abbreviation: 'asv', translation: 'American Standard Version (1901)', lang: 'en', language: 'English', sourceType: 'getbible'},
  {abbreviation: 'schlachter', translation: 'Schlachter (1951)', lang: 'de', language: 'German', sourceType: 'getbible'},
  {abbreviation: 'elberfelder1905', translation: 'Elberfelder (1905)', lang: 'de', language: 'German', sourceType: 'getbible'},
  {abbreviation: 'luther1545', translation: 'Lutherbibel (1545)', lang: 'de', language: 'German', sourceType: 'getbible'},
  {abbreviation: 'statenvertaling', translation: 'Dutch Staten Vertaling', lang: 'nl', language: 'Dutch', sourceType: 'getbible'},
  {abbreviation: 'canisius', translation: 'Petrus Canisius Vertaling', lang: 'nl', language: 'Dutch', sourceType: 'getbible'},
  {abbreviation: 'ls1910', translation: 'Louis Segond (1910)', lang: 'fr', language: 'French', sourceType: 'getbible'},
  {abbreviation: 'valera', translation: 'Reina Valera (1909)', lang: 'es', language: 'Spanish', sourceType: 'getbible'},
];

export async function fetchInternetBibleCatalog(): Promise<InternetBibleCatalogEntry[]> {
  const resp = await fetch(GETBIBLE_CATALOG_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Bible catalog (${resp.status})`);
  }
  const raw = (await resp.json()) as Record<
    string,
    {
      translation?: string;
      abbreviation?: string;
      lang?: string;
      language?: string;
      description?: string;
    }
  >;

  const remoteEntries: InternetBibleCatalogEntry[] = Object.entries(raw)
    .map(([key, item]) => ({
      abbreviation: item.abbreviation || key,
      translation: item.translation || key.toUpperCase(),
      lang: item.lang || 'en',
      language: item.language || 'Other',
      description: item.description,
      sourceType: 'getbible' as const,
    }))
    .sort((a, b) => a.language.localeCompare(b.language) || a.translation.localeCompare(b.translation));

  return [...TWI_ONLINE_BIBLES, ...remoteEntries];
}

function parseBebliaXmlToVerses(
  xmlText: string,
  versionCode: string,
  isAsanteOrTwi: boolean
): BibleVerse[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'application/xml');
  const books = doc.getElementsByTagName('book');
  const verses: BibleVerse[] = [];

  for (let bi = 0; bi < books.length; bi++) {
    const bookEl = books[bi];
    const bookNr = Number(bookEl.getAttribute('number'));
    const canonical = BOOK_BY_NR.get(bookNr);
    if (!canonical) continue;

    const bookId = canonical.id;
    const bookName = isAsanteOrTwi
      ? canonical.names['tw-akuapem']
      : canonical.englishName;

    const chapters = bookEl.getElementsByTagName('chapter');
    for (let ci = 0; ci < chapters.length; ci++) {
      const chEl = chapters[ci];
      const chapterNum = Number(chEl.getAttribute('number'));
      const verseEls = chEl.getElementsByTagName('verse');
      for (let vi = 0; vi < verseEls.length; vi++) {
        const vsEl = verseEls[vi];
        const verseNum = Number(vsEl.getAttribute('number'));
        const text = (vsEl.textContent || '').trim();
        if (!text) continue;
        verses.push({
          id: `${versionCode}:${bookId}:${chapterNum}:${verseNum}`,
          version: versionCode,
          bookId,
          bookName,
          chapter: chapterNum,
          verse: verseNum,
          text,
        });
      }
    }
  }
  return verses;
}

export async function downloadInternetBibleVersion(
  entry: InternetBibleCatalogEntry,
  onStatus?: (message: string) => void
): Promise<{meta: BibleVersionMeta; verses: BibleVerse[]}> {
  const abbr = entry.abbreviation.toLowerCase();
  const versionCode = `web:${abbr}`;
  let verses: BibleVerse[] = [];
  let translationTitle = entry.translation;

  if (entry.sourceType === 'beblia-xml' && entry.sourceUrl) {
    onStatus?.(`Downloading ${entry.translation} from online repository...`);
    let resp = await fetch(entry.sourceUrl);
    if (!resp.ok && entry.fallbackUrl) {
      resp = await fetch(entry.fallbackUrl);
    }
    if (!resp.ok) {
      throw new Error(`Could not download ${entry.translation} (${resp.status})`);
    }
    onStatus?.(`Parsing ${entry.translation} books & chapters...`);
    const xmlText = await resp.text();
    verses = parseBebliaXmlToVerses(xmlText, versionCode, true);
  } else {
    onStatus?.(`Downloading ${entry.translation} from internet...`);
    const resp = await fetch(`https://api.getbible.net/v2/${encodeURIComponent(abbr)}.json`);
    if (!resp.ok) {
      throw new Error(`Could not download ${entry.translation} (${resp.status})`);
    }
    onStatus?.(`Parsing & indexing ${entry.translation} chapters...`);
    const payload = (await resp.json()) as GetBibleFullResponse;
    translationTitle = payload.translation || entry.translation;

    for (const b of payload.books || []) {
      const canonical = BOOK_BY_NR.get(b.nr);
      const bookId = canonical ? canonical.id : `b${b.nr}`;
      const bookName = b.name || canonical?.englishName || `Book ${b.nr}`;

      for (const ch of b.chapters || []) {
        for (const vs of ch.verses || []) {
          verses.push({
            id: `${versionCode}:${bookId}:${vs.chapter}:${vs.verse}`,
            version: versionCode,
            bookId,
            bookName,
            chapter: vs.chapter,
            verse: vs.verse,
            text: vs.text.trim(),
          });
        }
      }
    }
  }

  const meta: BibleVersionMeta = {
    code: versionCode,
    name: translationTitle,
    nativeName: `${entry.language.replace(' (Ghana)', '')} — ${abbr.toUpperCase()}`,
    languageLabel: entry.language,
    regionLabel: 'Downloaded Online',
    copyright: translationTitle,
    isDownloaded: true,
    verseCount: verses.length,
  };

  onStatus?.(`Saving ${verses.length.toLocaleString()} verses to IndexedDB for offline use...`);
  await offlineStore.saveCustomBibleVerses(verses);

  const existingInstalled =
    (await offlineStore.getSetting<BibleVersionMeta[]>('installedInternetBibles')) ?? [];
  const nextInstalled = [...existingInstalled.filter((m) => m.code !== meta.code), meta];
  await offlineStore.setSetting('installedInternetBibles', nextInstalled);

  await offlineStore.saveOfflinePack({
    id: `bible:${meta.code}`,
    label: `${meta.name} (${meta.languageLabel})`,
    kind: 'bible',
    itemCount: verses.length,
    sizeEstimateKb: Math.round((JSON.stringify(verses).length / 1024) * 10) / 10,
    downloaded: true,
    updatedAt: Date.now(),
  });

  return {meta, verses};
}
