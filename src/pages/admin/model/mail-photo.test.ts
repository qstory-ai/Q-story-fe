import assert from 'node:assert/strict';
import test from 'node:test';
import { insertPhoto, photoKeysIn, photoMarkProblem, photoToken, sizeLabel, splitPhotos } from './mail-photo';

test('splitPhotos keeps text around photos in order', () => {
  assert.deepEqual(splitPhotos('앞 글\n[사진:abcd2345 https://qstory.ai.kr]\n뒤 글'), [
    { kind: 'text', text: '앞 글' },
    { kind: 'photo', key: 'abcd2345', link: 'https://qstory.ai.kr' },
    { kind: 'text', text: '뒤 글' },
  ]);
  assert.deepEqual(splitPhotos('글만'), [{ kind: 'text', text: '글만' }]);
});

test('photoMarkProblem catches malformed marks only', () => {
  assert.equal(photoMarkProblem('[사진:abcd2345] 그리고 [사진:zz99zz99 https://a.kr/b?c=1]'), '');
  assert.match(photoMarkProblem('[사진:abc]'), /모양이 틀렸어요/);
  assert.match(photoMarkProblem('[사진:abcd2345 http://a.kr]'), /모양이 틀렸어요/);
  assert.match(photoMarkProblem('[사진:abcd2345'), /모양이 틀렸어요/);
});

test('insertPhoto puts the mark on its own line', () => {
  assert.deepEqual(insertPhoto('가나다', 1, 1, '[사진:abcd2345]'), { text: '가\n[사진:abcd2345]\n나다', caret: 15 });
  assert.deepEqual(insertPhoto('', 0, 0, '[사진:abcd2345]'), { text: '[사진:abcd2345]', caret: 13 });
  assert.equal(insertPhoto('위\n\n아래', 2, 2, '[사진:abcd2345]').text, '위\n[사진:abcd2345]\n아래');
});

test('photoToken and keys', () => {
  assert.equal(photoToken('abcd2345'), '[사진:abcd2345]');
  assert.equal(photoToken('abcd2345', ' https://a.kr '), '[사진:abcd2345 https://a.kr]');
  assert.deepEqual(photoKeysIn('[사진:abcd2345] [사진:abcd2345] [사진:zz99zz99]'), ['abcd2345', 'zz99zz99']);
  assert.equal(sizeLabel(2048), '2KB');
  assert.equal(sizeLabel(1.5 * 1024 * 1024), '1.5MB');
});
