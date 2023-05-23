import { AppBar, Box, Container, Toolbar } from '@mui/material';

interface Props {
  children?: any;
}

export default function AppFrame({ children }: Props) {
  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed">
        <Toolbar>
          <Container>
            <div>Active Study</div>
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
