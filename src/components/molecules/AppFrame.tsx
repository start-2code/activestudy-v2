import HomeIcon from '@mui/icons-material/Home';
import { AppBar, Box, Container, IconButton, Toolbar } from '@mui/material';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';

import useRole, { Role } from '../../hooks/useRole';
import { templateIdToDateString } from '../../utils/primitives';

interface Props {
  children?: any;
}

export default function AppFrame({ children }: Props) {
  const { role, setRole } = useRole();

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed">
        <Toolbar>
          <Container fixed maxWidth="md" sx={{ minWidth: 900 }} className="Toolbar-Container">
            <Grid container>
              <Grid xs={6} display="flex" justifyContent="start" gap={2} alignItems="center">
                <NavLink to={'/'}>
                  <IconButton sx={{ color: 'white' }}>
                    <HomeIcon />
                  </IconButton>
                </NavLink>

                <h3>Active Study</h3>
              </Grid>
              <Grid xs={6} display="flex" justifyContent="end" gap={2} alignItems="center">
                {role ? (
                  <FormControl size="small">
                    <InputLabel>User Role</InputLabel>
                    <Select
                      value={role}
                      label="User Role"
                      onChange={(event: SelectChangeEvent) => {
                        setRole && setRole(event?.target?.value as Role);
                      }}
                    >
                      <MenuItem value="teacher">Teacher</MenuItem>
                      <MenuItem value="student">Student</MenuItem>
                    </Select>
                  </FormControl>
                ) : null}
              </Grid>
            </Grid>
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
