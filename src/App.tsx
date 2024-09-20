import React, { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';

import AppFrame from './components/molecules/AppFrame';
import ErrorPage from './components/pages/ErrorPage';
import useConfig from './hooks/useConfig';
import routes from './routes';

const defaultPage = <ErrorPage />;

function App() {
  const config = useConfig();

  useEffect(() => {
    function handleKeyDown(e: any) {
      if ((e.ctrlKey && e.keyCode === 68) || (e.metaKey && e.keyCode === 68)) {
        // ctrl+D for Windows, Cmd+D for Mac
        // Disable this shortcut, since it's used to delete element (search "mod+D" in the code)
        e.preventDefault();
      }
    }

    window?.document?.querySelector?.('html')?.addEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <AppFrame>
      {config ? (
        <Routes>
          {routes.map(({ path, element = defaultPage, errorElement = defaultPage }) => (
            <Route key={path} path={path} element={element} errorElement={errorElement} />
          ))}
        </Routes>
      ) : null}
    </AppFrame>
  );
}

export default App;
