import AddIcon from '@mui/icons-material/Add';
import AddBoxIcon from '@mui/icons-material/AddBox';
import CheckIcon from '@mui/icons-material/Check';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import RemoveIcon from '@mui/icons-material/Remove';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { Box, DialogActions, DialogContent, Divider, MenuItem, Stack, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Unstable_Grid2';
import { useWindowSize } from '@uidotdev/usehooks';
import { MuiColorInput } from 'mui-color-input';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import useObjectState from '../../hooks/useObjectState';
import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import {
  DraggableGroupElement,
  FormControlLabelElement,
  ResponseData,
  Settings,
  UploadsResponseData,
} from '../../types';
import { forEachComponent } from '../../utils/primitives';
import {
  draggableCheckboxGroupTemplate,
  draggableRadioGroupTemplate,
  getComponentMapping,
  reassignControlValues,
} from '../../utils/reactFromJSON.utils';
import ActionButton from '../atoms/ActionButton';
import AppTextField from '../atoms/AppTextField';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import MenuButton from '../atoms/MenuButton';
import DraggableDialog from '../molecules/DraggableDialog';

const defaultSettings = {
  zoom: 1,
};

const DEFAULT_MINI_PREVIEW_RATIO = 0.22913;
const OFFSET_TOP = 114;
const PAGE_WIDTH = 800;
const PAGE_HEIGHT = PAGE_WIDTH * 1.4141;

function getSlides(id: string, data: UploadsResponseData | null): string[] {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

const defaultComponents: DraggableGroupElement[][] = [[]];

export default function TemplatePage() {
  const { id = '' } = useParams();
  const { role } = useRole();
  const { setPageName, setPagePrefix } = usePageName();
  const windowSize = useWindowSize();

  const { data, isLoading, error } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });

  const { value: settings, patchValue: patchSettings } = useObjectState<Settings>(defaultSettings);
  const slides = getSlides(id, data);

  const minisRef = useRef<any>();
  const canvasParentRef = useRef<any>();
  const canvasRef = useRef<any>();
  const [minisRatio, setMinisRatio] = useState<number>(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isWideScreen, setIsWideScreen] = useState(true);
  const [showStudentsScore, setShowStudentsScore] = useState(false);

  const {
    value: components,
    setValue: setComponents,
    getValue: getComponents,
    patchValue: patchComponents,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
    getPercentToolbarElemProps,
    uncheckAll,
  } = useToolbarElemProps<DraggableGroupElement>(defaultComponents);

  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);

  const totalScore = useMemo(
    () =>
      (components || []).reduce((pageAcc: number, componentPage: DraggableGroupElement[]) => {
        const result = (componentPage || []).reduce((acc: number, component: DraggableGroupElement) => {
          return acc + (component?.props?.score || 1);
        }, 0);

        return pageAcc + result;
      }, 0),
    [role, components]
  );

  const currentScore = useMemo(() => {
    let _currentScore = 0;

    forEachComponent(components, (component, selectedSlideIndex, selectedComponentIndex) => {
      const correctAnswersObj: { [key: string]: boolean } = {};

      const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
      const groupElementProps = [...draggableElementProps, 'children', 'props'];
      const siblingsPath = [...groupElementProps, 'children'];

      getComponents(siblingsPath)?.forEach((elem: any, i: number) => {
        const formControlLabelProps = getComponents([...siblingsPath, i, 'props']);
        correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;
      });

      const studentAnswers = Object.keys(correctAnswersObj).filter((key) => correctAnswersObj[key]);

      const correctAnswers = getComponents([...draggableElementProps, 'correctAnswers']) || [];

      if (studentAnswers.sort().join(',').toLowerCase() === correctAnswers.sort().join(',').toLowerCase()) {
        _currentScore++;
      }
    });

    return _currentScore;
  }, [role, components]);

  const fetchComponents = useEndpoint<ResponseData>(`/api/components/${id}`, {
    callOnInit: true,
    onFetch: ({ data }: any) => {
      setComponents(data);

      if (role === 'student') {
        uncheckAll();
      }
    },
  });

  const saveComponents = useEndpoint<ResponseData>(`/api/components/${id}`, { method: 'POST' });

  useEffect(() => {
    if (!canvasParentRef.current || !canvasRef.current) {
      return;
    }

    setIsWideScreen(canvasParentRef.current.offsetWidth > canvasRef.current.offsetWidth * settings.zoom);
  }, [windowSize, settings]);

  useEffect(() => {
    setPagePrefix(role === 'teacher' ? 'Edit Activity: ' : 'Assignment: ');
    setPageName(id);
    if (role === 'teacher') {
      fetchComponents.call();
    } else {
      uncheckAll();
    }
  }, [role, id, setPageName, setPagePrefix]);

  useEffect(() => {
    if (role === 'teacher' && components && fetchComponents.loadedAt && Date.now() - fetchComponents.loadedAt > 1000) {
      saveComponents.call({ data: components }).then();
    }
  }, [components]);

  useEffect(() => {
    setMinisRatio(0);
    setSelectedComponentIndex(-1);
    setShowStudentsScore(false);
  }, [role]);

  useEffect(() => {
    if (minisRatio || !minisRef.current || !canvasRef.current) {
      return;
    }

    setMinisRatio((minisRef.current.querySelector('img')?.width || 130) / canvasRef.current.offsetWidth);
  });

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
    [getComponents, patchComponents, selectedSlideIndex]
  );

  const componentMappingMini = useMemo(() => {
    return getComponentMapping({
      settings,
      showStudentsScore: false,
      selectedComponentIndex: -1,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setZoom,
    });
  }, [settings, patchComponents, selectedSlideIndex]);

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      settings,
      showStudentsScore,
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

        const correctAnswersObj: { [key: string]: boolean } = {};

        const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
        const groupElementProps = [...draggableElementProps, 'children', 'props'];
        const siblingsPath = [...groupElementProps, 'children'];

        getComponents(siblingsPath)?.forEach((elem: any, i: number) => {
          const formControlLabelProps = getComponents([...siblingsPath, i, 'props']);
          const currentChecked = !!formControlLabelProps?.checked;

          correctAnswersObj[formControlLabelProps.value] = currentChecked;

          if (control.type === 'Radio' && i !== controlIndex && currentChecked && checked) {
            patchComponents([...siblingsPath, i, 'props', 'checked'], false);
            correctAnswersObj[formControlLabelProps.value] = false;
          }

          if (i === controlIndex) {
            patchComponents([...siblingsPath, i, 'props', 'checked'], checked);
            correctAnswersObj[formControlLabelProps.value] = checked;
          }
        });

        if (role === 'teacher') {
          const correctAnswers = Object.keys(correctAnswersObj).filter((key) => correctAnswersObj[key]);
          patchComponents([...draggableElementProps, 'correctAnswers'], correctAnswers);
        }
      },
      openModal: () => {
        if (role === 'teacher') {
          setIsDialogOpen(true);
        }
      },
    });
  }, [role, settings, showStudentsScore, patchComponents, selectedSlideIndex, selectedComponentIndex]);

  // useEffect(() => {
  //   console.log(`\n-----\n`);
  //   console.log(`components: `, JSON.stringify(components, null, 2));
  //   components && console.log(`components.length: `, components?.length);
  // }, [components]);
  //
  // useEffect(() => {
  //   console.log(`\n-----\n`);
  //   console.log(`>>>> selectedSlideIndex: `, selectedSlideIndex);
  //   console.log(`>>>> selectedComponentIndex: `, selectedComponentIndex);
  // }, [selectedSlideIndex, selectedComponentIndex]);

  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <Box
          display="flex"
          flexDirection="row"
          gap={1}
          justifyContent="start"
          alignItems="center"
          sx={{ mx: -1, px: 1, py: 1, backgroundColor: '#f7f7f7', flex: '1 1 auto' }}
        >
          <>
            <MenuButton
              label={
                <Stack direction="row" spacing={1}>
                  <ZoomInIcon />
                  {settings.zoom !== 1 ? <Box>({Math.round(settings.zoom * 100)}%)</Box> : null}
                </Stack>
              }
              items={[
                {
                  icon: <ZoomInIcon />,
                  label: 'Zoom In',
                  onClick: () => {
                    patchSettings({ zoom: Math.round(Math.min(4, settings.zoom + 0.1) * 10) / 10 });
                  },
                  disabled: fetchComponents.isLoading,
                },
                {
                  icon: <ZoomOutIcon />,
                  label: 'Zoom Out',
                  onClick: () => {
                    patchSettings({ zoom: Math.round(Math.max(0.2, settings.zoom - 0.1) * 10) / 10 });
                  },
                  disabled: fetchComponents.isLoading,
                },
                {
                  icon: <CheckIcon sx={{ fill: settings.zoom === 0.5 ? undefined : 'transparent' }} />,
                  label: '50%',
                  onClick: () => {
                    patchSettings({ zoom: 0.5 });
                  },
                  disabled: fetchComponents.isLoading,
                },
                {
                  icon: <CheckIcon sx={{ fill: settings.zoom === 1 ? undefined : 'transparent' }} />,
                  label: '100%',
                  onClick: () => {
                    patchSettings({ zoom: 1 });
                  },
                  disabled: fetchComponents.isLoading,
                },
                {
                  icon: <CheckIcon sx={{ fill: settings.zoom === 2 ? undefined : 'transparent' }} />,
                  label: '200%',
                  onClick: () => {
                    patchSettings({ zoom: 2 });
                  },
                  disabled: fetchComponents.isLoading,
                },
                {
                  icon: <CheckIcon sx={{ fill: settings.zoom === 3 ? undefined : 'transparent' }} />,
                  label: '300%',
                  onClick: () => {
                    patchSettings({ zoom: 3 });
                  },
                  disabled: fetchComponents.isLoading,
                },
              ]}
            />

            {role === 'teacher' ? (
              <>
                <Divider orientation="vertical" variant="middle" flexItem />

                <MenuButton
                  startIcon={<AddBoxIcon />}
                  label="Insert"
                  items={[
                    {
                      icon: <CheckBoxIcon />,
                      label: 'Checkbox / Multiselect',
                      onClick: () => {
                        addToArray([selectedSlideIndex], undefined, draggableCheckboxGroupTemplate());
                        setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                      },
                      disabled: fetchComponents.isLoading,
                    },
                    {
                      icon: <RadioButtonCheckedIcon />,
                      label: 'Multiple Choice',
                      onClick: () => {
                        addToArray([selectedSlideIndex], undefined, draggableRadioGroupTemplate());
                        setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                      },
                      disabled: fetchComponents.isLoading,
                    },
                  ]}
                />
              </>
            ) : null}

            <Box sx={{ flex: '1 1 auto' }} />

            {role === 'teacher' ? (
              <>
                <Divider orientation="vertical" variant="middle" flexItem />

                <Typography fontSize="14px" fontWeight={500} color="rgba(0,0,0,0.7)">
                  <span>Total points:</span>{' '}
                  <Typography
                    sx={{
                      display: 'inline-block',
                      backgroundColor: '#28a745',
                      color: 'white',
                      borderRadius: 1,
                      padding: '0 5px',
                      fontWeight: 700,
                      fontSize: '14px',
                      lineHeight: '21px',
                    }}
                  >
                    {totalScore}
                  </Typography>
                </Typography>
              </>
            ) : showStudentsScore ? (
              <>
                <ActionButton onClick={() => setShowStudentsScore(false)}>Continue</ActionButton>
                <ActionButton
                  onClick={() => {
                    uncheckAll();
                    setShowStudentsScore(false);
                  }}
                >
                  Reset
                </ActionButton>
                <Typography fontSize="14px" fontWeight={500} color="rgba(0,0,0,0.7)">
                  Score: {currentScore} / {totalScore} (
                  {(Math.round((currentScore / totalScore) * 10000) / 100).toFixed(2)} %)
                </Typography>
              </>
            ) : (
              <ActionButton onClick={() => setShowStudentsScore(true)}>Get my score</ActionButton>
            )}
          </>
        </Box>
      </Grid>

      <Grid xs={12}>
        <ErrorOrLoading
          error={error || fetchComponents.error || saveComponents.error}
          isLoading={isLoading || fetchComponents.isLoading}
          sx={{ pb: 1 }}
        />

        <Stack spacing={1} direction="row" sx={{ maxWidth: 'calc(100vw - 16px)', minHeight: '100vh' }}>
          <Box sx={{ maxHeight: `calc(100vh - ${OFFSET_TOP}px)`, overflowY: 'scroll', overflowX: 'auto' }}>
            <Box
              ref={minisRef}
              gap={1}
              display="flex"
              flexDirection="column"
              sx={{ width: 220, minWidth: 220, height: 'auto', flex: '1 1 auto' }}
            >
              {slides?.length
                ? slides.map((slide, i) => (
                    <Box
                      key={slide}
                      onClick={() => {
                        setSelectedSlideIndex(i);
                        setSelectedComponentIndex(-1);

                        setTimeout(() => {
                          canvasParentRef?.current.scrollTo(0, 0);
                        });
                      }}
                      sx={{
                        background: i === selectedSlideIndex ? 'rgb(253, 247, 230)' : 'transparent',
                        height: 200,
                        p: 1,
                        position: 'relative',
                      }}
                    >
                      <Box
                        sx={{
                          position: 'absolute',
                          p: 1,
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          display: 'flex',
                          justifyContent: 'center',
                        }}
                      >
                        <Box sx={{ position: 'absolute', left: 0, top: 0, fontSize: 12, p: 1 }}>{i + 1}</Box>

                        <img
                          src={slide}
                          alt={slide}
                          style={{
                            position: 'absolute',
                            height: 'calc(100% - 16px)',
                            border: `2px solid ${i === selectedSlideIndex ? '#eda912' : 'lightgray'}`,
                            borderRadius: 4,
                          }}
                        />
                      </Box>

                      <Box
                        sx={{
                          position: 'absolute',
                          p: 1,
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          display: 'flex',
                          justifyContent: 'center',
                          paddingLeft: 'calc((220px - (100% - 16px) / 1.414) / 2)',
                          paddingRight: 'calc((220px - (100% - 16px) / 1.414) / 2)',
                        }}
                      >
                        <div
                          style={{
                            zoom: minisRatio || DEFAULT_MINI_PREVIEW_RATIO,
                            position: 'relative',
                            width: '100%',
                          }}
                        >
                          <ReactFromJSON entry={components[i]} mapping={componentMappingMini} />
                        </div>
                      </Box>
                    </Box>
                  ))
                : null}
            </Box>
          </Box>

          <Box
            ref={canvasParentRef}
            display="flex"
            sx={{
              height: 'auto',
              border: '1px solid #000',
              backgroundColor: '#ddd',
              maxHeight: `calc(100vh - ${OFFSET_TOP}px)`,
              overflowY: 'scroll',
              overflowX: 'auto',
              flex: '1 100 auto',
              position: 'relative',
              justifyContent: isWideScreen ? 'center' : 'start',
            }}
          >
            {slides?.length ? (
              <Box
                ref={canvasRef}
                display="inline-flex"
                sx={{
                  zoom: settings.zoom,
                  width: PAGE_WIDTH,
                  minWidth: PAGE_WIDTH,
                  height: PAGE_HEIGHT,
                  position: 'relative',
                }}
              >
                <img
                  src={slides?.[selectedSlideIndex]}
                  alt={slides?.[selectedSlideIndex]}
                  onClick={() => setSelectedComponentIndex(-1)}
                  style={{ width: '100%', height: '100%' }}
                />

                <ReactFromJSON entry={components[selectedSlideIndex]} mapping={componentMapping} />
              </Box>
            ) : null}
          </Box>
        </Stack>
      </Grid>

      <DraggableDialog
        title="Edit element"
        hasMinimize={true}
        open={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
      >
        <DialogContent sx={{ overflow: 'visible' }}>
          <Box gap={2} display="flex" flexDirection="column" sx={{ height: 'auto', pt: 3 }}>
            {selectedComponentIndex !== -1 && (
              <Grid container spacing={2}>
                <Grid xs={6}>
                  <AppTextField
                    label="x (%)"
                    type="number"
                    {...getPercentToolbarElemProps([
                      selectedSlideIndex,
                      selectedComponentIndex,
                      'props',
                      'position',
                      'x',
                    ])}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="y (%)"
                    type="number"
                    {...getPercentToolbarElemProps([
                      selectedSlideIndex,
                      selectedComponentIndex,
                      'props',
                      'position',
                      'y',
                    ])}
                  />
                </Grid>

                <Grid xs={6}>
                  <MuiColorInput
                    fullWidth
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
                </Grid>
                <Grid xs={6}>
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
                </Grid>

                <Grid xs={12}>
                  <Divider />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="offset left"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pl'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="offset top"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pt'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>
                <Grid xs={6}>
                  <AppTextField
                    label="offset right"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pr'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="offset bottom"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pb'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>
                <Grid xs={6}>
                  <AppTextField
                    label="items gap"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'gap'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>
                <Grid xs={6}>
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
                </Grid>
                <Grid xs={12}>
                  <Divider />
                </Grid>
                <Grid xs={12}>
                  <Typography>Labels</Typography>
                </Grid>
                <Grid xs={12} display="flex" flexDirection="column" gap={1}>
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
                </Grid>
              </Grid>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Grid container spacing={2} width="100%">
            <Grid xs={4}>
              <Button
                variant="outlined"
                color="error"
                size="small"
                fullWidth
                onClick={() => {
                  removeFromArray([selectedSlideIndex], selectedComponentIndex);
                  setSelectedComponentIndex(-1);
                  setIsDialogOpen(false);
                }}
              >
                Delete Element
              </Button>
            </Grid>

            <Grid xs={8} display="flex" justifyContent="end">
              <Button onClick={() => setIsDialogOpen(false)}>Done</Button>
            </Grid>
          </Grid>
        </DialogActions>
      </DraggableDialog>
    </Grid>
  );
}
