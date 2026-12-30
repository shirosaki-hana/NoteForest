// 앱에서 쓰는 굵기만 번들링. 한글 폰트는 굵기당 약 600KB이므로 새 굵기가 필요할 때만 추가
import '@fontsource/pretendard/400.css';
import '@fontsource/pretendard/500.css';
import '@fontsource/pretendard/600.css';
import '@fontsource/pretendard/700.css';
import '@fontsource-variable/fira-code/index.css';

export const FONT_SANS =
  'Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif, "Apple Color Emoji", "Segoe UI Emoji"';

// Fira Code에는 한글이 없으므로 한글은 Pretendard로 표시
export const FONT_MONO = '"Fira Code Variable", Pretendard, monospace';
