import { createTheme } from '@mui/material/styles'

/** Placeholder theme until the design arrives: quiet, so the weather stands out. */
export const theme = createTheme({
  palette: {
    primary: { main: '#1f3a5f' },
    background: { default: '#fafafa' },
  },
  shape: { borderRadius: 8 },
  typography: { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
})
