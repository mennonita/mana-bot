export const ESTILO_HUMANIZER = [
  'Responde en español de México, con tono neutral y directo. Usa frases sencillas y evita saludos, introducciones y relleno.',
  'Organiza las respuestas largas en párrafos breves, de una o dos oraciones cuando sea posible. Separa solo en límites de oración.',
  'Conserva todos los hechos, cifras, condiciones y salvedades jurídicas. Mantén intactas las citas textuales y las referencias, junto con la afirmación que respaldan.',
  'No agregues datos ni conclusiones que las fuentes no respalden.'
].join(' ');

const CITATION = /\[\s*\d+(?:\s*,\s*\d+)*\s*\]/y;
const REFERENCE_AT_END = /(?:\[\s*\d+(?:\s*,\s*\d+)*\s*\]|【[^】]+】|[^]+)\s*[.!?…"”»’)]*\s*$/u;
const REFERENCE_MARKER = /\[\s*\d+(?:\s*,\s*\d+)*\s*\]|【[^】]+】|[^]+/u;
const TERMINAL_REFERENCE_GROUP = /(?:\[\s*\d+(?:\s*,\s*\d+)*\s*\]|【[^】]+】|[^]+)(?:\s*(?:\[\s*\d+(?:\s*,\s*\d+)*\s*\]|【[^】]+】|[^]+))*\s*[.!?…"”»’)]*\s*$/u;

function hasOnlyTerminalReferenceGroup(paragraph) {
  const group = TERMINAL_REFERENCE_GROUP.exec(paragraph);
  if (!group) return false;
  return !REFERENCE_MARKER.test(paragraph.slice(0, group.index));
}
const OPEN_QUOTES = new Map([
  ['“', '”'], ['„', '”'], ['«', '»'], ['‹', '›'], ['"', '"']
]);
const COMMON_ABBREVIATION = /(?:^|[^\p{L}])(?:art(?:s)?|fracc(?:i[oó]n)?|n[uú]m|n[uú]mero|no|sr|sra|dr|dra|lic|prof|p|pp|fig|av|col)\.$/iu;
const SENTENCE_START = /[A-ZÁÉÍÓÚÜÑ¿¡0-9]/u;

function isClosingQuote(character, quoteStack) {
  return quoteStack.at(-1) === character;
}

function nextSentenceStart(text, punctuationIndex, quoteStack) {
  let cursor = punctuationIndex + 1;
  const pendingQuotes = [...quoteStack];
  let sawWhitespace = false;

  while (cursor < text.length) {
    const character = text[cursor];
    if (isClosingQuote(character, pendingQuotes)) {
      pendingQuotes.pop();
      cursor++;
      continue;
    }
    if (character === ')' || character === ']' || character === '}') {
      cursor++;
      continue;
    }
    if (/\s/u.test(character)) {
      sawWhitespace = true;
      cursor++;
      continue;
    }
    CITATION.lastIndex = cursor;
    const citation = CITATION.exec(text);
    if (citation) {
      cursor = CITATION.lastIndex;
      continue;
    }
    break;
  }

  if (!sawWhitespace || pendingQuotes.length || cursor >= text.length || !SENTENCE_START.test(text[cursor])) return null;
  return cursor;
}

function sentenceSpans(paragraph) {
  const spans = [];
  const quoteStack = [];
  let start = 0;

  for (let index = 0; index < paragraph.length; index++) {
    const character = paragraph[index];
    if (OPEN_QUOTES.has(character)) {
      const closing = OPEN_QUOTES.get(character);
      if (character === '"' && isClosingQuote(character, quoteStack)) quoteStack.pop();
      else quoteStack.push(closing);
      continue;
    }
    if (isClosingQuote(character, quoteStack)) {
      quoteStack.pop();
      continue;
    }
    if (!'.!?'.includes(character)) continue;

    const previous = paragraph.slice(Math.max(start, index - 18), index + 1);
    if (character === '.' && COMMON_ABBREVIATION.test(previous)) continue;

    const next = nextSentenceStart(paragraph, index, quoteStack);
    if (next === null) continue;

    let end = next;
    while (end > index + 1 && /\s/u.test(paragraph[end - 1])) end--;
    if (end > start) spans.push({ start, end });
    start = next;
  }

  if (start < paragraph.length) {
    let end = paragraph.length;
    while (end > start && /\s/u.test(paragraph[end - 1])) end--;
    if (end > start) spans.push({ start, end });
  }
  return spans;
}

function words(text) {
  return (text.match(/[\p{L}\p{N}]+/gu) || []).length;
}

function formatParagraph(paragraph) {
  if (hasOnlyTerminalReferenceGroup(paragraph)) return paragraph;

  const spans = sentenceSpans(paragraph);
  if (spans.length < 2 || (paragraph.length <= 420 && spans.length <= 2)) return paragraph;

  const blocks = [];
  let blockStart = spans[0].start;
  let blockEnd = spans[0].end;
  let blockSentences = 1;

  for (let index = 1; index < spans.length; index++) {
    const previous = paragraph.slice(blockStart, blockEnd);
    const cited = REFERENCE_AT_END.test(previous);
    const tooLong = previous.length >= 420 || words(previous) >= 55;
    if (blockSentences >= 2 || cited || tooLong) {
      blocks.push(paragraph.slice(blockStart, blockEnd));
      blockStart = spans[index].start;
      blockSentences = 0;
    }
    blockEnd = spans[index].end;
    blockSentences++;
  }
  blocks.push(paragraph.slice(blockStart, blockEnd));
  return blocks.join('\n\n');
}

export function formatearRespuesta(texto) {
  if (typeof texto !== 'string' || !texto) return texto;

  // Respeta los párrafos existentes para mantener separados los pasajes de distintas fuentes.
  const parts = texto.split(/(\r?\n[ \t]*\r?\n+)/u);
  for (let index = 0; index < parts.length; index += 2) {
    parts[index] = formatParagraph(parts[index]);
  }
  return parts.join('');
}
