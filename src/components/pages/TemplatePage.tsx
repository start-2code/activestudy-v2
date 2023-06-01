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
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Unstable_Grid2';
import { MuiColorInput } from 'mui-color-input';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import useRole from '../../hooks/useRole';
import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import { ResponseData, UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import {
  draggableCheckboxGroupTemplate,
  draggableRadioGroupTemplate,
  getComponentMapping,
  reassignControlValues,
} from '../../utils/reactFromJSON.utils';
import AppTextField from '../atoms/AppTextField';
import ErrorOrLoading from '../atoms/ErrorOrLoading';

const DEFAULT_MINI_PREVIEW_RATIO = 0.22913;

function getSlides(id: string, data: UploadsResponseData | null): string[] {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

const defaultComponents: Record<string, any>[][] = [[]];

export default function TemplatePage() {
  const { id = '' } = useParams();
  const theme = useTheme();
  const { role } = useRole();

  const { data, isLoading, error } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });
  const slides = getSlides(id, data);
  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);

  const minisRef = useRef<any>();
  const canvasRef = useRef<any>();
  const [minisRatio, setMinisRatio] = useState<number>(0);

  const {
    value: components,
    setValue: setComponents,
    getValue: getComponents,
    patchValue: patchComponents,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
  } = useToolbarElemProps<Record<string, any>>(defaultComponents);

  const fetchComponents = useEndpoint<ResponseData>(`/api/components/${id}`, {
    callOnInit: true,
    onFetch: ({ data }: any) => {
      setComponents(data);
    },
  });

  const saveComponents = useEndpoint<ResponseData>(`/api/components/${id}`, { method: 'POST' });

  useEffect(() => {
    if (role === 'teacher' && components && fetchComponents.loadedAt && Date.now() - fetchComponents.loadedAt > 1000) {
      saveComponents.call({ data: components }).then();
    }
  }, [components]);

  useEffect(() => {
    setMinisRatio(0);
    setSelectedComponentIndex(-1);
  }, [role]);

  useEffect(() => {
    if (minisRatio || !minisRef.current || !canvasRef.current) {
      return;
    }

    setMinisRatio(minisRef.current.offsetWidth / canvasRef.current.offsetWidth);
  });

  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);

  const setZoom = useCallback(
    (index: number, zoom: number) => {
      const elemCount = getComponents([selectedSlideIndex, index, 'props', 'children', 'props', 'children'])?.length;

      for (let i = 0; i < elemCount; i++) {
        patchComponents(
          [selectedSlideIndex, index, 'props', 'children', 'props', 'children', i, 'props', 'sx', 'zoom'],
          zoom
        );
      }
    },
    [getComponents, patchComponents]
  );

  const componentMappingMini = useMemo(() => {
    return getComponentMapping({
      selectedComponentIndex: -1,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setZoom,
    });
  }, [patchComponents, selectedSlideIndex, selectedComponentIndex]);

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      selectedComponentIndex,
      setSelectedComponentIndex,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setZoom,
      markChecked: (control, controlIndex, checked) => {
        if (selectedComponentIndex === -1) {
          return;
        }

        const parentPath = [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'children'];

        if (control.type === 'Radio') {
          getComponents(parentPath)?.forEach((elem: any, i: number) => {
            if (checked && i !== controlIndex) {
              patchComponents([...parentPath, i, 'props', 'checked'], false);
            }
          });
        }

        patchComponents([...parentPath, controlIndex, 'props', 'checked'], checked);
      },
    });
  }, [patchComponents, selectedSlideIndex, selectedComponentIndex]);

  useEffect(() => {
    // console.log(`\n-----\n`);
    // console.log(`components: `, JSON.stringify(components, null, 2));
    // components && console.log(`components.length: `, components?.length);
  }, [components]);

  useEffect(() => {
    // console.log(`\n-----\n`);
    // console.log(`>>>> selectedSlideIndex: `, selectedSlideIndex);
    // console.log(`>>>> selectedComponentIndex: `, selectedComponentIndex);
  }, [selectedSlideIndex, selectedComponentIndex]);

  return (
    <Grid container spacing={2}>
      <Grid xs={6} alignSelf="center">
        <h3>
          {role === 'teacher' ? 'Template for' : 'Assignment for'} {templateIdToDateString(id)}
        </h3>
      </Grid>

      <Grid xs={4}>
        {role === 'teacher' && !fetchComponents.isLoading ? (
          <Box display="flex" flexDirection="row" gap={1} justifyContent="end">
            <Card
              sx={{ display: 'inline-block' }}
              onClick={(event: any) => {
                addToArray([selectedSlideIndex], undefined, draggableRadioGroupTemplate());

                setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);

                event.stopPropagation();
                event.preventDefault();
              }}
            >
              <CardActionArea sx={{ px: 1 }}>
                <RadioGroup>
                  <FormControlLabel
                    control={<Radio readOnly checked={true} size="small" />}
                    label="Radio"
                    sx={{ mr: 1 }}
                  />
                </RadioGroup>
              </CardActionArea>
            </Card>

            <Card
              sx={{ display: 'inline-block' }}
              onClick={(event: any) => {
                addToArray([selectedSlideIndex], undefined, draggableCheckboxGroupTemplate());
                setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);

                event.stopPropagation();
                event.preventDefault();
              }}
            >
              <CardActionArea sx={{ px: 1 }}>
                <FormGroup>
                  <FormControlLabel
                    control={<Checkbox checked={true} size="small" />}
                    label="Checkbox"
                    sx={{ mr: 1 }}
                  />
                </FormGroup>
              </CardActionArea>
            </Card>
          </Box>
        ) : null}
      </Grid>

      <Grid xs={2} />

      {role === 'teacher' ? (
        <Grid xs={12}>
          <Divider />
        </Grid>
      ) : null}

      <Grid xs={12}>
        <ErrorOrLoading
          error={error || fetchComponents.error || saveComponents.error}
          isLoading={isLoading || fetchComponents.isLoading}
        />
      </Grid>

      <Grid
        xs={role === 'teacher' ? 2 : 3}
        sx={{ maxHeight: 'calc(100vh - 165px)', overflowY: 'scroll', overflowX: 'hidden' }}
      >
        <Box ref={minisRef} gap={1} display="flex" flexDirection="column" sx={{ height: 'auto' }}>
          {slides?.length
            ? slides.map((slide, i) => (
                <Card
                  key={slide}
                  style={{
                    border: `1px solid ${i === selectedSlideIndex ? theme.palette.primary.main : 'transparent'}`,
                  }}
                >
                  <CardActionArea
                    onClick={() => {
                      setSelectedSlideIndex(i);
                      setSelectedComponentIndex(-1);
                    }}
                  >
                    <img src={slide} width="100%" alt={slide} />

                    <div style={{ zoom: minisRatio || DEFAULT_MINI_PREVIEW_RATIO }}>
                      <ReactFromJSON entry={components[i]} mapping={componentMappingMini} />
                    </div>
                  </CardActionArea>
                </Card>
              ))
            : null}
        </Box>
      </Grid>

      {role === 'student' ? <Grid xs={1} /> : null}

      <Grid xs={8} sx={{ maxHeight: 'calc(100vh - 165px)', overflowY: 'scroll', overflowX: 'hidden' }}>
        <Box ref={canvasRef} display="flex" flexDirection="column" gap={1} sx={{ height: 'auto' }}>
          {slides?.length ? (
            <Card sx={{ position: 'relative' }}>
              <img
                src={slides?.[selectedSlideIndex]}
                width="100%"
                alt={slides?.[selectedSlideIndex]}
                onClick={() => setSelectedComponentIndex(-1)}
              />

              <ReactFromJSON entry={components[selectedSlideIndex]} mapping={componentMapping} />
            </Card>
          ) : null}
        </Box>
      </Grid>

      {role === 'teacher' ? (
        <Grid xs={2} sx={{ maxHeight: 'calc(100vh - 165px)', overflowY: 'scroll', overflowX: 'hidden' }}>
          <Box gap={2} display="flex" flexDirection="column" sx={{ height: 'auto' }}>
            {selectedComponentIndex !== -1 && (
              <>
                <AppTextField
                  label="x"
                  type="number"
                  {...getToolbarElemProps([selectedSlideIndex, selectedComponentIndex, 'props', 'position', 'x'], {
                    postProcessor: parseInt,
                  })}
                />
                <AppTextField
                  label="y"
                  type="number"
                  {...getToolbarElemProps([selectedSlideIndex, selectedComponentIndex, 'props', 'position', 'y'], {
                    postProcessor: parseInt,
                  })}
                />

                <MuiColorInput
                  label="background colour"
                  size="small"
                  format="hex8"
                  {...getToolbarElemProps([
                    selectedSlideIndex,
                    selectedComponentIndex,
                    'props',
                    'children',
                    'props',
                    'sx',
                    'backgroundColor',
                  ])}
                />

                <AppTextField
                  label="scale (%)"
                  type="number"
                  value={Math.round(
                    (getComponents([
                      selectedSlideIndex,
                      selectedComponentIndex,
                      'props',
                      'children',
                      'props',
                      'children',
                      0,
                      'props',
                      'sx',
                      'zoom',
                    ]) || 1) * 100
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
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'gap'],
                    { postProcessor: parseInt }
                  )}
                />

                <AppTextField
                  label="offset left"
                  type="number"
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pl'],
                    { postProcessor: parseInt }
                  )}
                />

                <AppTextField
                  label="offset top"
                  type="number"
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pt'],
                    { postProcessor: parseInt }
                  )}
                />

                <AppTextField
                  label="offset right"
                  type="number"
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pr'],
                    { postProcessor: parseInt }
                  )}
                />

                <AppTextField
                  label="offset bottom"
                  type="number"
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pb'],
                    { postProcessor: parseInt }
                  )}
                />

                <Divider />

                <AppTextField
                  select
                  label="Orientation"
                  {...getToolbarElemProps(
                    [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'row'],
                    { preProcessor: (value: boolean) => (value ? 1 : 0), postProcessor: Boolean }
                  )}
                >
                  <MenuItem value={1}>Row</MenuItem>
                  <MenuItem value={0}>Column</MenuItem>
                </AppTextField>

                <Divider />

                <Typography>Labels</Typography>

                {components?.[selectedSlideIndex]?.[selectedComponentIndex]?.props?.children?.props?.children?.map(
                  (elem: Record<string, any>, i: number, elements: any[]) => (
                    <Box display="flex" flexDirection="row" gap={1} alignItems="center" key={i}>
                      <AppTextField
                        {...getToolbarElemProps([
                          selectedSlideIndex,
                          selectedComponentIndex,
                          'props',
                          'children',
                          'props',
                          'children',
                          i,
                          'props',
                          'label',
                        ])}
                      />

                      {elements.length > 1 ? (
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => {
                            removeFromArray(
                              [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'children'],
                              i
                            );

                            reassignControlValues({
                              getValue: getComponents,
                              patchValue: patchComponents,
                              parentPath: [
                                selectedSlideIndex,
                                selectedComponentIndex,
                                'props',
                                'children',
                                'props',
                                'children',
                              ],
                            });
                          }}
                        >
                          <RemoveIcon fontSize="small" />
                        </IconButton>
                      ) : null}

                      <IconButton
                        size="small"
                        color="success"
                        onClick={() => {
                          addToArray(
                            [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'children'],
                            i
                          );

                          reassignControlValues({
                            getValue: getComponents,
                            patchValue: patchComponents,
                            parentPath: [
                              selectedSlideIndex,
                              selectedComponentIndex,
                              'props',
                              'children',
                              'props',
                              'children',
                            ],
                          });
                        }}
                      >
                        <AddIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  )
                )}

                <Divider />

                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  fullWidth
                  onClick={() => {
                    removeFromArray([selectedSlideIndex], selectedComponentIndex);
                    setSelectedComponentIndex(-1);
                  }}
                >
                  Delete
                </Button>
              </>
            )}
          </Box>
        </Grid>
      ) : null}
    </Grid>
  );
}
