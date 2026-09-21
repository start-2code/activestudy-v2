import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import { Box, Button, Chip, Container, Paper, Stack, Typography } from '@mui/material';
import React from 'react';
import { Link } from 'react-router-dom';

const features = [
  {
    icon: <AutoStoriesOutlinedIcon />,
    title: 'Build from your materials',
    description: 'Turn uploaded worksheets and pages into focused, interactive learning activities.',
  },
  {
    icon: <TuneOutlinedIcon />,
    title: 'Add the right interactions',
    description: 'Use text areas, multiple choice, checkboxes, select menus, and rich text prompts.',
  },
  {
    icon: <GroupsOutlinedIcon />,
    title: 'Share with students',
    description: 'Assign activities, preview the student experience, and review results in one place.',
  },
];

export default function LandingPage({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <Box className="LandingPage">
      <Container maxWidth="lg" className="LandingPage-container">
        <Stack direction="row" alignItems="center" justifyContent="space-between" className="LandingPage-header">
          <Typography variant="h6" fontWeight={800} letterSpacing="-0.03em">
            Active Study
          </Typography>
          <Button component={Link} to={isSignedIn ? '/dashboard' : '/sign-in'} variant="outlined" color="inherit">
            {isSignedIn ? 'Open dashboard' : 'Sign in'}
          </Button>
        </Stack>

        <Box className="LandingPage-hero">
          <Chip label="Interactive learning, made practical" className="LandingPage-kicker" />
          <Typography component="h1" variant="h1" className="LandingPage-title">
            Make every page an opportunity to learn.
          </Typography>
          <Typography className="LandingPage-subtitle">
            Active Study helps teachers turn familiar learning materials into engaging activities students can complete,
            understand, and remember.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
            <Button
              component={Link}
              to={isSignedIn ? '/dashboard' : '/sign-in'}
              variant="contained"
              size="large"
              endIcon={<ArrowForwardIcon />}
            >
              {isSignedIn ? 'Open dashboard' : 'Sign in to get started'}
            </Button>
            <Button component={Link} to={isSignedIn ? '/dashboard' : '/sign-up'} variant="text" size="large">
              {isSignedIn ? 'Manage activities' : 'Create an account'}
            </Button>
          </Stack>
        </Box>

        <Paper className="LandingPage-preview" elevation={0}>
          <Box className="LandingPage-preview-toolbar">
            <Stack direction="row" spacing={1} alignItems="center">
              <Box className="LandingPage-dot LandingPage-dot--red" />
              <Box className="LandingPage-dot LandingPage-dot--yellow" />
              <Box className="LandingPage-dot LandingPage-dot--green" />
            </Stack>
            <Typography variant="caption">Your learning workspace</Typography>
            <Box />
          </Box>
          <Box className="LandingPage-preview-content">
            <Box className="LandingPage-page">
              <Box className="LandingPage-page-line LandingPage-page-line--wide" />
              <Box className="LandingPage-page-line" />
              <Box className="LandingPage-page-line LandingPage-page-line--short" />
              <Box className="LandingPage-page-question">
                <Typography variant="caption">Which idea matters most?</Typography>
                <Box className="LandingPage-answer" />
                <Box className="LandingPage-answer LandingPage-answer--selected" />
                <Box className="LandingPage-answer" />
              </Box>
            </Box>
            <Box className="LandingPage-preview-card">
              <Typography variant="overline">Student progress</Typography>
              <Typography variant="h4" fontWeight={800}>
                Clearer next steps
              </Typography>
              <Stack spacing={1.5} mt={2}>
                {['Interactive activities', 'Student preview', 'Results overview'].map((item) => (
                  <Stack direction="row" spacing={1} alignItems="center" key={item}>
                    <CheckCircleOutlineIcon color="primary" fontSize="small" />
                    <Typography variant="body2">{item}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Box>
        </Paper>

        <Box className="LandingPage-features">
          {features.map(({ icon, title, description }) => (
            <Box key={title} className="LandingPage-feature">
              <Box className="LandingPage-feature-icon">{icon}</Box>
              <Typography variant="h6" fontWeight={800}>
                {title}
              </Typography>
              <Typography color="text.secondary">{description}</Typography>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
}