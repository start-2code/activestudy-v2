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
            sx={{
              display: 'flex',
              alignContent: 'start',
              gap: 2,
              alignItems: 'center',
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

      <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default', p: 3 }}>
        <Toolbar />

        <Container>{children}</Container>
      </Box>
    </Box>
  );
}
