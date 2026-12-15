/** A piece of a slot's text; `target` when it is a wikilink, as `openWikilink` takes it. */
export interface TextPart {
  text: string;
  target?: string;
}

const WIKILINK = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

export function textParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(WIKILINK)) {
    const [written, target = '', alias] = match;
    parts.push({ text: text.slice(end, match.index) }, { text: alias ?? target, target });
    end = match.index + written.length;
  }
  return [...parts, { text: text.slice(end) }].filter((part) => part.text !== '');
}

export const plainText = (text: string) =>
  textParts(text)
    .map((part) => part.text)
    .join('');
