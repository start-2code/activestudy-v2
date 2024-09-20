import HomeIcon from '@mui/icons-material/Home';
import { AppBar, Box, Container, IconButton, Toolbar } from '@mui/material';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select, { SelectChangeEvent } from '@mui/material/Select';
import Grid from '@mui/material/Unstable_Grid2';
import React from 'react';
import { NavLink } from 'react-router-dom';

import useConfig from '../../hooks/useConfig';
import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import { Role } from '../../types';
import EditableActivityName from './EditableActivityName';

interface Props {
  children?: any;
}

export default function AppFrame({ children }: Props) {
  const config = useConfig();
  const { role, setRole } = useRole();
  const { pagePrefix, pageName } = usePageName();

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar position="fixed">
        <Toolbar>
          <Container fixed maxWidth={false} className="Toolbar-Container">
            <Grid container>
              <Grid xs={6} display="flex" justifyContent="start" gap={2} alignItems="center">
                <NavLink to={'/'}>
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
                {config && !config?.disable_teacher && role ? (
                  <FormControl size="small">
                    <InputLabel>User Role</InputLabel>
                    <Select
                      value={role}
                      label="User Role"
                      onChange={(event: SelectChangeEvent) => {
                        setRole && setRole(event?.target?.value as Role);
                      }}
                      size="small"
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
