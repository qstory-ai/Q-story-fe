import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPhotoDrop, gapOffset, insertPhoto, parseSpot, readDragSource, joinPhoto, movePhoto, movePhotoTo, photoPlace, photoTokenAt, photoUnits, putPhotoAtGap, putPhotoBeside, setPhotoSide, splitPhoto, parsePhotoOptions, photoKeysIn, photoMarkProblem, photoMarksIn, photoToken, removePhoto, sizeLabel, splitPhotos, updatePhoto,
} from './mail-photo';

test('splitPhotos keeps text around photos in order', () => {
  assert.deepEqual(splitPhotos('앞 글\n[사진:abcd2345 https://qstory.ai.kr]\n뒤 글'), [
    { kind: 'text', text: '앞 글' },
    { kind: 'photo', key: 'abcd2345', align: 'center', width: null, link: 'https://qstory.ai.kr', side: false },
    { kind: 'text', text: '뒤 글' },
  ]);
  assert.deepEqual(splitPhotos('글만'), [{ kind: 'text', text: '글만' }]);
});

test('layout options are read in any order like the server', () => {
  assert.deepEqual(parsePhotoOptions(' 50% https://a.kr 왼쪽'), { align: 'left', width: 50, link: 'https://a.kr', side: false });
  assert.deepEqual(parsePhotoOptions(''), { align: 'center', width: null, link: null, side: false });
  assert.equal(parsePhotoOptions('글옆 오른쪽')?.side, true);
  for (const bad of ['위쪽', '왼쪽 오른쪽', '5%', '120%', '50% 30%', 'http://a.kr', '글옆 글옆']) assert.equal(parsePhotoOptions(bad), null, bad);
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

test('photoUnits groups photos on one line and pairs a side photo with the next text like the server', () => {
  const text = '앞\n[사진:aaaa1111] [사진:bbbb2222]\n[사진:cccc3333]\n\n[사진:dddd4444 글옆 오른쪽]\n옆 글\n\n끝';
  const units = photoUnits(text);
  assert.deepEqual(units.map(unit => unit.kind), ['text', 'photos', 'photos', 'side', 'text']);
  assert.deepEqual(units[1].kind === 'photos' && units[1].marks.map(mark => mark.key), ['aaaa1111', 'bbbb2222']);
  assert.equal(units[2].kind === 'photos' && units[2].first, 2);
  assert.equal(units[3].kind === 'side' && `${units[3].index} ${units[3].text} ${units[3].mark.align}`, '3 옆 글 right');
  assert.deepEqual(units.map(unit => text.slice(unit.start, unit.start + 2)), ['앞\n', '[사', '[사', '[사', '끝']);
  assert.deepEqual(photoUnits('글\n[사진:aaaa1111 글옆]').map(unit => unit.kind), ['text', 'photos']);
  assert.deepEqual(photoPlace('[사진:aaaa1111] [사진:bbbb2222]', 1), { unit: 0, row: 2, side: false, at: 1 });
  assert.equal(gapOffset('가\n\n나', 1), 3);
  assert.equal(gapOffset('가\n\n나', 2), 4);
});

test('movePhotoTo drops a photo into a gap and keeps it when dropped in place', () => {
  const text = '첫 글\n\n[사진:aaaa1111]\n\n둘째 글';
  assert.equal(movePhotoTo(text, 0, 3), '첫 글\n\n둘째 글\n[사진:aaaa1111]');
  assert.equal(movePhotoTo(text, 0, 0), '[사진:aaaa1111]\n첫 글\n\n둘째 글');
  assert.equal(movePhotoTo(text, 0, 1), text);
  assert.equal(movePhotoTo(text, 0, 2), text);
  assert.deepEqual(photoUnits(movePhotoTo('[사진:aaaa1111] [사진:bbbb2222]', 1, 0)).map(unit => unit.kind), ['photos', 'photos']);
  assert.equal(photoTokenAt(movePhotoTo('[사진:aaaa1111] [사진:bbbb2222]', 1, 0), 0), '[사진:bbbb2222]');
});

test('photos join a row, leave it, and sit beside text', () => {
  const joined = joinPhoto('[사진:aaaa1111]\n\n글\n\n[사진:bbbb2222 글옆]', 1, 0);
  assert.equal(joined, '[사진:aaaa1111] [사진:bbbb2222]\n\n글');
  assert.equal(splitPhoto('[사진:aaaa1111] [사진:bbbb2222]', 1), '[사진:aaaa1111]\n[사진:bbbb2222]');
  assert.equal(setPhotoSide('[사진:aaaa1111]\n\n옆 글', 0, true), '[사진:aaaa1111 글옆]\n옆 글');
  assert.equal(setPhotoSide('[사진:aaaa1111 글옆]\n옆 글', 0, false), '[사진:aaaa1111]\n옆 글');
  assert.equal(setPhotoSide('[사진:aaaa1111]\n\n[사진:bbbb2222]', 0, true), '[사진:aaaa1111 글옆]\n\n[사진:bbbb2222]');
  assert.equal(putPhotoAtGap('가\n\n나', 1, '[사진:aaaa1111]'), '가\n\n[사진:aaaa1111]\n나');
  assert.equal(putPhotoBeside('[사진:aaaa1111]\n글', 0, '[사진:bbbb2222 글옆 50%]'), '[사진:aaaa1111] [사진:bbbb2222 50%]\n글');
  assert.equal(photoToken('abcd2345', { side: true, align: 'right' }), '[사진:abcd2345 글옆 오른쪽]');
});

test('applyPhotoDrop moves within a field, across fields and from the shelf', () => {
  const texts = { intro: '가\n\n[사진:aaaa1111]', closingBody: '끝' };
  assert.deepEqual(applyPhotoDrop(texts, { kind: 'mark', field: 'intro', n: 0 }, { kind: 'gap', field: 'intro', gap: 0 }), { intro: '[사진:aaaa1111]\n가' });
  assert.deepEqual(applyPhotoDrop(texts, { kind: 'mark', field: 'intro', n: 0 }, { kind: 'gap', field: 'closingBody', gap: 1 }),
    { intro: '가', closingBody: '끝\n[사진:aaaa1111]' });
  assert.deepEqual(applyPhotoDrop(texts, { kind: 'token', token: '[사진:bbbb2222]' }, { kind: 'photo', field: 'intro', n: 0 }),
    { intro: '가\n\n[사진:aaaa1111] [사진:bbbb2222]' });
  assert.deepEqual(applyPhotoDrop(texts, { kind: 'mark', field: 'nope', n: 0 }, { kind: 'gap', field: 'intro', gap: 0 }), {});
  assert.deepEqual(readDragSource('{"kind":"token","token":"[사진:bbbb2222]"}'), { kind: 'token', token: '[사진:bbbb2222]' });
  assert.equal(readDragSource('그냥 글'), null);
  assert.deepEqual(parseSpot('blockAfterLogo:2'), { field: 'blockAfterLogo', n: 2 });
});
