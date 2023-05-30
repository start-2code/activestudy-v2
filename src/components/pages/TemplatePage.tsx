import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import {
  Box,
  CardActionArea,
  Checkbox,
  Divider,
  FormControlLabel,
  FormGroup,
  MenuItem,
  Radio,
  RadioGroup,
  Typography,
  useTheme,
} from '@mui/material';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Unstable_Grid2';
import get from 'lodash/get';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import {
  draggableCheckboxGroupTemplate,
  draggableRadioGroupTemplate,
  getComponentMapping,
} from '../../utils/reactFromJSON.utils';
import AppTextField from '../atoms/AppTextField';
import ProgressLinear from '../atoms/ProgressLinear';

function getSlides(id: string, data: UploadsResponseData | null) {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

const defaultComponents: Record<string, any>[] = [];

export default function TemplatePage() {
  const { id = '' } = useParams();
  const theme = useTheme();
  const [selectedSlide, setSelectedSlide] = useState<string>('');

  const {
    value: components,
    getValue: getComponents,
    setValue: setComponents,
    patchValue: patchComponents,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
  } = useToolbarElemProps(defaultComponents);

  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);

  const setZoom = useCallback(
    (index: number, zoom: number) => {
      const elemCount = getComponents([index, 'props', 'children', 'props', 'children'])?.length;

      for (let i = 0; i < elemCount; i++) {
        patchComponents([index, 'props', 'children', 'props', 'children', i, 'props', 'sx', 'zoom'], zoom);
      }
    },
    [getComponents, patchComponents]
  );

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      selectedComponentIndex,
      setSelectedComponentIndex,
      setCoords: (index, { x, y }) => {
        patchComponents([index, 'props', 'position'], { x, y });
      },
      setZoom,
    });
  }, [patchComponents, selectedComponentIndex]);

  const { data, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', {
    callOnInit: true,
    onFetch: (_data) => {
      const firstSlide = getSlides(id, _data)?.[0];

      firstSlide && setSelectedSlide(firstSlide);
    },
  });
  const slides = getSlides(id, data);

  useEffect(() => {
    console.log(`>>>> components: `, JSON.stringify(components, null, 2));
    console.log(`components.length: `, components.length);
  }, [components]);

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
        {slides && slides.length
          ? slides.map((slide) => (
              <Card
                key={slide}
                style={slide === selectedSlide ? { border: `1px solid ${theme.palette.primary.main}` } : { padding: 1 }}
              >
                <CardActionArea onClick={() => setSelectedSlide(slide)}>
                  <img src={slide} width="100%" alt={slide} />
                </CardActionArea>
              </Card>
            ))
          : null}
      </Grid>

      <Grid xs={8} gap={2} display="flex" flexDirection="column">
        <Box display="flex" flexDirection="row" gap={2}>
          <Card
            sx={{ display: 'inline-block' }}
            onClick={(event: any) => {
              setComponents((prevComponents) => [...prevComponents, draggableRadioGroupTemplate({ x: 10, y: 10 })]);
              setSelectedComponentIndex(components.length);

              event.stopPropagation();
              event.preventDefault();
            }}
          >
            <CardActionArea sx={{ p: 1 }}>
              <RadioGroup>
                <FormControlLabel control={<Radio readOnly checked={true} />} label="Radio" />
              </RadioGroup>
            </CardActionArea>
          </Card>

          <Card
            sx={{ display: 'inline-block' }}
            onClick={(event: any) => {
              setComponents((prevComponents) => [...prevComponents, draggableCheckboxGroupTemplate({ x: 10, y: 10 })]);
              setSelectedComponentIndex(components.length);

              event.stopPropagation();
              event.preventDefault();
            }}
          >
            <CardActionArea sx={{ p: 1 }}>
              <FormGroup>
                <FormControlLabel control={<Checkbox checked={true} readOnly />} label="Checkbox" />
              </FormGroup>
            </CardActionArea>
          </Card>
        </Box>

        {selectedSlide && (
          <Card sx={{ position: 'relative' }}>
            <img src={selectedSlide} width="100%" alt={selectedSlide} onClick={() => setSelectedComponentIndex(-1)} />

            <ReactFromJSON entry={components} mapping={componentMapping} />
          </Card>
        )}
      </Grid>

      <Grid xs={2} gap={2} display="flex" flexDirection="column">
        {selectedComponentIndex !== -1 && (
          <>
            <AppTextField
              label="x"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'position', 'x'], parseInt)}
            />
            <AppTextField
              label="y"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'position', 'y'], parseInt)}
            />

            <AppTextField
              label="scale (%)"
              type="number"
              value={Math.round(
                getComponents([
                  selectedComponentIndex,
                  'props',
                  'children',
                  'props',
                  'children',
                  0,
                  'props',
                  'sx',
                  'zoom',
                ]) * 100
              )}
              onChange={(event: any) => {
                const value = event?.target?.value;
                setZoom(selectedComponentIndex, Math.round(parseInt(value)) / 100);
              }}
            />

            <Divider />

            <AppTextField
              label="items gap"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'sx', 'gap'], parseInt)}
            />

            <AppTextField
              label="offset left"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pl'], parseInt)}
            />

            <AppTextField
              label="offset top"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pt'], parseInt)}
            />

            <AppTextField
              label="offset right"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pr'], parseInt)}
            />

            <AppTextField
              label="offset bottom"
              type="number"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pb'], parseInt)}
            />

            <Divider />

            <AppTextField
              select
              label="Orientation"
              {...getToolbarElemProps([selectedComponentIndex, 'props', 'children', 'props', 'row'], Boolean)}
            >
              <MenuItem value={true as any}>Row</MenuItem>
              <MenuItem value={false as any}>Column</MenuItem>
            </AppTextField>

            <Divider />

            <Typography>Labels</Typography>

            {components?.[selectedComponentIndex]?.props?.children?.props?.children?.map(
              (elem: Record<string, any>, i: number) => (
                <Box display="flex" flexDirection="row" gap={1} alignItems="center" key={i}>
                  <AppTextField
                    {...getToolbarElemProps([
                      selectedComponentIndex,
                      'props',
                      'children',
                      'props',
                      'children',
                      i,
                      'props',
                      'value',
                    ])}
                  />

                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => {
                      removeFromArray([selectedComponentIndex, 'props', 'children', 'props', 'children'], i);
                    }}
                  >
                    <RemoveIcon fontSize="small" />
                  </IconButton>

                  <IconButton
                    size="small"
                    color="success"
                    onClick={() => {
                      addToArray([selectedComponentIndex, 'props', 'children', 'props', 'children'], i);
                    }}
                  >
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Box>
              )
            )}
          </>
        )}
      </Grid>
    </Grid>
  );
}
