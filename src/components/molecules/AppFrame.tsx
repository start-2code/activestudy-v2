import { useClerk } from '@clerk/react';
import HomeIcon from '@mui/icons-material/Home';
import { AppBar, Box, Button, Chip, Container, IconButton, Toolbar } from '@mui/material';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';

import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import EditableActivityName from './EditableActivityName';

interface Props {
  children?: any;
}

function SignOutButton() {
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setSignOutError(false);

    try {
      await signOut();
    } catch (error) {
      console.error('Unable to sign out', error);
      setSignOutError(true);
      setIsSigningOut(false);
    }
  };

  return (
    <Button
      type="button"
      color="inherit"
      onClick={handleSignOut}
      disabled={isSigningOut}
      aria-label={signOutError ? 'Sign out failed. Try again' : 'Sign out'}
    >
      {isSigningOut ? 'Signing out…' : signOutError ? 'Try sign out again' : 'Sign out'}
    </Button>
  );
}

export default function AppFrame({ children }: Props) {
  const { role, accountRole, isStudentPreview, setStudentPreview } = useRole();
  const { pagePrefix, pageName } = usePageName();

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed">
        <Toolbar>
          <Container fixed maxWidth={false} className="Toolbar-Container">
            <Grid container>
              <Grid xs={6} display="flex" justifyContent="start" gap={2} alignItems="center">
                  <NavLink to={'/dashboard'}>
                  <IconButton sx={{ color: 'white' }}>
                    <HomeIcon />
                  </IconButton>
                </NavLink>

                <h4>
                  <span>{pagePrefix || 'Active Study'}</span>{' '}
                  <span style={{ fontWeight: 'normal' }}>{pageName || ''}</span>
                  <EditableActivityName />
                </h4>
              </Grid>

              <Grid xs={6} display="flex" justifyContent="end" gap={2} alignItems="center">
                {accountRole === 'teacher' ? (
                  <Button
                    color="inherit"
                    variant="outlined"
                    onClick={() => setStudentPreview(!isStudentPreview)}
                    sx={{ borderColor: 'rgba(255,255,255,0.7)' }}
                  >
                    {isStudentPreview ? 'Return to teacher view' : 'View as student'}
                  </Button>
                ) : null}
                <Chip
                  label={isStudentPreview ? 'Student preview' : role === 'teacher' ? 'Teacher' : 'Student'}
                  sx={{ bgcolor: 'white' }}
                />
                {process.env.REACT_APP_E2E_TEST === 'true' ? null : <SignOutButton />}
              </Grid>
            </Grid>
          </Container>
        </Toolbar>
      </AppBar>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          bgcolor: 'background.default',
          px: 1,
          paddingTop: '40px',
          maxHeight: '100vh',
          overflow: 'hidden',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
