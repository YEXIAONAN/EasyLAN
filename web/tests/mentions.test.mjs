import { test } from 'node:test';
import assert from 'node:assert/strict';

const { splitMentions, mentionToken, mentionsName } = await import(process.env.LOCALCHAT_MENTIONS_MODULE);

test('simple, bracketed and Chinese mentions are tokenized without treating emails as mentions', () => {
  const tokens = splitMentions('Hi @Alice, see @[John Doe] and @小明. mail a@b.com');
  assert.deepEqual(
    tokens.filter(token => token.type === 'mention').map(token => token.name),
    ['Alice', 'John Doe', '小明'],
  );
  assert.equal(tokens.map(token => token.text).join(''), 'Hi @Alice, see @John Doe and @小明. mail a@b.com');
  assert.equal(tokens.find(token => token.name === 'John Doe')?.text, '@John Doe');
  assert.equal(mentionsName('Hi @[John Doe]', 'John Doe'), true);
  assert.equal(mentionsName('Hi @alice', 'Alice'), true);
  assert.equal(mentionsName('Hi @Alice', 'Bob'), false);
  assert.equal(mentionsName('mail a@b.com', 'b.com'), false);
});

test('mention tokens quote names that cannot be written in the simple form', () => {
  assert.equal(mentionToken('Waiting'), '@Waiting');
  assert.equal(mentionToken('Server-01'), '@Server-01');
  assert.equal(mentionToken('John Doe'), '@[John Doe]');
  assert.equal(mentionToken('小明'), '@小明');
});
