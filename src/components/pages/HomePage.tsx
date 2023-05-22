import Card from '@mui/material/Card';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect, useState } from 'react';

import FileUpload from '../atoms/FileUpload';

export default function HomePage() {
  const [images, setImages] = useState<string[]>([]);

  return (
    <div>
      <Grid container spacing={2}>
        <Grid xs={12}>
          <FileUpload onImagesReady={setImages} />
        </Grid>

        {images && images.length
          ? images.map((image) => (
              <Grid xs={3} key={image}>
                <Card>
                  <img src={image} width="100%" />
                </Card>
              </Grid>
            ))
          : null}
      </Grid>
    </div>
  );
}
