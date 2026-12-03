// Simple mentions use @Name. Names with spaces or punctuation use @[Full Name].
const MENTION_PATTERN = /@\[([^\]\n]{1,64})\]|(^|[\s])@([\p{L}\p{N}_.-]{1,32})/gu;
const SIMPLE_NAME = /^[\p{L}\p{N}_.-]+$/u;

export function splitMentions(text = '') {
  const source = String(text);
  const tokens = [];
  let last = 0;
  for (const match of source.matchAll(MENTION_PATTERN)) {
    const index = match.index ?? 0;
    if (match[1] !== undefined) {
      if (index > last) tokens.push({ type: 'text', text: source.slice(last, index) });
      tokens.push({ type: 'mention', name: match[1], text: `@${match[1]}` });
      last = index + match[0].length;
    } else {
      const lead = match[2] || '';
      const name = match[3].replace(/[.]+$/u, '');
      const start = index + lead.length;
      if (start > last) tokens.push({ type: 'text', text: source.slice(last, start) });
      tokens.push({ type: 'mention', name, text: `@${name}` });
      // Trailing sentence punctuation belongs to the surrounding text.
      last = start + name.length + 1;
    }
  }
  if (last < source.length) tokens.push({ type: 'text', text: source.slice(last) });
  return tokens;
}

export function mentionToken(name) {
  const value = String(name || '').trim();
  return SIMPLE_NAME.test(value) ? `@${value}` : `@[${value}]`;
}

export function mentionsName(text, name) {
  const target = String(name || '').trim().toLowerCase();
  if (!target) return false;
  return splitMentions(text).some(token => token.type === 'mention' && token.name.toLowerCase() === target);
}
