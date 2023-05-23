import { CardActionArea, Divider } from '@mui/material';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useState } from 'react';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import ProgressLinear from '../atoms/ProgressLinear';

function getImages(id: string, data: UploadsResponseData | null) {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

export default function TemplatePage() {
  const { id = '' } = useParams();
  const [selectedSlide, setSelectedSlide] = useState<string>('');

  const { data, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', {
    callOnInit: true,
    onFetch: (_data) => {
      const firstSlide = getImages(id, _data)?.[0];

      firstSlide && setSelectedSlide(firstSlide);
    },
  });
  const images = getImages(id, data);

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

      <Grid xs={2} gap={1} display="flex" flexDirection="column">
        {images && images.length
          ? images.map((image) => (
              <Card key={image}>
                <CardActionArea onClick={() => setSelectedSlide(image)}>
                  <img src={image} width="100%" alt={image} />
                </CardActionArea>
              </Card>
            ))
          : null}
      </Grid>

      <Grid xs={10}>
        {selectedSlide && (
          <Card>
            <img src={selectedSlide} width="100%" alt={selectedSlide} />
          </Card>
        )}
      </Grid>
    </Grid>
  );
}
