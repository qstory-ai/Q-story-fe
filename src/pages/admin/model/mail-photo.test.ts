import assert from 'node:assert/strict';
import test from 'node:test';
import {
  insertPhoto, movePhoto, parsePhotoOptions, photoKeysIn, photoMarkProblem, photoMarksIn, photoToken, removePhoto, sizeLabel, splitPhotos, updatePhoto,
} from './mail-photo';

test('splitPhotos keeps text around photos in order', () => {
  assert.deepEqual(splitPhotos('앞 글\n[사진:abcd2345 https://qstory.ai.kr]\n뒤 글'), [
    { kind: 'text', text: '앞 글' },
    { kind: 'photo', key: 'abcd2345', align: 'center', width: null, link: 'https://qstory.ai.kr' },
    { kind: 'text', text: '뒤 글' },
  ]);
  assert.deepEqual(splitPhotos('글만'), [{ kind: 'text', text: '글만' }]);
});

test('layout options are read in any order like the server', () => {
  assert.deepEqual(parsePhotoOptions(' 50% https://a.kr 왼쪽'), { align: 'left', width: 50, link: 'https://a.kr' });
  assert.deepEqual(parsePhotoOptions(''), { align: 'center', width: null, link: null });
  for (const bad of ['위쪽', '왼쪽 오른쪽', '5%', '120%', '50% 30%', 'http://a.kr']) assert.equal(parsePhotoOptions(bad), null, bad);
});

test('photoMarkProblem catches malformed marks only', () => {
  assert.equal(photoMarkProblem('[사진:abcd2345] 그리고 [사진:zz99zz99 오른쪽 30% https://a.kr/b?c=1]'), '');
  assert.match(photoMarkProblem('[사진:abc]'), /모양이 틀렸어요/);
  assert.match(photoMarkProblem('[사진:abcd2345 http://a.kr]'), /모양이 틀렸어요/);
  assert.match(photoMarkProblem('[사진:abcd2345 위쪽]'), /모양이 틀렸어요/);
  assert.match(photoMarkProblem('[사진:abcd2345'), /모양이 틀렸어요/);
});

test('checking marks does not make later lookups skip photos', () => {
  const text = '첫 문단\n\n[사진:aaaa1111]\n\n둘째 문단\n\n[사진:bbbb2222 오른쪽 50%]';
  assert.equal(photoMarkProblem(text), '');
  assert.deepEqual(photoMarksIn(text).map(mark => mark.key), ['aaaa1111', 'bbbb2222']);
  assert.equal(splitPhotos('[사진:aaaa1111]')[0].kind, 'photo');
  assert.equal(movePhoto(text, 0, 1), '첫 문단\n\n둘째 문단\n[사진:aaaa1111]\n\n[사진:bbbb2222 오른쪽 50%]');
});

test('insertPhoto puts the mark on its own line', () => {
  assert.deepEqual(insertPhoto('가나다', 1, 1, '[사진:abcd2345]'), { text: '가\n[사진:abcd2345]\n나다', caret: 15 });
  assert.deepEqual(insertPhoto('', 0, 0, '[사진:abcd2345]'), { text: '[사진:abcd2345]', caret: 13 });
  assert.equal(insertPhoto('위\n\n아래', 2, 2, '[사진:abcd2345]').text, '위\n[사진:abcd2345]\n아래');
});

test('photoToken writes only what differs from the default', () => {
  assert.equal(photoToken('abcd2345'), '[사진:abcd2345]');
  assert.equal(photoToken('abcd2345', ' https://a.kr '), '[사진:abcd2345 https://a.kr]');
  assert.equal(photoToken('abcd2345', { align: 'right', width: 50, link: 'https://a.kr' }), '[사진:abcd2345 오른쪽 50% https://a.kr]');
  assert.deepEqual(photoKeysIn('[사진:abcd2345] [사진:abcd2345] [사진:zz99zz99]'), ['abcd2345', 'zz99zz99']);
  assert.equal(sizeLabel(2048), '2KB');
  assert.equal(sizeLabel(1.5 * 1024 * 1024), '1.5MB');
});

test('updatePhoto and removePhoto touch only the nth mark', () => {
  const text = '가\n[사진:aaaa1111]\n나\n[사진:bbbb2222 https://a.kr]';
  assert.equal(updatePhoto(text, 1, { align: 'left', width: 30 }), '가\n[사진:aaaa1111]\n나\n[사진:bbbb2222 왼쪽 30% https://a.kr]');
  assert.equal(updatePhoto(text, 0, { link: 'https://b.kr' }), '가\n[사진:aaaa1111 https://b.kr]\n나\n[사진:bbbb2222 https://a.kr]');
  assert.equal(removePhoto(text, 0), '가\n나\n[사진:bbbb2222 https://a.kr]');
  assert.equal(removePhoto('위\n\n[사진:aaaa1111]\n\n아래', 0), '위\n\n아래');
  assert.deepEqual(photoMarksIn(text).map(mark => mark.key), ['aaaa1111', 'bbbb2222']);
});

test('movePhoto steps over one line of text and skips blank lines', () => {
  const text = '첫 문단\n\n둘째 줄1\n둘째 줄2\n[사진:aaaa1111]';
  const up = movePhoto(text, 0, -1);
  assert.equal(up, '첫 문단\n\n둘째 줄1\n[사진:aaaa1111]\n둘째 줄2');
  const up2 = movePhoto(up, 0, -1);
  assert.equal(up2, '첫 문단\n\n[사진:aaaa1111]\n둘째 줄1\n둘째 줄2');
  assert.equal(movePhoto(up2, 0, -1), '[사진:aaaa1111]\n첫 문단\n\n둘째 줄1\n둘째 줄2');
  assert.equal(movePhoto('[사진:aaaa1111]\n글', 0, -1), '[사진:aaaa1111]\n글');
  assert.equal(movePhoto('[사진:aaaa1111]\n\n글', 0, 1), '글\n[사진:aaaa1111]');
  assert.equal(movePhoto('글\n[사진:aaaa1111]', 0, 1), '글\n[사진:aaaa1111]');
});

test('movePhoto pulls a photo out of a line of text first', () => {
  assert.equal(movePhoto('앞 [사진:aaaa1111] 뒤', 0, -1), '[사진:aaaa1111]\n앞\n뒤');
  assert.equal(movePhoto('앞 [사진:aaaa1111] 뒤', 0, 1), '앞\n뒤\n[사진:aaaa1111]');
});
