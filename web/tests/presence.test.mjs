import { test } from 'node:test';
import assert from 'node:assert/strict';

const { diffPresence } = await import(process.env.LOCALCHAT_PRESENCE_MODULE);

const device = (id, username = id) => ({ id, username, ip: '192.168.1.2' });

test('presence diff reports only real joins and leaves, excluding this device', () => {
  const previous = [device('self'), device('a')];
  const current = [device('self'), device('a'), device('b')];
  const added = diffPresence(previous, current, 'self');
  assert.deepEqual(added.joined.map(item => item.id), ['b']);
  assert.deepEqual(added.left, []);
  const removed = diffPresence(current, previous, 'self');
  assert.deepEqual(removed.joined, []);
  assert.deepEqual(removed.left.map(item => item.id), ['b']);
});

test('an empty snapshot reports joins, while identical snapshots report nothing', () => {
  const current = [device('self'), device('a'), device('b')];
  assert.deepEqual(diffPresence([], current, 'self').joined.map(item => item.id), ['a', 'b']);
  assert.deepEqual(diffPresence(current, current, 'self'), { joined: [], left: [] });
});
