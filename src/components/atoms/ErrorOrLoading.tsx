import { Alert } from '@mui/material';
import React from 'react';

import ProgressLinear from './ProgressLinear';

interface Props {
  error?: Error | string | null;
  isLoading?: boolean;
}

export default function ErrorOrLoading({ error, isLoading }: Props) {
  return (
    <>
      {isLoading && <ProgressLinear />}
      {error && <Alert severity="error">{error.toString()}</Alert>}
    </>
  );
}
