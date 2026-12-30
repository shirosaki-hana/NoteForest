import { useEffect } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { useSettingsStore } from './stores/settingsStore';
import App from './App';
import { createAppTheme } from './theme/createAppTheme';

export function ThemedApp() {
  const { effectiveTheme } = useSettingsStore();
  const theme = createAppTheme(effectiveTheme);

  // 모바일 브라우저 상단 바 색을 테마에 맞춤
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.palette.background.paper);
  }, [theme.palette.background.paper]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline enableColorScheme />
      <App />
    </ThemeProvider>
  );
}
