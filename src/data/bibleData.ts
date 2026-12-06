import {BibleBook, BibleLanguageCode, BibleVerse, BibleVersionMeta} from '../types/domain';

export const BIBLE_VERSIONS: BibleVersionMeta[] = [
  {
    code: 'en-nkjv',
    name: 'New King James Version (NKJV)',
    nativeName: 'English — NKJV',
    languageLabel: 'English',
    regionLabel: 'NKJV Standard',
    copyright: 'Scripture taken from the New King James Version',
  },
  {
    code: 'de-luther',
    name: 'Lutherbibel (Deutsch)',
    nativeName: 'Deutsch — Luther',
    languageLabel: 'German',
    regionLabel: 'Deutschland',
    copyright: 'Deutsche Bibelgesellschaft',
  },
  {
    code: 'nl-be',
    name: 'Nederlandse Bijbel (België / Vlaanderen)',
    nativeName: 'Nederlands (België)',
    languageLabel: 'Belgian Dutch',
    regionLabel: 'België',
    copyright: 'Vlaamse & Nederlandse Bijbelstichting',
  },
  {
    code: 'tw-akuapem',
    name: 'Akuapem Twi Kronkron Bible',
    nativeName: 'Akuapem Twi',
    languageLabel: 'Ghanaian Akan (Akuapem Twi)',
    regionLabel: 'Ghana',
    copyright: 'Bible Society of Ghana — Akuapem Twi',
  },
];

// Full 66-book canonical map (book numbers 1..66) for seamless pairing of downloaded internet Bible versions
const CANONICAL_66_TUPLES: [nr: number, id: string, en: string, de: string, nl: string, tw: string, ch: number, aliases: string[]][] = [
  [1, 'gen', 'Genesis', '1. Mose', 'Genesis', 'Mose I (Genesis)', 50, ['genesis', 'gen', '1 mose', 'mfiase']],
  [2, 'exo', 'Exodus', '2. Mose', 'Exodus', 'Mose II (Exodus)', 40, ['exodus', 'exo', '2 mose']],
  [3, 'lev', 'Leviticus', '3. Mose', 'Leviticus', 'Mose III (Leviticus)', 27, ['leviticus', 'lev', '3 mose']],
  [4, 'num', 'Numbers', '4. Mose', 'Numeri', 'Mose IV (Numeri)', 36, ['numbers', 'num', 'numeri', '4 mose']],
  [5, 'deu', 'Deuteronomy', '5. Mose', 'Deuteronomium', 'Mose V (Deuteronomium)', 34, ['deuteronomy', 'deut', '5 mose']],
  [6, 'jos', 'Joshua', 'Josua', 'Jozua', 'Yosua', 24, ['joshua', 'josua', 'jozua', 'yosua']],
  [7, 'jdg', 'Judges', 'Richter', 'Rechters', 'Atemmufo', 21, ['judges', 'richter', 'rechters', 'atemmufo']],
  [8, 'rut', 'Ruth', 'Rut', 'Ruth', 'Rut', 4, ['ruth', 'rut']],
  [9, '1sa', '1 Samuel', '1. Samuel', '1 Samuel', '1 Samuel', 31, ['1 samuel', '1sam']],
  [10, '2sa', '2 Samuel', '2. Samuel', '2 Samuel', '2 Samuel', 24, ['2 samuel', '2sam']],
  [11, '1ki', '1 Kings', '1. Könige', '1 Koningen', '1 Ahene', 22, ['1 kings', '1 konige', '1 koningen']],
  [12, '2ki', '2 Kings', '2. Könige', '2 Koningen', '2 Ahene', 25, ['2 kings', '2 konige', '2 koningen']],
  [13, '1ch', '1 Chronicles', '1. Chronik', '1 Kronieken', '1 Beresosem', 29, ['1 chronicles', '1 chronik', '1 kronieken']],
  [14, '2ch', '2 Chronicles', '2. Chronik', '2 Kronieken', '2 Beresosem', 36, ['2 chronicles', '2 chronik', '2 kronieken']],
  [15, 'ezr', 'Ezra', 'Esra', 'Ezra', 'Esra', 10, ['ezra', 'esra']],
  [16, 'neh', 'Nehemiah', 'Nehemia', 'Nehemia', 'Nehemia', 13, ['nehemiah', 'nehemia']],
  [17, 'est', 'Esther', 'Ester', 'Ester', 'Ester', 10, ['esther', 'ester']],
  [18, 'job', 'Job', 'Hiob', 'Job', 'Hiob', 42, ['job', 'hiob']],
  [19, 'psa', 'Psalms', 'Psalmen', 'Psalmen', 'Nnwom', 150, ['psalm', 'psalms', 'psalmen', 'nnwom', 'ps']],
  [20, 'pro', 'Proverbs', 'Sprüche', 'Spreuken', 'Mmebusɛm', 31, ['proverbs', 'prov', 'spruche', 'spreuken', 'mmebusem']],
  [21, 'ecc', 'Ecclesiastes', 'Prediger', 'Prediker', 'Ɔsɛnkafo', 12, ['ecclesiastes', 'prediger', 'prediker']],
  [22, 'sng', 'Song of Solomon', 'Hohelied', 'Hooglied', 'Nnwom Mu Dwom', 8, ['song of solomon', 'hohelied', 'hooglied']],
  [23, 'isa', 'Isaiah', 'Jesaja', 'Jesaja', 'Yesaia', 66, ['isaiah', 'isa', 'jesaja', 'yesaia']],
  [24, 'jer', 'Jeremiah', 'Jeremia', 'Jeremia', 'Yeremia', 52, ['jeremiah', 'jeremia', 'yeremia']],
  [25, 'lam', 'Lamentations', 'Klagelieder', 'Klaagliederen', 'Kwadwom', 5, ['lamentations', 'klagelieder']],
  [26, 'ezk', 'Ezekiel', 'Hesekiel', 'Ezechiël', 'Hesekiel', 48, ['ezekiel', 'hesekiel']],
  [27, 'dan', 'Daniel', 'Daniel', 'Daniël', 'Daniel', 12, ['daniel']],
  [28, 'hos', 'Hosea', 'Hosea', 'Hosea', 'Hosea', 14, ['hosea']],
  [29, 'jol', 'Joel', 'Joel', 'Joël', 'Yoel', 3, ['joel', 'yoel']],
  [30, 'amo', 'Amos', 'Amos', 'Amos', 'Amos', 9, ['amos']],
  [31, 'oba', 'Obadiah', 'Obadja', 'Obadja', 'Obadia', 1, ['obadiah', 'obadja']],
  [32, 'jon', 'Jonah', 'Jona', 'Jona', 'Yona', 4, ['jonah', 'jona', 'yona']],
  [33, 'mic', 'Micah', 'Micha', 'Micha', 'Mika', 7, ['micah', 'micha', 'mika']],
  [34, 'nam', 'Nahum', 'Nahum', 'Nahum', 'Nahum', 3, ['nahum']],
  [35, 'hab', 'Habakkuk', 'Habakuk', 'Habakuk', 'Habakuk', 3, ['habakkuk', 'habakuk']],
  [36, 'zep', 'Zephaniah', 'Zefanja', 'Sefanja', 'Sefania', 3, ['zephaniah', 'zefanja']],
  [37, 'hag', 'Haggai', 'Haggai', 'Haggaï', 'Hagai', 2, ['haggai']],
  [38, 'zec', 'Zechariah', 'Sacharja', 'Zacharia', 'Sakaria', 14, ['zechariah', 'sacharja', 'zacharia']],
  [39, 'mal', 'Malachi', 'Maleachi', 'Maleachi', 'Malaki', 4, ['malachi', 'maleachi', 'malaki']],
  [40, 'mat', 'Matthew', 'Matthäus', 'Matteüs', 'Mateo', 28, ['matthew', 'matt', 'matthaus', 'matteus', 'mateo']],
  [41, 'mrk', 'Mark', 'Markus', 'Marcus', 'Marko', 16, ['mark', 'markus', 'marcus', 'marko']],
  [42, 'luk', 'Luke', 'Lukas', 'Lucas', 'Luka', 24, ['luke', 'lukas', 'lucas', 'luka']],
  [43, 'jhn', 'John', 'Johannes', 'Johannes', 'Yohane', 21, ['john', 'johannes', 'yohane', 'jn']],
  [44, 'act', 'Acts', 'Apostelgeschichte', 'Handelingen', 'Asomafo Nnwuma', 28, ['acts', 'apostelgeschichte', 'handelingen']],
  [45, 'rom', 'Romans', 'Römer', 'Romeinen', 'Romafo', 16, ['romans', 'rom', 'romer', 'romeinen', 'romafo']],
  [46, '1co', '1 Corinthians', '1. Korinther', '1 Korintiërs', '1 Korintofo', 16, ['1 corinthians', '1 korinther', '1 korintiers', '1 korintofo']],
  [47, '2co', '2 Corinthians', '2. Korinther', '2 Korintiërs', '2 Korintofo', 13, ['2 corinthians', '2 korinther', '2 korintiers', '2 korintofo']],
  [48, 'gal', 'Galatians', 'Galater', 'Galaten', 'Galatifo', 6, ['galatians', 'galater', 'galaten', 'galatifo']],
  [49, 'eph', 'Ephesians', 'Epheser', 'Efeziërs', 'Efesofo', 6, ['ephesians', 'epheser', 'efeziers', 'efesofo']],
  [50, 'php', 'Philippians', 'Philipper', 'Filippenzen', 'Filipifo', 4, ['philippians', 'phil', 'philipper', 'filippenzen', 'filipifo']],
  [51, 'col', 'Colossians', 'Kolosser', 'Kolossenzen', 'Kolosefo', 4, ['colossians', 'kolosser', 'kolossenzen']],
  [52, '1th', '1 Thessalonians', '1. Thessalonicher', '1 Tessalonicenzen', '1 Tesalonikafo', 5, ['1 thessalonians', '1 thessalonicher']],
  [53, '2th', '2 Thessalonians', '2. Thessalonicher', '2 Tessalonicenzen', '2 Tesalonikafo', 3, ['2 thessalonians', '2 thessalonicher']],
  [54, '1ti', '1 Timothy', '1. Timotheus', '1 Timoteüs', '1 Timoteo', 6, ['1 timothy', '1 timotheus', '1 timoteus', '1 timoteo']],
  [55, '2ti', '2 Timothy', '2. Timotheus', '2 Timoteüs', '2 Timoteo', 4, ['2 timothy', '2 timotheus', '2 timoteus', '2 timoteo']],
  [56, 'tit', 'Titus', 'Titus', 'Titus', 'Tito', 3, ['titus', 'tito']],
  [57, 'phm', 'Philemon', 'Philemon', 'Filemon', 'Filemon', 1, ['philemon', 'filemon']],
  [58, 'heb', 'Hebrews', 'Hebräer', 'Hebreeën', 'Hebrifo', 13, ['hebrews', 'hebraer', 'hebreeen', 'hebrifo']],
  [59, 'jas', 'James', 'Jakobus', 'Jakobus', 'Yakobo', 5, ['james', 'jakobus', 'yakobo']],
  [60, '1pe', '1 Peter', '1. Petrus', '1 Petrus', '1 Petro', 5, ['1 peter', '1 petrus', '1 petro']],
  [61, '2pe', '2 Peter', '2. Petrus', '2 Petrus', '2 Petro', 3, ['2 peter', '2 petrus', '2 petro']],
  [62, '1jn', '1 John', '1. Johannes', '1 Johannes', '1 Yohane', 5, ['1 john', '1 johannes', '1 yohane']],
  [63, '2jn', '2 John', '2. Johannes', '2 Johannes', '2 Yohane', 1, ['2 john', '2 johannes', '2 yohane']],
  [64, '3jn', '3 John', '3. Johannes', '3 Johannes', '3 Yohane', 1, ['3 john', '3 johannes', '3 yohane']],
  [65, 'jud', 'Jude', 'Judas', 'Judas', 'Yuda', 1, ['jude', 'judas', 'yuda']],
  [66, 'rev', 'Revelation', 'Offenbarung', 'Openbaring', 'Adiyisɛm', 22, ['revelation', 'revelations', 'rev', 'offenbarung', 'openbaring', 'adiyisem']],
];

export const BIBLE_BOOKS: BibleBook[] = CANONICAL_66_TUPLES.map(
  ([nr, id, en, de, nl, tw, chapters, aliases]) => ({
    nr,
    id,
    englishName: en,
    names: {
      'en-nkjv': en,
      'de-luther': de,
      'nl-be': nl,
      'tw-akuapem': tw,
    },
    aliases,
    chapters,
  })
);

export const BOOK_BY_NR = new Map<number, BibleBook>(BIBLE_BOOKS.map((b) => [b.nr, b]));
export const BOOK_BY_ID = new Map<string, BibleBook>(BIBLE_BOOKS.map((b) => [b.id, b]));

type RawVerseTuple = [
  bookId: string,
  chapter: number,
  verse: number,
  texts: Record<'en-nkjv' | 'de-luther' | 'nl-be' | 'tw-akuapem', string>,
];

const RAW_SCRIPTURE: RawVerseTuple[] = [
  [
    'gen',
    1,
    1,
    {
      'en-nkjv': 'In the beginning God created the heavens and the earth.',
      'de-luther': 'Am Anfang schuf Gott Himmel und Erde.',
      'nl-be': 'In het begin schiep God de hemel en de aarde.',
      'tw-akuapem': 'Mfiase no, Onyankopɔn bɔɔ ɔsoro ne asase.',
    },
  ],
  [
    'gen',
    1,
    2,
    {
      'en-nkjv':
        'The earth was without form, and void; and darkness was on the face of the deep. And the Spirit of God was hovering over the face of the waters.',
      'de-luther':
        'Und die Erde war wüst und leer, und Finsternis lag auf der Tiefe; und der Geist Gottes schwebte über dem Wasser.',
      'nl-be':
        'De aarde nu was woest en leeg, en duisternis lag over de watervloed; en de Geest van God zweefde boven het water.',
      'tw-akuapem':
        'Na asase no daa hɔ basaa a biribiara nni so, na sum wɔ ebunu no ani; na Onyankopɔn Honhom retɛw nsu no ani.',
    },
  ],
  [
    'gen',
    1,
    3,
    {
      'en-nkjv': 'Then God said, "Let there be light"; and there was light.',
      'de-luther': 'Und Gott sprach: Es werde Licht! Und es ward Licht.',
      'nl-be': 'En God zei: Laat er licht zijn! En er was licht.',
      'tw-akuapem': 'Na Onyankopɔn kae se: Hann mmra! Na hann bae.',
    },
  ],
  [
    'psa',
    23,
    1,
    {
      'en-nkjv': 'The LORD is my shepherd; I shall not want.',
      'de-luther': 'Der HERR ist mein Hirte, mir wird nichts mangeln.',
      'nl-be': 'De HEER is mijn herder, het ontbreekt mij aan niets.',
      'tw-akuapem': 'Awurade ne me hwɛfo, hwee renhia me.',
    },
  ],
  [
    'psa',
    23,
    2,
    {
      'en-nkjv': 'He makes me to lie down in green pastures; He leads me beside the still waters.',
      'de-luther': 'Er weidet mich auf einer grünen Aue und führet mich zum frischen Wasser.',
      'nl-be': 'Hij doet mij neerliggen in grazige weiden, Hij leidt mij zachtjes naar stille wateren.',
      'tw-akuapem': 'Ɔma meda adidibea frɔmfrɔm so; ogya me kɔ nsu a ɛho dwo ho.',
    },
  ],
  [
    'psa',
    23,
    3,
    {
      'en-nkjv':
        'He restores my soul; He leads me in the paths of righteousness for His name’s sake.',
      'de-luther':
        'Er erquicket meine Seele. Er führet mich auf rechter Straße um seines Namens willen.',
      'nl-be':
        'Hij verkwikt mijn ziel, Hij leidt mij in het spoor van de gerechtigheid, omwille van Zijn naam.',
      'tw-akuapem': 'Odwo me kra, na ne din nti, ogya me fa trenee kwan so.',
    },
  ],
  [
    'psa',
    23,
    4,
    {
      'en-nkjv':
        'Yea, though I walk through the valley of the shadow of death, I will fear no evil; for You are with me; Your rod and Your staff, they comfort me.',
      'de-luther':
        'Und ob ich schon wanderte im finstern Tal, fürchte ich kein Unglück; denn du bist bei mir, dein Stecken und Stab trösten mich.',
      'nl-be':
        'Al ging ik ook door een dal vol schaduw van de dood, ik vrees geen kwaad, want U bent met mij; Uw stok en Uw staf, die vertroosten mij.',
      'tw-akuapem':
        'Sɛ menam sum kabii bon mu mpo a, mensuro bɔne biara, efisɛ wo ne me wɔ hɔ; wo poma ne wo pema kyekye me werɛ.',
    },
  ],
  [
    'psa',
    23,
    5,
    {
      'en-nkjv':
        'You prepare a table before me in the presence of my enemies; You anoint my head with oil; my cup runs over.',
      'de-luther':
        'Du bereitest vor mir einen Tisch im Angesicht meiner Feinde. Du salbest mein Haupt mit Öl und schenkest mir voll ein.',
      'nl-be':
        'U maakt voor mij de tafel gereed voor de ogen van mijn belagers; U zalft mijn hoofd met olie, mijn beker vloeit over.',
      'tw-akuapem':
        'Woto me pon wɔ m’atamfo anim; wode ngo sra me tirim, na me kuruwa yɛ ma bu so.',
    },
  ],
  [
    'psa',
    23,
    6,
    {
      'en-nkjv':
        'Surely goodness and mercy shall follow me all the days of my life; and I will dwell in the house of the LORD forever.',
      'de-luther':
        'Gutes und Barmherzigkeit werden mir folgen mein Leben lang, und ich werde bleiben im Hause des HERRN immerdar.',
      'nl-be':
        'Alleen goedheid en goedertierenheid zullen mij volgen al de dagen van mijn leven. Ik zal in het huis van de HEER blijven tot in lengte van dagen.',
      'tw-akuapem':
        'Ampa ara, adɔe ne adɔeyɛ bedi m’akyi me nkwa nna nyinaa, na mɛtena Awurade fi daa nyinaa.',
    },
  ],
  [
    'psa',
    91,
    1,
    {
      'en-nkjv':
        'He who dwells in the secret place of the Most High shall abide under the shadow of the Almighty.',
      'de-luther':
        'Wer unter dem Schirm des Höchsten sitzt und unter dem Schatten des Allmächtigen bleibt,',
      'nl-be':
        'Wie in de schuilplaats van de Allerhoogste is gezeten, zal overnachten in de schaduw van de Almachtige.',
      'tw-akuapem': 'Nea ɔte Ɔsorosoro no hintabea no bɛtena Tweaduampɔn nwini ase.',
    },
  ],
  [
    'psa',
    91,
    2,
    {
      'en-nkjv':
        'I will say of the LORD, "He is my refuge and my fortress; my God, in Him I will trust."',
      'de-luther':
        'der spricht zu dem HERRN: Meine Zuversicht und meine Burg, mein Gott, auf den ich hoffe.',
      'nl-be':
        'Ik zeg tegen de HEER: Mijn toevlucht en mijn burcht, mijn God, op Wie ik vertrouw!',
      'tw-akuapem':
        'Mɛka akyerɛ Awurade se: Wone me guankɔbea ne m’abandennen, me Nyankopɔn a mede me ho to no so.',
    },
  ],
  [
    'psa',
    100,
    1,
    {
      'en-nkjv': 'Make a joyful shout to the LORD, all you lands!',
      'de-luther': 'Jauchzet dem HERRN, alle Welt!',
      'nl-be': 'Juich voor de HEER, heel de aarde!',
      'tw-akuapem': 'Asase nyinaa, mommɔ ose mma Awurade!',
    },
  ],
  [
    'psa',
    100,
    4,
    {
      'en-nkjv':
        'Enter into His gates with thanksgiving, and into His courts with praise. Be thankful to Him, and bless His name.',
      'de-luther':
        'Gehet zu seinen Toren ein mit Danken, zu seinen Vorhöfen mit Loben; danket ihm, lobet seinen Namen!',
      'nl-be':
        'Ga Zijn poorten binnen met een lofoffer, Zijn voorhoven met een lofzang; loof Hem, prijs Zijn naam.',
      'tw-akuapem':
        'Momfa aseda nhyɛn n’apon mu, na momfa ayeyi nhyɛn n’adiwo hɔ; monna no ase na munhyira ne din.',
    },
  ],
  [
    'pro',
    3,
    5,
    {
      'en-nkjv':
        'Trust in the LORD with all your heart, and lean not on your own understanding;',
      'de-luther': 'Verlass dich auf den HERRN von ganzem Herzen, und verlass dich nicht auf deinen Verstand,',
      'nl-be': 'Vertrouw op de HEER met heel je hart, en steun op je eigen inzicht niet.',
      'tw-akuapem': 'Fa wo koma nyinaa to Awurade so, na mfa wo ho ntweri wo ankasa nhumu.',
    },
  ],
  [
    'pro',
    3,
    6,
    {
      'en-nkjv': 'In all your ways acknowledge Him, and He shall direct your paths.',
      'de-luther': 'sondern gedenke an ihn in allen deinen Wegen, so wird er dich recht führen.',
      'nl-be': 'Ken Hem in al je wegen, dan zal Hij je paden recht maken.',
      'tw-akuapem': 'Hu no w’akwan nyinaa mu, na ɔbɛteɛ w’akwan.',
    },
  ],
  [
    'isa',
    53,
    5,
    {
      'en-nkjv':
        'But He was wounded for our transgressions, He was bruised for our iniquities; the chastisement for our peace was upon Him, and by His stripes we are healed.',
      'de-luther':
        'Aber er ist um unsrer Missetat willen verwundet und um unsrer Sünde willen zerschlagen. Die Strafe liegt auf ihm, auf dass wir Frieden hätten, und durch seine Wunden sind wir geheilt.',
      'nl-be':
        'Maar Hij is om onze overtredingen verwond, om onze ongerechtigheden verbrijzeld. De straf die ons de vrede aanbrengt, was op Hem, en door Zijn striemen is er voor ons genezing gekomen.',
      'tw-akuapem':
        'Nanso yɛn mmaratɔ nti na wopiraa no, na yɛn amumɔyɛ nti na wɔbɔɔ no; yɛn asomdwoe asotwe daa no so, na n’apirakuru mu na yɛanya ayaresa.',
    },
  ],
  [
    'mat',
    5,
    3,
    {
      'en-nkjv': 'Blessed are the poor in spirit, for theirs is the kingdom of heaven.',
      'de-luther': 'Selig sind, die da geistlich arm sind; denn ihrer ist das Himmelreich.',
      'nl-be': 'Zalig zijn de armen van geest, want van hen is het Koninkrijk der hemelen.',
      'tw-akuapem': 'Nhyira ne wɔn a wodi hia honhom mu, na wɔn na ɔsoro ahenni yɛ wɔn dea.',
    },
  ],
  [
    'mat',
    5,
    14,
    {
      'en-nkjv': 'You are the light of the world. A city that is set on a hill cannot be hidden.',
      'de-luther': 'Ihr seid das Licht der Welt. Es kann die Stadt, die auf einem Berge liegt, nicht verborgen sein.',
      'nl-be': 'U bent het licht van de wereld. Een stad die boven op een berg ligt, kan niet verborgen zijn.',
      'tw-akuapem': 'Mone wiase hann. Kurow a ɛda bepɔw so ntumi nhintaw.',
    },
  ],
  [
    'jhn',
    1,
    1,
    {
      'en-nkjv': 'In the beginning was the Word, and the Word was with God, and the Word was God.',
      'de-luther': 'Im Anfang war das Wort, und das Wort war bei Gott, und Gott war das Wort.',
      'nl-be': 'In het begin was het Woord en het Woord was bij God en het Woord was God.',
      'tw-akuapem': 'Mfiase no na Asɛm no wɔ hɔ, na Asɛm no ne Onyankopɔn wɔ hɔ, na Asɛm no yɛ Onyankopɔn.',
    },
  ],
  [
    'jhn',
    1,
    14,
    {
      'en-nkjv':
        'And the Word became flesh and dwelt among us, and we beheld His glory, the glory as of the only begotten of the Father, full of grace and truth.',
      'de-luther':
        'Und das Wort ward Fleisch und wohnte unter uns, und wir sahen seine Herrlichkeit, eine Herrlichkeit als des eingeborenen Sohnes vom Vater, voller Gnade und Wahrheit.',
      'nl-be':
        'En het Woord is vlees geworden en heeft onder ons gewoond, en wij hebben Zijn heerlijkheid gezien, een heerlijkheid als van de Eniggeborene van de Vader, vol van genade en waarheid.',
      'tw-akuapem':
        'Na Asɛm no bɛyɛɛ ɔhonam, na ɔbɛtenaa yɛn mu, na yehuu n’anuonyam, anuonyam a ɛte sɛ Agya no Ba koro de, a adom ne nokware ahyɛ no ma.',
    },
  ],
  [
    'jhn',
    3,
    16,
    {
      'en-nkjv':
        'For God so loved the world that He gave His only begotten Son, that whoever believes in Him should not perish but have everlasting life.',
      'de-luther':
        'Denn also hat Gott die Welt geliebt, dass er seinen eingeborenen Sohn gab, auf dass alle, die an ihn glauben, nicht verloren werden, sondern das ewige Leben haben.',
      'nl-be':
        'Want zo lief heeft God de wereld gehad, dat Hij Zijn eniggeboren Zoon gegeven heeft, opdat ieder die in Hem gelooft, niet verloren gaat, maar eeuwig leven heeft.',
      'tw-akuapem':
        'Na sɛnea Onyankopɔn dɔɔ wiase ni, sɛ ɔde ne Ba a ɔwoo no koro no mae, na obiara a ogye no di no anyera, na wanya daa nkwa.',
    },
  ],
  [
    'jhn',
    3,
    17,
    {
      'en-nkjv':
        'For God did not send His Son into the world to condemn the world, but that the world through Him might be saved.',
      'de-luther':
        'Denn Gott hat seinen Sohn nicht in die Welt gesandt, dass er die Welt richte, sondern dass die Welt durch ihn gerettet werde.',
      'nl-be':
        'Want God heeft Zijn Zoon niet in de wereld gezonden opdat Hij de wereld zou veroordelen, maar opdat de wereld door Hem behouden zou worden.',
      'tw-akuapem':
        'Na Onyankopɔn ansoma ne Ba no amma wiase sɛ ommebu wiase atɛn, na mmom sɛ wiase mfa no so nnya nkwa.',
    },
  ],
  [
    'jhn',
    14,
    1,
    {
      'en-nkjv': 'Let not your heart be troubled; you believe in God, believe also in Me.',
      'de-luther': 'Euer Herz erschrecke nicht! Glaubt an Gott und glaubt an mich!',
      'nl-be': 'Laat uw hart niet in beroering raken; u gelooft in God, geloof ook in Mij.',
      'tw-akuapem': 'Mommma mo koma nntu; munnye Onyankopɔn nni, na munnye me nso nni.',
    },
  ],
  [
    'jhn',
    14,
    2,
    {
      'en-nkjv':
        'In My Father’s house are many mansions; if it were not so, I would have told you. I go to prepare a place for you.',
      'de-luther':
        'In meines Vaters Hause sind viele Wohnungen. Wenn’s nicht so wäre, hätte ich es euch gesagt: Ich gehe hin, euch die Stätte zu bereiten.',
      'nl-be':
        'In het huis van Mijn Vader zijn veel woningen; als dat niet zo was, zou Ik het u gezegd hebben. Ik ga heen om een plaats voor u gereed te maken.',
      'tw-akuapem':
        'M’Agya fi hɔ no, tenabea pii wɔ hɔ; sɛ ɛnte saa a, anka maka makyerɛ mo; merekɔ makosiesie baabi mama mo.',
    },
  ],
  [
    'jhn',
    14,
    3,
    {
      'en-nkjv':
        'And if I go and prepare a place for you, I will come again and receive you to Myself; that where I am, there you may be also.',
      'de-luther':
        'Und wenn ich hingehe, euch die Stätte zu bereiten, will ich wiederkommen und euch zu mir nehmen, auf dass ihr seid, wo ich bin.',
      'nl-be':
        'En als Ik heengegaan ben en plaats voor u gereedgemaakt heb, kom Ik terug en zal u tot Mij nemen, opdat ook u zult zijn waar Ik ben.',
      'tw-akuapem':
        'Na sɛ mekɔ kosiesie baabi mema mo a, mɛsan maba mabɛfa mo makɔ me nkyɛn, na baabi a mewɔ no, mo nso moaba hɔ.',
    },
  ],
  [
    'jhn',
    14,
    6,
    {
      'en-nkjv':
        'Jesus said to him, "I am the way, the truth, and the life. No one comes to the Father except through Me."',
      'de-luther':
        'Jesus spricht zu ihm: Ich bin der Weg und die Wahrheit und das Leben; niemand kommt zum Vater denn durch mich.',
      'nl-be':
        'Jezus zei tegen hem: Ik ben de Weg, de Waarheid en het Leven. Niemand komt tot de Vader dan door Mij.',
      'tw-akuapem':
        'Yesu ka kyerɛɛ no se: Mene kwan ne nokware ne nkwa; obiara mma Agya no nkyɛn, gye sɛ ɔnam me so.',
    },
  ],
  [
    'rom',
    8,
    28,
    {
      'en-nkjv':
        'And we know that all things work together for good to those who love God, to those who are the called according to His purpose.',
      'de-luther':
        'Wir wissen aber, dass denen, die Gott lieben, alle Dinge zum Besten dienen, denen, die nach seinem Ratschluss berufen sind.',
      'nl-be':
        'En wij weten dat voor hen die God liefhebben, alle dingen meewerken ten goede, voor hen namelijk die overeenkomstig Zijn voornemen geroepen zijn.',
      'tw-akuapem':
        'Na yenim sɛ wɔn a wɔdɔ Onyankopɔn no, ade nyinaa di boa wɔn ma ewie yiye, wɔn a wɔafrɛ wɔn sɛnea ne tirimpɔw te no.',
    },
  ],
  [
    'rom',
    8,
    38,
    {
      'en-nkjv':
        'For I am persuaded that neither death nor life, nor angels nor principalities nor powers, nor things present nor things to come,',
      'de-luther':
        'Denn ich bin gewiss, dass weder Tod noch Leben, weder Engel noch Mächte noch Gewalten, weder Gegenwärtiges noch Zukünftiges,',
      'nl-be':
        'Want ik ben ervan overtuigd dat noch dood, noch leven, noch engelen, noch overheden, noch krachten, noch tegenwoordige, noch toekomstige dingen,',
      'tw-akuapem':
        'Efisɛ megye midi yiye sɛ owu oo, nkwa oo, abɔfo oo, mpanyinni oo, nneɛma a ɛwɔ hɔ yi oo, nneɛma a ɛbɛba oo, tumi oo,',
    },
  ],
  [
    '1co',
    13,
    4,
    {
      'en-nkjv':
        'Love suffers long and is kind; love does not envy; love does not parade itself, is not puffed up;',
      'de-luther':
        'Die Liebe ist langmütig und freundlich, die Liebe eifert nicht, die Liebe treibt nicht Mutwillen, sie bläht sich nicht auf,',
      'nl-be':
        'De liefde is geduldig, zij is vriendelijk; de liefde is niet jaloers, de liefde pronkt niet, zij doet niet gewichtig,',
      'tw-akuapem': 'Ɔdɔ wɔ abodwokyɛre, ne yam ye; ɔdɔ nni ahoɔyaw, ɔdɔ nhuruw ne ho, ɔnhoman.',
    },
  ],
  [
    '1co',
    13,
    13,
    {
      'en-nkjv':
        'And now abide faith, hope, love, these three; but the greatest of these is love.',
      'de-luther':
        'Nun aber bleiben Glaube, Hoffnung, Liebe, diese drei; aber die Liebe ist die größte unter ihnen.',
      'nl-be': 'En nu blijven geloof, hoop en liefde, deze drie, maar de meeste van deze is de liefde.',
      'tw-akuapem':
        'Na afei gyidi, anidaso, ɔdɔ, ade abiɛsa yi na ɛtra hɔ; na nea ɛsen ne nyinaa ne ɔdɔ.',
    },
  ],
  [
    'php',
    4,
    6,
    {
      'en-nkjv':
        'Be anxious for nothing, but in everything by prayer and supplication, with thanksgiving, let your requests be made known to God;',
      'de-luther':
        'Sorgt euch um nichts, sondern in allen Dingen lasst eure Bitten in Gebet und Flehen mit Danksagung vor Gott kundwerden!',
      'nl-be':
        'Wees in geen ding bezorgd, maar laat uw verlangens in alles, door bidden en smeken, met dankzegging bekend worden bij God;',
      'tw-akuapem':
        'Munnnwinnwen biribiara nnhaw mo ho, na mmom ade nyinaa mu momfa mpaebɔ ne nkotosrɛ ne aseda mma mo adesrɛ nnu Onyankopɔn asom;',
    },
  ],
  [
    'php',
    4,
    13,
    {
      'en-nkjv': 'I can do all things through Christ who strengthens me.',
      'de-luther': 'Ich vermag alles durch den, der mich mächtig macht.',
      'nl-be': 'Alle dingen zijn mij mogelijk door Christus, Die mij kracht geeft.',
      'tw-akuapem': 'Mitumi meyɛ ade nyinaa wɔ nea ɔhyɛ me den no mu.',
    },
  ],
  [
    'rev',
    14,
    6,
    {
      'en-nkjv':
        'Then I saw another angel flying in the midst of heaven, having the everlasting gospel to preach to those who dwell on the earth—to every nation, tribe, tongue, and people—',
      'de-luther':
        'Und ich sah einen andern Engel fliegen mitten durch den Himmel, der hatte ein ewiges Evangelium zu verkündigen denen, die auf Erden wohnen, allen Nationen und Stämmen und Sprachen und Völkern.',
      'nl-be':
        'En ik zag een andere engel, die hoog aan de hemel vloog. Hij had het eeuwige Evangelie, om dat te verkondigen aan hen die op de aarde wonen, en aan elke natie, stam, taal en volk.',
      'tw-akuapem':
        'Na mihuu ɔbɔfo foforo sɛ ɔnam wim mfinimfini, na okura daa asɛmpa sɛ ɔrekɔka akyerɛ wɔn a wɔtete asase so, ne amanaman ne mmusuakuw ne kasa horow ne nkurɔfo nyinaa,',
    },
  ],
  [
    'rev',
    14,
    7,
    {
      'en-nkjv':
        'saying with a loud voice, "Fear God and give glory to Him, for the hour of His judgment has come; and worship Him who made heaven and earth, the sea and springs of water."',
      'de-luther':
        'Und er sprach mit großer Stimme: Fürchtet Gott und gebet ihm die Ehre; denn die Stunde seines Gerichts ist gekommen! Und betet an den, der gemacht hat Himmel und Erde und Meer und die Wasserquellen!',
      'nl-be':
        'En hij zei met een luide stem: Vrees God en geef Hem eer, want het uur van Zijn oordeel is gekomen. En aanbid Hem Die de hemel, de aarde, de zee en de waterbronnen gemaakt heeft.',
      'tw-akuapem':
        'ɔteɛɛm denneennen se: Munsuro Onyankopɔn na monhyɛ no anuonyam, efisɛ n’atemmu dɔn adu! Na monsom nea ɔyɛɛ ɔsoro ne asase ne po ne asuti no.',
    },
  ],
  [
    'rev',
    14,
    12,
    {
      'en-nkjv':
        'Here is the patience of the saints; here are those who keep the commandments of God and the faith of Jesus.',
      'de-luther':
        'Hier ist Geduld der Heiligen! Hier sind, die da halten die Gebote Gottes und den Glauben an Jesus!',
      'nl-be':
        'Hier zien wij de volharding van de heiligen. Hier komen zij die de geboden van God en het geloof in Jezus in acht nemen.',
      'tw-akuapem':
        'Eha na ahotefo boasetɔ wɔ, wɔn a wodi Onyankopɔn ahyɛde ne Yesu gyidi so no.',
    },
  ],
  [
    'rev',
    21,
    4,
    {
      'en-nkjv':
        'And God will wipe away every tear from their eyes; there shall be no more death, nor sorrow, nor crying. There shall be no more pain, for the former things have passed away.',
      'de-luther':
        'Und Gott wird abwischen alle Tränen von ihren Augen, und der Tod wird nicht mehr sein, noch Leid noch Geschrei noch Schmerz wird mehr sein; denn das Erste ist vergangen.',
      'nl-be':
        'En God zal alle tranen van hun ogen afwissen, en de dood zal er niet meer zijn; ook geen rouw, jammerklacht of moeite zal er meer zijn. Want de eerste dingen zijn voorbijgegaan.',
      'tw-akuapem':
        'Na Onyankopɔn bɛpopa wɔn aniwa mu nusu nyinaa; na owu nni hɔ bio, na awerɛhow ne osu ne ɛyaw nso nni hɔ bio; efisɛ kan nneɛma no atwam.',
    },
  ],
];

export function buildBuiltInBibleVerses(): BibleVerse[] {
  const verses: BibleVerse[] = [];
  const langs: ('en-nkjv' | 'de-luther' | 'nl-be' | 'tw-akuapem')[] = [
    'en-nkjv',
    'de-luther',
    'nl-be',
    'tw-akuapem',
  ];

  for (const [bookId, chapter, verse, texts] of RAW_SCRIPTURE) {
    const book = BOOK_BY_ID.get(bookId);
    if (!book) continue;
    for (const version of langs) {
      verses.push({
        id: `${version}:${bookId}:${chapter}:${verse}`,
        version,
        bookId,
        bookName: book.names[version],
        chapter,
        verse,
        text: texts[version],
      });
    }
  }
  return verses;
}

export function getBookDisplayName(book: BibleBook, version: BibleLanguageCode): string {
  if (version in book.names) {
    return book.names[version as keyof typeof book.names];
  }
  return book.englishName;
}
