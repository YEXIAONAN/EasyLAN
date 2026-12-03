import { test } from 'node:test';
import assert from 'node:assert/strict';

const { describeFile } = await import(process.env.LOCALCHAT_FILE_TYPES_MODULE);

test('file presentation classifies common extensions without claiming preview support', () => {
  const cases = [
    ['photo.PNG', 'image'],
    ['manual.pdf', 'pdf'],
    ['clip.mp4', 'video'],
    ['voice.mp3', 'audio'],
    ['backup.tar.gz', 'archive'],
    ['server.go', 'code'],
    ['config.json', 'code'],
    ['notes.md', 'doc'],
    ['Dockerfile', 'code'],
    ['unknown.bin', 'file'],
    ['README', 'file'],
  ];
  for (const [name, kind] of cases) {
    assert.equal(describeFile(name).kind, kind, name);
  }
  assert.equal(describeFile('photo.PNG').extension, 'PNG');
  assert.equal(describeFile('Dockerfile').extension, '');
  assert.equal(describeFile('archive.ZIP').label, 'Archive');
});
