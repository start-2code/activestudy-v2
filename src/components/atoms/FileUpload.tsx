import { Box, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useState } from 'react';
import { FileUploader } from 'react-drag-drop-files';

import useEndpoint from '../../hooks/useEndpoint';
import PdfImageEditor, { PdfReviewImage } from '../molecules/PdfImageEditor';
import ErrorOrLoading from './ErrorOrLoading';

interface Props {
  onImagesReady?: (url: string) => void;
}

const fileTypes = ['PDF'];

interface PdfReview {
  sessionId: string;
  pdfName: string;
  images: PdfReviewImage[];
}

export default function FileUpload({ onImagesReady }: Props) {
  const [file, setFile] = useState<null | File>(null);
  const [review, setReview] = useState<PdfReview | null>(null);

  const { call, error, isLoading } = useEndpoint('/api/convert-pdf', {
    method: 'POST',
    onFetch: ({ data }) => {
      if (data?.sessionId && data?.images?.length) {
        setReview(data);
      }
    },
  });
  const {
    call: completeReview,
    error: saveError,
    isLoading: isSaving,
  } = useEndpoint('/api/complete-pdf-review', { method: 'POST' });
  const { call: discardReview } = useEndpoint('', { method: 'DELETE' });

  const uploadFile = () => {
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    call({ data: formData }).then();
  };

  const saveReview = async (images: { name: string; blob: Blob }[]) => {
    if (!review) {
      return;
    }

    const formData = new FormData();
    formData.append('sessionId', review.sessionId);
    images.forEach(({ name, blob }) => formData.append('images', blob, name));
    const response = await completeReview({ data: formData });
    const url = response?.data;

    if (url) {
      setReview(null);
      setFile(null);
      onImagesReady?.(url);
    }
  };

  const cancelReview = () => {
    if (review) {
      discardReview({ url: `/api/pdf-reviews/${encodeURIComponent(review.sessionId)}` }).catch(() => undefined);
    }
    setReview(null);
  };

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <FileUploader handleChange={setFile} name="file" types={fileTypes} multiple={false} />

        {file ? <Typography variant="body1">{file?.name}</Typography> : null}

        <ErrorOrLoading error={error || saveError} isLoading={isLoading} />

        <Button
          variant="contained"
          disableElevation
          disabled={!file || isLoading}
          onClick={uploadFile}
          sx={{ maxWidth: 508 }}
        >
          Convert and review
        </Button>
      </Box>

      {review ? (
        <PdfImageEditor
          images={review.images}
          pdfName={review.pdfName}
          isSaving={isSaving}
          onCancel={cancelReview}
          onSave={saveReview}
        />
      ) : null}
    </>
  );
}
