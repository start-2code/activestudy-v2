import { Alert, Box, BoxProps } from '@mui/material';
import React from 'react';

import ProgressLinear from './ProgressLinear';

interface Props extends BoxProps {
  error?: Error | string | null;
  isLoading?: boolean;
}

export default function ErrorOrLoading({ error, isLoading, ...props }: Props) {
  return isLoading || error ? (
    <Box {...props}>
      {isLoading && <ProgressLinear />}
      {error && <Alert severity="error">{error.toString()}</Alert>}
    </Box>
  ) : null;
}
