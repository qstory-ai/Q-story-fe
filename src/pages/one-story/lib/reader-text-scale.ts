/** 글씨 크기는 모험 독서 화면도 같이 써서 shared/lib로 옮겼다. 이 페이지 안 import는 그대로 둔다. */
export {
  READER_TEXT_SCALES,
  ReaderTextScaleContext,
  defaultTextScale,
  loadTextScale,
  nextTextScale,
  saveTextScale,
  scaledText,
  textScaleFactor,
  textScaleLabel,
  useReaderTextScale,
  type ReaderTextScaleKey,
} from '@/shared/lib';
