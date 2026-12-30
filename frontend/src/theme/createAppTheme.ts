import { createTheme } from '@mui/material';
import { darkPalette, lightPalette } from './palette';

export function createAppTheme(mode: 'light' | 'dark') {
  return createTheme({
    palette: {
      ...(mode === 'dark' ? darkPalette : lightPalette),
      contrastThreshold: 4.5,
    },
    typography: {
      fontFamily: [
        '-apple-system',
        'BlinkMacSystemFont',
        '"Segoe UI"',
        'Roboto',
        '"Helvetica Neue"',
        'Arial',
        'sans-serif',
        '"Apple Color Emoji"',
        '"Segoe UI Emoji"',
        '"Segoe UI Symbol"',
      ].join(','),
      h1: { fontWeight: 700 },
      h2: { fontWeight: 700 },
      h3: { fontWeight: 600 },
      h4: { fontWeight: 600 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: { fontWeight: 600, textTransform: 'none' },
    },
    shape: {
      borderRadius: 8,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: theme => ({
          '::selection': {
            backgroundColor: theme.alpha(theme.palette.primary.main, 0.3),
          },
          '*': {
            scrollbarWidth: 'thin',
            scrollbarColor: `${theme.alpha(theme.palette.text.secondary, 0.5)} transparent`,
          },
        }),
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
        },
      },
      MuiAlert: {
        styleOverrides: {
          // MUI는 다크 모드에서 배경은 dark, 글자색은 main 기준으로 골라 대비가 부족해짐
          filled: ({ theme }) => (theme.palette.mode === 'dark' ? { color: '#fff' } : {}),
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: { borderRadius: 0 },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: ({ theme }) => ({
            borderRadius: 12,
            // 다크 모드에서는 그림자가 잘 보이지 않으므로 밝은 면으로 구분
            backgroundColor: theme.palette.mode === 'dark' ? theme.palette.background.raised : theme.palette.background.default,
          }),
        },
      },
    },
  });
}
