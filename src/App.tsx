import { Container } from '@mui/material';
import React from 'react';
import { Route, Routes } from 'react-router-dom';

import AppFrame from './components/molecules/AppFrame';
import ErrorPage from './components/pages/ErrorPage';
import routes from './routes';

const defaultPage = <ErrorPage />;

function App() {
  return (
    <AppFrame>
      <Routes>
        {routes.map(({ path, element = defaultPage, errorElement = defaultPage }) => (
          <Route key={path} path={path} element={element} errorElement={errorElement} />
        ))}
      </Routes>
    </AppFrame>
  );
}

export default App;
