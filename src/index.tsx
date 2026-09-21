import './index.scss';

import { ClerkProvider } from '@clerk/react';
import { createTheme, CssBaseline, ThemeProvider } from '@mui/material';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import { ConfigProvider } from './hooks/useConfig';
import { PageNameProvider } from './hooks/usePageName';
import { ToolbarElemPropsProvider } from './hooks/useToolbarElemProps';
import reportWebVitals from './reportWebVitals';

const theme = createTheme();
const ClerkProviderWithProxy = ClerkProvider as React.ComponentType<any>;

const app = (
  <BrowserRouter>
    <ConfigProvider>
      <PageNameProvider>
        <ToolbarElemPropsProvider>
          <ThemeProvider theme={theme}>
            <CssBaseline enableColorScheme />
            <App />
          </ThemeProvider>
        </ToolbarElemPropsProvider>
      </PageNameProvider>
    </ConfigProvider>
  </BrowserRouter>
);

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);

if (process.env.REACT_APP_E2E_TEST === 'true') {
  root.render(<React.StrictMode>{app}</React.StrictMode>);
} else {
  fetch('/api/auth-config')
    .then((response) => response.json())
    .then(({ publishableKey }) => {
      if (!publishableKey) throw new Error('Clerk publishable key is not configured');
      root.render(
        <React.StrictMode>
          <ClerkProviderWithProxy
            publishableKey={publishableKey}
            proxyUrl={process.env.NODE_ENV === 'production' ? '/api/__clerk' : undefined}
          >
            {app}
          </ClerkProviderWithProxy>
        </React.StrictMode>
      );
    });
}

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
