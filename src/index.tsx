import './index.scss';

import { createTheme, CssBaseline, ThemeProvider } from '@mui/material';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import { ConfigProvider } from './hooks/useConfig';
import { PageNameProvider } from './hooks/usePageName';
import { RoleProvider } from './hooks/useRole';
import { ToolbarElemPropsProvider } from './hooks/useToolbarElemProps';
import reportWebVitals from './reportWebVitals';

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
const theme = createTheme();

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <ConfigProvider>
        <RoleProvider>
          <PageNameProvider>
            <ToolbarElemPropsProvider>
              <ThemeProvider theme={theme}>
                <CssBaseline enableColorScheme />
                <App />
              </ThemeProvider>
            </ToolbarElemPropsProvider>
          </PageNameProvider>
        </RoleProvider>
      </ConfigProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
