import {
  BibleBook,
  BibleLanguageCode,
  BibleVerse,
  Hymn,
  VoiceCommandAction,
} from '../types/domain';

interface InitPayload {
  hymns: Hymn[];
  verses: BibleVerse[];
  books: BibleBook[];
}

type WorkerInbound =
  | {type: 'INIT_INDEX'; payload: InitPayload}
  | {type: 'SEARCH_HYMNS'; requestId: number; query: string}
  | {type: 'SEARCH_BIBLE'; requestId: number; query: string; version: BibleLanguageCode}
  | {
      type: 'PARSE_VOICE_COMMAND';
      requestId: number;
      transcript: string;
      activeVersion: BibleLanguageCode;
    };

let indexedHymns: Hymn[] = [];
let indexedVerses: BibleVerse[] = [];
let indexedBooks: BibleBook[] = [];

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  twenty: 20,
  hundred: 100,
  eins: 1,
  zwei: 2,
  drei: 3,
  een: 1,
  twee: 2,
  drie: 3,
  baako: 1,
  mmienu: 2,
  mmiensa: 3,
};

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function replaceSpokenNumbers(text: string): string {
  return text.replace(/\b([a-z]+)\b/gi, (word) => {
    const val = NUMBER_WORDS[word.toLowerCase()];
    return val !== undefined ? String(val) : word;
  });
}

function parseVoiceCommand(
  rawTranscript: string,
  activeVersion: BibleLanguageCode
): VoiceCommandAction {
  const cleaned = replaceSpokenNumbers(normalizeText(rawTranscript));

  // 1. Transport & Stage Navigation Commands
  if (
    /\b(next verse|next stanza|next slide|next passage|next scripture|next text|next reading|forward|nächster|volgende|di hɔ)\b/.test(
      cleaned
    )
  ) {
    return {
      type: 'NEXT_SLIDE',
      rawTranscript,
      confidence: 0.96,
      summary: 'Advance to next verse, scripture, or stanza',
    };
  }
  if (
    /\b(previous verse|previous stanza|previous passage|previous scripture|previous text|previous reading|prev|go back|zurück|vorige)\b/.test(
      cleaned
    )
  ) {
    return {
      type: 'PREV_SLIDE',
      rawTranscript,
      confidence: 0.96,
      summary: 'Return to previous verse, scripture, or stanza',
    };
  }
  if (/\b(blank screen|clear screen|blackout|hide screen)\b/.test(cleaned)) {
    return {
      type: 'BLANK_STAGE',
      rawTranscript,
      confidence: 0.95,
      summary: 'Blank presentation stage',
    };
  }
  if (/\b(show stage|show screen|unblank|resume screen)\b/.test(cleaned)) {
    return {
      type: 'UNBLANK_STAGE',
      rawTranscript,
      confidence: 0.95,
      summary: 'Restore presentation stage',
    };
  }
  if (/\b(pause|halt|pauze)\b/.test(cleaned)) {
    return {
      type: 'PAUSE_AUDIO',
      rawTranscript,
      confidence: 0.95,
      summary: 'Pause hymn playback',
    };
  }
  if (/\b(stop music|stop audio|stop hymn|stop)\b/.test(cleaned) && !/\bhymn\s+\d+/.test(cleaned)) {
    return {
      type: 'STOP_AUDIO',
      rawTranscript,
      confidence: 0.93,
      summary: 'Stop hymn audio',
    };
  }
  if (/^(play|resume|continue|start music|play audio|play track)$/.test(cleaned)) {
    return {
      type: 'PLAY_AUDIO',
      rawTranscript,
      confidence: 0.92,
      summary: 'Resume hymn audio playback',
    };
  }

  // 2. SDA Hymn Vocal Command (e.g. "SDA Hymn 530", "Hymn 100", "Sing number 214")
  // Never auto-play audio track on vocal hymn presentation; present lyrics only.
  const hymnMatch = cleaned.match(
    /\b(?:sda\s*)?(?:hymn|hymnal|gesang|gezang|song|number|no|nnwom)\s*(?:number|no\.?)?\s*(\d{1,3})\b/
  );
  if (hymnMatch) {
    const hymnNumber = parseInt(hymnMatch[1], 10);
    return {
      type: 'PRESENT_HYMN',
      rawTranscript,
      confidence: 0.97,
      hymnNumber,
      autoPlayAudio: false,
      summary: `Present SDA Hymn #${hymnNumber} lyrics (audio manual)`,
    };
  }

  // Check if user spoke a hymn title (English or Twi) directly ("Great Is Thy Faithfulness" or "Wo Nokwaredi So")
  for (const h of indexedHymns) {
    const normTitle = normalizeText(h.title);
    const normTwTitle = h.twTitle ? normalizeText(h.twTitle) : '';
    if (
      (normTitle.length > 6 && cleaned.includes(normTitle)) ||
      (normTwTitle.length > 5 && cleaned.includes(normTwTitle))
    ) {
      return {
        type: 'PRESENT_HYMN',
        rawTranscript,
        confidence: 0.9,
        hymnNumber: h.number,
        autoPlayAudio: false,
        summary: `Present SDA Hymn #${h.number}: ${h.twTitle || h.title}`,
      };
    }
  }

  // 3. Bible Verse Vocal Command (Multilingual: English, German, Belgian Dutch, Akuapem & Asante Twi)
  let detectedVersion: BibleLanguageCode = activeVersion;
  if (/\b(german|deutsch|luther)\b/.test(cleaned)) detectedVersion = 'de-luther';
  else if (/\b(dutch|belgium|belgian|nederlands|vlaams)\b/.test(cleaned)) detectedVersion = 'nl-be';
  else if (/\b(asante)\b/.test(cleaned)) detectedVersion = 'web:asna';
  else if (/\b(twi|akuapem|akan|ghana)\b/.test(cleaned)) detectedVersion = 'tw-akuapem';
  else if (/\b(english|nkjv)\b/.test(cleaned)) detectedVersion = 'en-nkjv';

  for (const book of indexedBooks) {
    const allNames = [
      normalizeText(book.englishName),
      ...Object.values(book.names).map(normalizeText),
      ...book.aliases.map(normalizeText),
    ];
    // Sort longest first so "1 corinthians" matches before shorter fragments
    allNames.sort((a, b) => b.length - a.length);

    for (const alias of allNames) {
      if (!alias) continue;
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const bookRegex = new RegExp(`\\b${escaped}\\b(?:\\s+chapter)?\\s+(\\d{1,3})(?:\\s*(?::|verse|vers|v|ti|kyekyɛmu|and)\\s*(\\d{1,3}))?`);
      const m = cleaned.match(bookRegex);
      if (m) {
        const chapter = parseInt(m[1], 10);
        const verse = m[2] ? parseInt(m[2], 10) : 1;
        const bookLabel =
          (book.names as Record<string, string>)[detectedVersion] ?? book.englishName;
        return {
          type: 'PRESENT_BIBLE',
          rawTranscript,
          confidence: 0.96,
          bookId: book.id,
          chapter,
          verse,
          version: detectedVersion,
          summary: `Present ${bookLabel} ${chapter}:${verse}`,
        };
      }
    }
  }

  // Fallback bare digits treated as hymn number if user just says "530" or "214"
  const bareNum = cleaned.match(/^(\d{1,3})$/);
  if (bareNum) {
    const num = parseInt(bareNum[1], 10);
    if (num >= 1 && num <= 695) {
      return {
        type: 'PRESENT_HYMN',
        rawTranscript,
        confidence: 0.82,
        hymnNumber: num,
        autoPlayAudio: false,
        summary: `Present SDA Hymn #${num} lyrics`,
      };
    }
  }

  return {
    type: 'UNKNOWN',
    rawTranscript,
    confidence: 0,
    summary: `Unrecognized voice phrase: "${rawTranscript}"`,
  };
}

self.onmessage = (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;

  if (msg.type === 'INIT_INDEX') {
    indexedHymns = msg.payload.hymns;
    indexedVerses = msg.payload.verses;
    indexedBooks = msg.payload.books;
    self.postMessage({type: 'INDEX_READY', hymnCount: indexedHymns.length, verseCount: indexedVerses.length});
    return;
  }

  if (msg.type === 'SEARCH_HYMNS') {
    const q = normalizeText(msg.query);
    if (!q) {
      self.postMessage({
        type: 'SEARCH_HYMNS_RESULT',
        requestId: msg.requestId,
        numbers: indexedHymns.map((h) => h.number),
      });
      return;
    }

    const matchedNumbers = indexedHymns
      .filter((h) => {
        if (String(h.number).includes(q)) return true;
        if (normalizeText(h.title).includes(q)) return true;
        if (h.twTitle && normalizeText(h.twTitle).includes(q)) return true;
        if (normalizeText(h.category).includes(q)) return true;
        if (h.stanzas.some((s) => s.lines.some((line) => normalizeText(line).includes(q)))) {
          return true;
        }
        return (
          h.twStanzas?.some((s) => s.lines.some((line) => normalizeText(line).includes(q))) ?? false
        );
      })
      .map((h) => h.number);

    self.postMessage({
      type: 'SEARCH_HYMNS_RESULT',
      requestId: msg.requestId,
      numbers: matchedNumbers,
    });
    return;
  }

  if (msg.type === 'SEARCH_BIBLE') {
    const q = normalizeText(msg.query);
    const pool = indexedVerses.filter((v) => v.version === msg.version);
    if (!q) {
      self.postMessage({
        type: 'SEARCH_BIBLE_RESULT',
        requestId: msg.requestId,
        ids: pool.slice(0, 60).map((v) => v.id),
      });
      return;
    }

    // Check if query is a reference like "john 3:16" or "psalm 23"
    const refMatch = q.match(/^([1-3]?\s*[a-zäöüɛɔ.]+)\s+(\d+)(?::(\d+))?/i);
    if (refMatch) {
      const bookQuery = normalizeText(refMatch[1]);
      const ch = parseInt(refMatch[2], 10);
      const vs = refMatch[3] ? parseInt(refMatch[3], 10) : null;
      const matchingBookIds = new Set(
        indexedBooks
          .filter(
            (b) =>
              normalizeText(b.englishName).includes(bookQuery) ||
              Object.values(b.names).some((n) => normalizeText(n).includes(bookQuery)) ||
              b.aliases.some((a) => normalizeText(a).includes(bookQuery))
          )
          .map((b) => b.id)
      );

      if (matchingBookIds.size > 0) {
        const ids = pool
          .filter(
            (v) =>
              matchingBookIds.has(v.bookId) &&
              v.chapter === ch &&
              (vs === null || v.verse === vs)
          )
          .map((v) => v.id);
        self.postMessage({type: 'SEARCH_BIBLE_RESULT', requestId: msg.requestId, ids});
        return;
      }
    }

    const ids = pool
      .filter(
        (v) =>
          normalizeText(v.text).includes(q) ||
          normalizeText(v.bookName).includes(q) ||
          `${v.chapter}:${v.verse}`.includes(q)
      )
      .slice(0, 80)
      .map((v) => v.id);

    self.postMessage({type: 'SEARCH_BIBLE_RESULT', requestId: msg.requestId, ids});
    return;
  }

  if (msg.type === 'PARSE_VOICE_COMMAND') {
    const action = parseVoiceCommand(msg.transcript, msg.activeVersion);
    self.postMessage({
      type: 'VOICE_COMMAND_RESULT',
      requestId: msg.requestId,
      action,
    });
  }
};
