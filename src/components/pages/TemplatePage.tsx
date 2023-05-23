import { Divider } from '@mui/material';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Unstable_Grid2';
import React from 'react';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import ProgressLinear from '../atoms/ProgressLinear';

export default function TemplatePage() {
  const { id = '' } = useParams();

  const { data, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });
  const uploads = data?.data;
  const images = uploads?.find(({ dir }) => dir.includes(id))?.files || [];

  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <h3>Template for {templateIdToDateString(id)}</h3>
      </Grid>

      <Grid xs={12}>
        <Divider />
      </Grid>

      {isLoading && (
        <Grid xs={12}>
          <ProgressLinear />
        </Grid>
      )}

      {images && images.length
        ? images.map((image) => (
            <Grid xs={3} key={image}>
              <Card>
                <img src={image} width="100%" alt={image} />
              </Card>
            </Grid>
          ))
        : null}
    </Grid>
  );
}
