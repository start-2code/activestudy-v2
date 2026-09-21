import { SignIn, SignUp, useAuth } from '@clerk/react';
import React, { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import AppFrame from './components/molecules/AppFrame';
import ErrorPage from './components/pages/ErrorPage';
import LandingPage from './components/pages/LandingPage';
import useConfig from './hooks/useConfig';
import { RoleProvider } from './hooks/useRole';
import routes from './routes';

const defaultPage = <ErrorPage />;

function AppRoutes() {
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
    <RoleProvider>
      <AppFrame>
        {config ? (
          <Routes>
            {routes.map(({ path, element = defaultPage, errorElement = defaultPage }) => (
              <Route key={path} path={path} element={element} errorElement={errorElement} />
            ))}
          </Routes>
        ) : null}
      </AppFrame>
    </RoleProvider>
  );
}

function ClerkApp() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return null;

  if (!isSignedIn) {
    return (
      <main className="AuthPage">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/sign-up/*" element={<SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />} />
          <Route path="/sign-in/*" element={<SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" />} />
          <Route path="*" element={<Navigate to="/sign-in" replace />} />
        </Routes>
      </main>
    );
  }

  return <AppRoutes />;
}

function App() {
  return process.env.REACT_APP_E2E_TEST === 'true' ? <AppRoutes /> : <ClerkApp />;
}

export default App;
