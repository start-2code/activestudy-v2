import HomeIcon from '@mui/icons-material/Home';
import { AppBar, Box, Container, IconButton, Toolbar } from '@mui/material';
import { NavLink } from 'react-router-dom';

interface Props {
  children?: any;
}

export default function AppFrame({ children }: Props) {
  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed">
        <Toolbar>
          <Container
            fixed
            maxWidth="md"
            sx={{
              display: 'flex',
              alignContent: 'start',
              gap: 2,
              alignItems: 'center',
              minWidth: 900,
            }}
          >
            <NavLink to={'/'}>
              <IconButton sx={{ color: 'white' }}>
                <HomeIcon />
              </IconButton>
            </NavLink>

            <h3>Active Study</h3>
          </Container>
        </Toolbar>
      </AppBar>

      <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default', pt: 3 }}>
        <Toolbar />

        <Container fixed maxWidth="md" sx={{ minWidth: 900 }}>
          {children}
        </Container>
      </Box>
    </Box>
  );
}
