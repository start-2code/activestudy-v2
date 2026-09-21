import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import RemoveIcon from '@mui/icons-material/Remove';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Unstable_Grid2';
import { useWindowSize } from '@uidotdev/usehooks';
import { MuiColorInput } from 'mui-color-input';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';
import { useDebouncedCallback } from 'use-debounce';

import useEndpoint from '../../hooks/useEndpoint';
import useObjectState from '../../hooks/useObjectState';
import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import {
  ActivityResultsResponseData,
  ResponseData,
  Settings,
  StudentAnswer,
  UploadsResponseData,
} from '../../types';
import { getComponentMapping, reassignControlValues } from '../../utils/reactFromJSON.utils';
import ActionButton from '../atoms/ActionButton';
import AppTextField from '../atoms/AppTextField';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import DraggableDialog from '../molecules/DraggableDialog';
import PrimaryToolbar from '../organisms/PrimaryToolbar';
import SecondaryToolbar from '../organisms/SecondaryToolbar';

const defaultSettings = {
  zoom: 1,
  defaultScore: 1,
};

const DEFAULT_MINI_PREVIEW_RATIO = 0.22913;
const OFFSET_TOP = 114;
const PAGE_WIDTH = 800;
const PAGE_HEIGHT = PAGE_WIDTH * 1.4141;

function getSlides(id: string, data: UploadsResponseData | null): string[] {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

function formatAnswer(answer: StudentAnswer['answer']) {
  if (Array.isArray(answer)) {
    return answer.length ? answer.join(', ') : 'No answer';
  }
  return answer === '' ? 'No answer' : answer;
}

function formatRichTextAnswer(answer: StudentAnswer['answer']) {
  return formatAnswer(answer)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function TemplatePage() {
  const { id = '' } = useParams();
  const { role, isStudentPreview } = useRole();
  //const { setPageName, setPagePrefix, pagePrefix, pageName, setIsPageNameEditable } = usePageName();
  const { setPageName, setPagePrefix, pagePrefix, pageName,setIsPageNameEditable } = usePageName();
  const windowSize = useWindowSize();

  const { data, isLoading, error } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });

  const { value: settings, patchValue: patchSettings } = useObjectState<Settings>(defaultSettings);
  const slides = getSlides(id, data);

  const minisRef = useRef<any>();
  const canvasParentRef = useRef<any>();
  const canvasRef = useRef<any>();
  const pendingPageFocusRef = useRef<'first' | 'last' | null>(null);
  const focusedStudentPageRef = useRef<string | null>(null);
  const [minisRatio, setMinisRatio] = useState<number>(0);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isResultsDialogOpen, setIsResultsDialogOpen] = useState(false);
  const [isWideScreen, setIsWideScreen] = useState(true);
  const [showStudentsScore, setShowStudentsScore] = useState(false);
  const [studentFocusGeneration, setStudentFocusGeneration] = useState(0);
  const [isLeftPaneVisible, setIsLeftPaneVisible] = useState(true);
  const [resultEmailMessage, setResultEmailMessage] = useState<{
    severity: 'success' | 'warning';
    text: string;
  } | null>(null);

  const {
    value: components,
    setValue: setComponents,
    getValue: getComponents,
    getValueAsync,
    patchValue: patchComponents,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
    getPercentToolbarElemProps,
    uncheckAll,
    selectedSlideIndex,
    setSelectedSlideIndex,
    selectedComponentIndex,
    setSelectedComponentIndex,
    setTabIndex,
    resizedComponentIndex,
    setResizedComponentIndex,
    totalScore,
    currentScore,
  } = useToolbarElemProps();
  const getComponentsRef = useRef(getComponents);
  getComponentsRef.current = getComponents;
  const getCurrentComponents = useCallback((path: string | any[]) => getComponentsRef.current(path), []);

  const [currentPage, setCurrentPage] = useState(0);
  const totalPages = slides.length; // Assuming `slides` is an array of your pages

  const focusActivityElement = useCallback((element?: HTMLElement) => {
    if (!element) {
      return false;
    }

    element.focus();
    if (element instanceof HTMLIFrameElement) {
      element.contentWindow?.focus();
      element.contentDocument?.body?.focus();
    }
    return document.activeElement === element;
  }, []);

  const getFocusableElements = useCallback(() => {
    if (!canvasRef.current) {
      return [];
    }

    const regularElements = Array.from<HTMLElement>(
      canvasRef.current.querySelectorAll(
        'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    )
      .filter(
        (element) =>
          element.tabIndex >= 0 &&
          element.offsetParent !== null &&
          !element.closest('[data-rich-text-editor]')
      );
    const richTextFrames = Array.from<HTMLElement>(
      canvasRef.current.querySelectorAll('[data-rich-text-editor] [data-activity-rich-text="true"]')
    );

    return [...regularElements, ...richTextFrames].sort((first, second) => {
        const firstOrder = Number(first.closest('[data-tab-order]')?.getAttribute('data-tab-order') || first.tabIndex);
        const secondOrder = Number(second.closest('[data-tab-order]')?.getAttribute('data-tab-order') || second.tabIndex);
        return firstOrder - secondOrder;
      });
  }, []);

  const handleStudentTab = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (role !== 'student' || event.key !== 'Tab' || totalPages === 0) {
        return false;
      }

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) {
        return false;
      }

      const eventDocument = (event.target as Node | null)?.ownerDocument;
      const eventTarget = event.target as Node | null;
      const activeElementIndex = focusableElements.findIndex(
        (element) =>
          document.activeElement === element ||
          element === eventTarget ||
          (!!eventTarget && element.contains(eventTarget)) ||
          (element instanceof HTMLIFrameElement && eventDocument !== document && element.contentDocument === eventDocument)
      );
      const activeElement = activeElementIndex >= 0 ? focusableElements[activeElementIndex] : null;
      const isAtFirstElement = activeElementIndex === 0;
      const isAtLastElement = activeElementIndex === focusableElements.length - 1;
      const shouldMoveBackward = event.shiftKey && isAtFirstElement;
      const shouldMoveForward = !event.shiftKey && isAtLastElement;

      if (activeElementIndex >= 0 && !shouldMoveBackward && !shouldMoveForward) {
        event.preventDefault();
        const targetIndex = activeElementIndex + (event.shiftKey ? -1 : 1);
        focusActivityElement(focusableElements[targetIndex]);
        return true;
      }

      if (!shouldMoveBackward && !shouldMoveForward) {
        return false;
      }

      const direction = shouldMoveBackward ? -1 : 1;
      let targetPage = selectedSlideIndex;

      for (let offset = 0; offset < totalPages; offset++) {
        targetPage = (targetPage + direction + totalPages) % totalPages;
        if (components[targetPage]?.length) {
          break;
        }
      }

      event.preventDefault();
      const focusTarget = shouldMoveBackward ? 'last' : 'first';

      if (targetPage === selectedSlideIndex) {
        const targetElement =
          focusTarget === 'first' ? focusableElements[0] : focusableElements[focusableElements.length - 1];
        focusActivityElement(targetElement);
        return true;
      }

      pendingPageFocusRef.current = focusTarget;
      activeElement?.blur();
      setSelectedSlideIndex(targetPage);
      return true;
    },
    [components, focusActivityElement, getFocusableElements, role, selectedSlideIndex, setSelectedSlideIndex, totalPages]
  );
  const handleStudentTabRef = useRef(handleStudentTab);
  handleStudentTabRef.current = handleStudentTab;
  const handleRichTextKeyDown = useCallback(
    (event: KeyboardEvent) => handleStudentTabRef.current(event as any),
    []
  );

  // Refs to store the components
  //const focusableElementsRefs = useRef<HTMLDivElement[][]>([]);
  const focusableElementsRefs = useRef<HTMLElement[][]>([]);

  const handlePreviousPage = useCallback(() => {
    console.log('PrevPageCaleld'); 
    setCurrentPage((prev) => Math.max(prev - 1, 0));
    setSelectedSlideIndex((prev) => Math.max(prev - 1, 0));
  }, [currentPage]);

  const handleNextPage = useCallback(() => {
    console.log('NextPageCaleld'); 
    setCurrentPage((prev) => Math.min(prev + 1, totalPages - 1));
    setSelectedSlideIndex((prev) => Math.min(prev + 1, totalPages - 1));
  }, [totalPages,currentPage]);

  //useEffect(() => {
    //const handleKeyDown = (event: KeyboardEvent) => {
    //  if (event.key === 'ArrowLeft') {
    //    handlePreviousPage();
    //  } else if (event.key === 'ArrowRight') {
    //    handleNextPage();
    //  }
    //};

    //window.addEventListener('keydown', handleKeyDown);

    //return () => {
      //window.removeEventListener('keydown', handleKeyDown);
    //};
  //}, [handlePreviousPage, handleNextPage]);
  
  useEffect(() => {
    console.log('Current page changed:', currentPage); // Log when the page changes
  }, [currentPage]);

  useEffect(() => {
    setCurrentPage(selectedSlideIndex);

    if (!pendingPageFocusRef.current) {
      return;
    }

    const focusTarget = pendingPageFocusRef.current;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let isCancelled = false;

    const focusPendingElement = () => {
      if (isCancelled) {
        return;
      }

      const focusableElements = getFocusableElements();
      const targetElement =
        focusTarget === 'first' ? focusableElements[0] : focusableElements[focusableElements.length - 1];
      const configuredOrders = (components[selectedSlideIndex] || []).map(
        (component) => component?.props?.tabIndex || Number.MAX_SAFE_INTEGER
      );
      const expectedOrder =
        focusTarget === 'first' ? Math.min(...configuredOrders) : Math.max(...configuredOrders);
      const renderedOrder = Number(
        targetElement?.closest('[data-tab-order]')?.getAttribute('data-tab-order') || targetElement?.tabIndex
      );

      if (targetElement && renderedOrder === expectedOrder && focusActivityElement(targetElement)) {
        focusedStudentPageRef.current = `${isStudentPreview ? 'preview' : 'student'}:${selectedSlideIndex}`;
        pendingPageFocusRef.current = null;
        observer.disconnect();
      }
    };

    const observer = new MutationObserver(focusPendingElement);
    observer.observe(canvas, {
      attributes: true,
      attributeFilter: ['data-activity-rich-text'],
      childList: true,
      subtree: true,
    });
    const frame = window.requestAnimationFrame(focusPendingElement);

    return () => {
      isCancelled = true;
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [components, focusActivityElement, getFocusableElements, isStudentPreview, selectedSlideIndex]);

  useEffect(() => {
    const focusKey = `${isStudentPreview ? 'preview' : 'student'}:${selectedSlideIndex}`;
    if (
      role !== 'student' ||
      (focusedStudentPageRef.current === focusKey && canvasRef.current?.contains(document.activeElement)) ||
      pendingPageFocusRef.current ||
      !components[selectedSlideIndex]?.length
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let isCancelled = false;

    const focusFirstStudentElement = () => {
      if (isCancelled) {
        return;
      }

      const firstElement = getFocusableElements()[0];
      const firstConfiguredTabOrder = Math.min(
        ...components[selectedSlideIndex].map((component) => component?.props?.tabIndex || Number.MAX_SAFE_INTEGER)
      );
      const firstRenderedTabOrder = Number(
        firstElement?.closest('[data-tab-order]')?.getAttribute('data-tab-order') || firstElement?.tabIndex
      );
      if (
        firstElement &&
        firstRenderedTabOrder === firstConfiguredTabOrder &&
        focusActivityElement(firstElement)
      ) {
        focusedStudentPageRef.current = focusKey;
        observer.disconnect();
      }
    };

    const observer = new MutationObserver(focusFirstStudentElement);
    observer.observe(canvas, {
      attributes: true,
      attributeFilter: ['data-activity-rich-text'],
      childList: true,
      subtree: true,
    });
    const firstFrame = window.requestAnimationFrame(focusFirstStudentElement);

    return () => {
      isCancelled = true;
      observer.disconnect();
      window.cancelAnimationFrame(firstFrame);
    };
  }, [
    components,
    focusActivityElement,
    getFocusableElements,
    isStudentPreview,
    role,
    selectedSlideIndex,
    slides.length,
    studentFocusGeneration,
  ]);

  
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
  const saveStudentResult = useEndpoint<ResponseData>(`/api/results/${id}`, { method: 'POST' });
  const activityResults = useEndpoint<ActivityResultsResponseData>(`/api/teacher/results/${id}`);

  const openResultsDialog = () => {
    setIsResultsDialogOpen(true);
    activityResults.call().catch(() => undefined);
  };

  useEffect(() => {
    if (!canvasParentRef.current || !canvasRef.current) {
      return;
    }

    setIsWideScreen(canvasParentRef.current.offsetWidth > canvasRef.current.offsetWidth * (settings.zoom || 1));
  }, [windowSize, settings]);

  useEffect(() => {


    //setPagePrefix(role === 'teacher' ? 'Edit Activity: ' : 'Assignment: ');
    //setPageName(id);
    if ( role === 'teacher') {
      setPagePrefix('Edit Activity');
      setPageName(id);
      setIsPageNameEditable(true);
    } else {
      setPagePrefix('Assignment');
      setPageName(id);
      setIsPageNameEditable(false);      
    }

    if (role === 'teacher') {
      fetchComponents.call();
    } else {
      uncheckAll();
    }
  }, [role, id, setPageName, setPagePrefix]);

  useEffect(() => {
    if (role === 'teacher' && components && fetchComponents.loadedAt && Date.now() - fetchComponents.loadedAt > 1000) {
      const timeoutId = window.setTimeout(() => {
        saveComponents.call({ data: components }).catch(() => undefined);
      }, 400);

      return () => window.clearTimeout(timeoutId);
    }
  }, [components]);

  useEffect(() => {
    setMinisRatio(0);
    setSelectedComponentIndex(-1);
    setShowStudentsScore(false);
    focusedStudentPageRef.current = null;

    if (role === 'student') {
      setCurrentPage(0);
      setSelectedSlideIndex(0);
      setStudentFocusGeneration((generation) => generation + 1);
    }
  }, [isStudentPreview, role]);

  useEffect(() => {
    if (minisRatio || !minisRef.current || !canvasRef.current) {
      return;
    }

    setMinisRatio((minisRef.current.querySelector('img')?.width || 130) / canvasRef.current.offsetWidth);
  });

  



  const subComponentPropsPath = useMemo(() => {
    return [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props'];
  }, [selectedComponentIndex, selectedSlideIndex]);

  const isSelectElement = getComponents([...subComponentPropsPath, 'children', 'type']) === 'Select';
  const editableComponentPropsPath = useMemo(
    () => (isSelectElement ? [...subComponentPropsPath, 'children', 'props'] : subComponentPropsPath),
    [isSelectElement, subComponentPropsPath]
  );
  const controlsListPath = useMemo(() => {
    return isSelectElement
      ? [...subComponentPropsPath, 'children', 'props', 'children']
      : [...subComponentPropsPath, 'children'];
  }, [isSelectElement, subComponentPropsPath]);

  const setDims = useCallback(
    (index: number, { width, height }: { width: number | 'auto'; height: number | 'auto' }) => {
      if (getComponents(editableComponentPropsPath)) {
        patchComponents([...editableComponentPropsPath, 'sx', 'width'], width);
        patchComponents([...editableComponentPropsPath, 'sx', 'height'], height);
        return;
      }
    },
    [editableComponentPropsPath, getComponents, patchComponents]
  );

  const zoom = useMemo(() => {
    if (!isSelectElement && getComponents(controlsListPath)) {
      return Math.round((getComponents([...controlsListPath, 0, 'props', 'sx', 'zoom']) || 1) * 100);
    }

    return Math.round((getComponents([...editableComponentPropsPath, 'sx', 'zoom']) || 1) * 100);
  }, [controlsListPath, editableComponentPropsPath, getComponents, isSelectElement]);

  const setZoom = useCallback(
    (index: number, zoom: number) => {
      const elemCount = getComponents(controlsListPath)?.length;

      if (elemCount === undefined || isSelectElement) {
        patchComponents([...editableComponentPropsPath, 'sx', 'zoom'], zoom);
        return;
      }

      for (let i = 0; i < elemCount; i++) {
        patchComponents([...controlsListPath, i, 'props', 'sx', 'zoom'], zoom);
      }
    },
    [controlsListPath, editableComponentPropsPath, getComponents, isSelectElement, patchComponents]
  );

  const componentMappingMini = useMemo(() => {
    return getComponentMapping({
      renderType: 'mini',
      settings,
      showStudentsScore: false,
      selectedComponentIndex: -1,
      resizedComponentIndex: -1,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setDims,
      setZoom,
    });
  }, [settings, patchComponents, selectedSlideIndex]);

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      renderType: 'full',
      settings,
      showStudentsScore,
      selectedComponentIndex,
      setSelectedComponentIndex,
      resizedComponentIndex,
      setResizedComponentIndex,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setTextValue: (index, value) => {
        if (index === -1) {
          return;
        }

        const draggableElementProps = [selectedSlideIndex, index, 'props'];
        const childType = getCurrentComponents([...draggableElementProps, 'children', 'type']);
        const valuePropsPath =
          childType === 'FormControl'
            ? [...draggableElementProps, 'children', 'props', 'children', 'props']
            : [...draggableElementProps, 'children', 'props'];

        patchComponents([...valuePropsPath, 'value'], value);

        if (role === 'teacher' && !getCurrentComponents([...draggableElementProps, 'ungraded'])) {
          patchComponents([...draggableElementProps, 'correctAnswers'], Array.isArray(value) ? value : [value]);
        }
      },
      setDims,
      setZoom,
      markChecked: async (control, controlIndex, checked, componentIndex) => {
        if (componentIndex === -1) {
          return;
        }

        const correctAnswersObj: { [key: string]: boolean } = {};

        const draggableElementProps = [selectedSlideIndex, componentIndex, 'props'];
        const groupElementProps = [...draggableElementProps, 'children', 'props'];
        const siblingsPath = [...groupElementProps, 'children'];

        await Promise.all(
          (
            await getValueAsync(siblingsPath)
          )?.map(async (elem: any, i: number) => {
            const formControlLabelProps = await getValueAsync([...siblingsPath, i, 'props']);

            correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;

            if (control.type === 'Radio' && i !== controlIndex && checked) {
              patchComponents([...siblingsPath, i, 'props', 'checked'], false);
              correctAnswersObj[formControlLabelProps.value] = false;
            }

            if (i === controlIndex) {
              patchComponents([...siblingsPath, i, 'props', 'checked'], checked);
              correctAnswersObj[formControlLabelProps.value] = checked;
            }
          })
        );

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
      onRichTextKeyDown: handleRichTextKeyDown,
    });
  }, [
    getCurrentComponents,
    handleRichTextKeyDown,
    role,
    settings,
    showStudentsScore,
    patchComponents,
    selectedSlideIndex,
    selectedComponentIndex,
  ]);

  const reassignControlValuesDebounced = useDebouncedCallback((controlsListPath: (string | number)[]) => {
    reassignControlValues({
      getValue: getComponents,
      patchValue: patchComponents,
      parentPath: controlsListPath,
    });
  }, 10);


  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <PrimaryToolbar role={role} settings={settings} patchSettings={patchSettings} isLoading={isLoading}>
          {role === 'teacher' ? (
            <>
              <Divider orientation="vertical" variant="middle" flexItem />

              <Typography fontSize="14px" fontWeight={500} color="rgba(0,0,0,0.7)">
                <span>Total points:</span>{' '}
                <Typography
                  sx={{
                    display: 'inline-block',
                    backgroundColor: totalScore ? '#28a745' : '#ffc107',
                    color: totalScore ? 'white' : 'black',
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
              <ActionButton onClick={openResultsDialog}>Review results</ActionButton>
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
                {totalScore > 0
                  ? `Score: ${currentScore} / ${totalScore} (${(
                      Math.round((currentScore / totalScore) * 10000) / 100
                    ).toFixed(2)} %)`
                  : 'Ungraded activity'}
              </Typography>
            </>
          ) : (
            <ActionButton
                 onClick={async () => {
                setShowStudentsScore(true);
                   setResultEmailMessage(null);
                 if (!isStudentPreview) {
                    try {
                      const response = await saveStudentResult.call({ data: { components } });
                      setResultEmailMessage(
                        response?.emailDelivery?.sent
                          ? {
                              severity: 'success',
                              text: 'Your completed activity was emailed to you and your teacher.',
                            }
                          : {
                              severity: 'warning',
                              text:
                                response?.emailDelivery?.error ||
                                'Your score was saved, but the result email could not be sent.',
                            }
                      );
                    } catch {
                      setResultEmailMessage({
                        severity: 'warning',
                        text: 'Your score could not be saved or emailed. Please try again.',
                      });
                    }
                 }
              }}
            >
              Get my score
            </ActionButton>
          )}
        </PrimaryToolbar>
        {role === 'student' && resultEmailMessage ? (
          <Alert severity={resultEmailMessage.severity} sx={{ mx: 1, mt: 1 }}>
            {resultEmailMessage.text}
          </Alert>
        ) : null}
        <SecondaryToolbar role={role} settings={settings} patchSettings={patchSettings} isLoading={isLoading} >
          <Box display="flex" alignItems="center">
            <Typography variant="body1">
	    { `Alt + X Next Page ; Alt Z Prev Page`  }
	    </Typography>
	  
	    <IconButton onClick={handlePreviousPage} disabled={currentPage === 0}>
              <ChevronLeftIcon />
            </IconButton>

            <Typography variant="body2">
              {`${currentPage + 1} of ${totalPages}`}
            </Typography>

            <IconButton onClick={handleNextPage} disabled={currentPage === totalPages - 1}>
              <ChevronRightIcon />
            </IconButton>


          </Box>



          </SecondaryToolbar>
      
      
      </Grid>

      <Grid xs={12}>
        <ErrorOrLoading
          error={
            error ||
            fetchComponents.error ||
            saveComponents.error ||
            saveStudentResult.error ||
            activityResults.error
          }
          isLoading={isLoading || fetchComponents.isLoading}
          sx={{ pb: 1 }}
        />

        <Stack spacing={1} direction="row" sx={{ maxWidth: 'calc(100vw - 16px)', minHeight: '100vh' }}>
          {isLeftPaneVisible && (          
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
          )}
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <IconButton onClick={() => setIsLeftPaneVisible(!isLeftPaneVisible)}>
              {isLeftPaneVisible ? <ChevronLeftIcon /> : <ChevronRightIcon />}
            </IconButton>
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
                data-testid="activity-canvas"
                display="inline-flex"
                onKeyDownCapture={handleStudentTab}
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
                {!getComponents([selectedSlideIndex, selectedComponentIndex, 'props', 'ungraded']) ? (
                  <Grid xs={6}>
                    <AppTextField
                      label="Number of Points for Correct Answer"
                      type="number"
                      {...getToolbarElemProps([selectedSlideIndex, selectedComponentIndex, 'props', 'score'], {
                        postProcessor: parseInt,
                      })}
                    />
                  </Grid>
                ) : (
                  <Grid xs={6}>
                    <Alert severity="info">This response is ungraded and does not affect the score.</Alert>
                  </Grid>
                )}

                <Grid xs={6}>
                  <AppTextField
                    label="Tab order"
                    type="number"
                    inputProps={{ min: 1, step: 1 }}
                    value={getComponents([selectedSlideIndex, selectedComponentIndex, 'props', 'tabIndex']) || ''}
                    onChange={(event: any) => {
                      const nextTabIndex = Number.parseInt(event.target.value, 10);
                      if (Number.isInteger(nextTabIndex) && nextTabIndex > 0) {
                        setTabIndex(selectedComponentIndex, nextTabIndex);
                      }
                    }}
                  />
                </Grid>

                <Grid xs={12}>
                  <Divider />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="X (%)"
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
                    label="Y (%)"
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
                    label="Background Colour"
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
                    label="Scale (%)"
                    type="number"
                    value={zoom}
                    onChange={(event: any) => {
                      setZoom(selectedComponentIndex, Math.round(parseInt(event?.target?.value)) / 100);
                    }}
                  />
                </Grid>

                <Grid xs={12}>
                  <Divider />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Left"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pl'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Top"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pt'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>
                <Grid xs={6}>
                  <AppTextField
                    label="Offset Right"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pr'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Bottom"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pb'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                {Array.isArray(getComponents(controlsListPath)) && !isSelectElement ? (
                  <>
                    <Grid xs={6}>
                      <AppTextField
                        label="Items Gap"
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
                  </>
                ) : null}

                {/*<Grid xs={6}>*/}
                {/*  <AppTextField*/}
                {/*    label="Rows"*/}
                {/*    type="number"*/}
                {/*    {...getToolbarElemProps([...subComponentPropsPath, 'rows'], { postProcessor: parseInt })}*/}
                {/*  />*/}
                {/*</Grid>*/}

                {Array.isArray(getComponents(controlsListPath)) ? (
                  <>
                    <Grid xs={12}>
                      <Divider />
                    </Grid>

                    <Grid xs={12}>
                      <Typography>{isSelectElement ? 'Options' : 'Labels'}</Typography>
                    </Grid>
                    <Grid xs={12} display="flex" flexDirection="column" gap={1}>
                      {getComponents(controlsListPath)?.map((elem: Record<string, any>, i: number, elements: any[]) => (
                        <Box display="flex" flexDirection="row" gap={1} alignItems="center" key={i}>
                          <AppTextField
                            inputProps={{ 'aria-label': `${isSelectElement ? 'Option' : 'Label'} ${i + 1}` }}
                            {...getToolbarElemProps([
                              ...controlsListPath,
                              i,
                              'props',
                              isSelectElement ? 'children' : 'label',
                            ])}
                          />

                          {elements.length > 1 ? (
                            <IconButton
                              size="small"
                              color="error"
                              aria-label={`Delete ${isSelectElement ? 'option' : 'label'} ${i + 1}`}
                              onClick={() => {
                                const removedValue = getComponents([...controlsListPath, i, 'props', 'value']);
                                removeFromArray(controlsListPath, i);
                                if (isSelectElement) {
                                  const selectValuePath = [...editableComponentPropsPath, 'value'];
                                  if (getComponents(selectValuePath) === removedValue) {
                                    patchComponents(selectValuePath, '');
                                    patchComponents(
                                      [selectedSlideIndex, selectedComponentIndex, 'props', 'correctAnswers'],
                                      []
                                    );
                                  }
                                } else {
                                  reassignControlValuesDebounced(controlsListPath);
                                }
                              }}
                            >
                              <RemoveIcon fontSize="small" />
                            </IconButton>
                          ) : null}

                          <IconButton
                            size="small"
                            color="success"
                            aria-label={`Add ${isSelectElement ? 'option' : 'label'} after ${i + 1}`}
                            onClick={() => {
                              if (isSelectElement) {
                                addToArray(controlsListPath, i + 1, {
                                  type: 'MenuItem',
                                  props: {
                                    value: `option-${Date.now()}-${elements.length + 1}`,
                                    children: `Option ${elements.length + 1}`,
                                  },
                                });
                              } else {
                                addToArray(controlsListPath, i);
                                reassignControlValuesDebounced(controlsListPath);
                              }
                            }}
                          >
                            <AddIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      ))}
                    </Grid>
                  </>
                ) : null}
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

      {role === 'teacher' ? (
        <Dialog
          open={isResultsDialogOpen}
          onClose={() => setIsResultsDialogOpen(false)}
          fullWidth
          maxWidth="md"
        >
          <DialogTitle>Student results</DialogTitle>
          <DialogContent dividers>
            {activityResults.isLoading ? (
              <Typography>Loading results…</Typography>
            ) : activityResults.data?.data?.length ? (
              <Stack spacing={1}>
                {activityResults.data.data.map((result) => (
                  <Accordion key={result.user_id}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                      <Box
                        display="flex"
                        justifyContent="space-between"
                        alignItems="center"
                        gap={2}
                        width="100%"
                        pr={1}
                      >
                        <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                          {result.student_name}
                        </Typography>
                        <Box textAlign="right" flexShrink={0}>
                          <Typography fontWeight={700}>
                            {result.score} / {result.total_score}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(result.completed_at).toLocaleString()}
                          </Typography>
                        </Box>
                      </Box>
                    </AccordionSummary>
                    <AccordionDetails>
                      <Stack spacing={1}>
                        {result.answers.length ? (
                          result.answers.map((answer) => (
                            <Box
                              key={`${answer.pageIndex}-${answer.componentIndex}`}
                              sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 1 }}
                            >
                              <Typography variant="caption" color="text.secondary">
                                Page {answer.pageIndex + 1},{' '}
                                {answer.ungraded ? 'ungraded response' : `question ${answer.componentIndex + 1}`}
                              </Typography>
                              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                                {answer.ungraded ? formatRichTextAnswer(answer.answer) : formatAnswer(answer.answer)}
                              </Typography>
                            </Box>
                          ))
                        ) : (
                          <Typography color="text.secondary">No submitted answers.</Typography>
                        )}
                      </Stack>
                    </AccordionDetails>
                  </Accordion>
                ))}
              </Stack>
            ) : (
              <Typography color="text.secondary">No students have completed this activity yet.</Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setIsResultsDialogOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </Grid>
  );
}
/*
import AddIcon from '@mui/icons-material/Add';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import RemoveIcon from '@mui/icons-material/Remove';
import { Box, DialogActions, DialogContent, Divider, MenuItem, Stack, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Grid from '@mui/material/Unstable_Grid2';
import { useWindowSize } from '@uidotdev/usehooks';
import { MuiColorInput } from 'mui-color-input';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';
import { useDebouncedCallback } from 'use-debounce';

import useEndpoint from '../../hooks/useEndpoint';
import useObjectState from '../../hooks/useObjectState';
import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import { ResponseData, Settings, UploadsResponseData } from '../../types';
import { getComponentMapping, reassignControlValues } from '../../utils/reactFromJSON.utils';
import ActionButton from '../atoms/ActionButton';
import AppTextField from '../atoms/AppTextField';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import DraggableDialog from '../molecules/DraggableDialog';
import PrimaryToolbar from '../organisms/PrimaryToolbar';
import SecondaryToolbar from '../organisms/SecondaryToolbar';

const defaultSettings = {
  zoom: 1,
  defaultScore: 1,
};

const DEFAULT_MINI_PREVIEW_RATIO = 0.22913;
const OFFSET_TOP = 114;
const PAGE_WIDTH = 800;
const PAGE_HEIGHT = PAGE_WIDTH * 1.4141;

function getSlides(id: string, data: UploadsResponseData | null): string[] {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

export default function TemplatePage() {
  const { id = '' } = useParams();
  const { role } = useRole();
  //const { setPageName, setPagePrefix, pagePrefix, pageName, setIsPageNameEditable } = usePageName();
  const { setPageName, setPagePrefix, pagePrefix, pageName,setIsPageNameEditable } = usePageName();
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
  const [isLeftPaneVisible, setIsLeftPaneVisible] = useState(true);

  const {
    value: components,
    setValue: setComponents,
    getValue: getComponents,
    getValueAsync,
    patchValue: patchComponents,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
    getPercentToolbarElemProps,
    uncheckAll,
    selectedSlideIndex,
    setSelectedSlideIndex,
    selectedComponentIndex,
    setSelectedComponentIndex,
    resizedComponentIndex,
    setResizedComponentIndex,
    totalScore,
    currentScore,
  } = useToolbarElemProps();

  const [currentPage, setCurrentPage] = useState(0);
  const totalPages = slides.length; // Assuming `slides` is an array of your pages

  // Refs to store the components
  //const focusableElementsRefs = useRef<HTMLDivElement[][]>([]);
  const focusableElementsRefs = useRef<HTMLElement[][]>([]);

  const handlePreviousPage = useCallback(() => {
    console.log('PrevPageCaleld'); 
    setCurrentPage((prev) => Math.max(prev - 1, 0));
    setSelectedSlideIndex((prev) => Math.max(prev - 1, 0));
  }, [currentPage]);

  const handleNextPage = useCallback(() => {
    console.log('NextPageCaleld'); 
    setCurrentPage((prev) => Math.min(prev + 1, totalPages - 1));
    setSelectedSlideIndex((prev) => Math.min(prev + 1, totalPages - 1));
  }, [totalPages,currentPage]);

  //useEffect(() => {
    //const handleKeyDown = (event: KeyboardEvent) => {
    //  if (event.key === 'ArrowLeft') {
    //    handlePreviousPage();
    //  } else if (event.key === 'ArrowRight') {
    //    handleNextPage();
    //  }
    //};

    //window.addEventListener('keydown', handleKeyDown);

    //return () => {
      //window.removeEventListener('keydown', handleKeyDown);
    //};
  //}, [handlePreviousPage, handleNextPage]);
  
  useEffect(() => {
    console.log('Current page changed:', currentPage); // Log when the page changes
  }, [currentPage]);

  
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

    setIsWideScreen(canvasParentRef.current.offsetWidth > canvasRef.current.offsetWidth * (settings.zoom || 1));
  }, [windowSize, settings]);

  useEffect(() => {


    //setPagePrefix(role === 'teacher' ? 'Edit Activity: ' : 'Assignment: ');
    //setPageName(id);
    if ( role === 'teacher') {
      setPagePrefix('Edit Activity');
      setPageName(id);
      setIsPageNameEditable(true);
    } else {
      setPagePrefix('Assignment');
      setPageName(id);
      setIsPageNameEditable(false);      
    }

    if (role === 'teacher') {
      fetchComponents.call();
    } else {
      uncheckAll();
    }
  }, [role, id, setPageName, setPagePrefix]);

  useEffect(() => {
    if (role === 'teacher' && components && fetchComponents.loadedAt && Date.now() - fetchComponents.loadedAt > 1000) {
      const timeoutId = window.setTimeout(() => {
        saveComponents.call({ data: components }).catch(() => undefined);
      }, 400);

      return () => window.clearTimeout(timeoutId);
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

  



  const subComponentPropsPath = useMemo(() => {
    return [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props'];
  }, [selectedComponentIndex, selectedSlideIndex]);

  const controlsListPath = useMemo(() => {
    return [...subComponentPropsPath, 'children'];
  }, [subComponentPropsPath]);

  const setDims = useCallback(
    (index: number, { width, height }: { width: number | 'auto'; height: number | 'auto' }) => {
      if (getComponents(subComponentPropsPath)) {
        patchComponents([...subComponentPropsPath, 'sx', 'width'], width);
        patchComponents([...subComponentPropsPath, 'sx', 'height'], height);
        return;
      }
    },
    [getComponents, patchComponents, subComponentPropsPath]
  );

  const zoom = useMemo(() => {
    if (getComponents(controlsListPath)) {
      return Math.round((getComponents([...controlsListPath, 0, 'props', 'sx', 'zoom']) || 1) * 100);
    }

    return Math.round((getComponents([...subComponentPropsPath, 'sx', 'zoom']) || 1) * 100);
  }, [controlsListPath, getComponents, subComponentPropsPath]);

  const setZoom = useCallback(
    (index: number, zoom: number) => {
      const elemCount = getComponents(controlsListPath)?.length;

      if (elemCount === undefined) {
        patchComponents([...subComponentPropsPath, 'sx', 'zoom'], zoom);
        return;
      }

      for (let i = 0; i < elemCount; i++) {
        patchComponents([...controlsListPath, i, 'props', 'sx', 'zoom'], zoom);
      }
    },
    [controlsListPath, getComponents, patchComponents, subComponentPropsPath]
  );

  const componentMappingMini = useMemo(() => {
    return getComponentMapping({
      renderType: 'mini',
      settings,
      showStudentsScore: false,
      selectedComponentIndex: -1,
      resizedComponentIndex: -1,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setDims,
      setZoom,
    });
  }, [settings, patchComponents, selectedSlideIndex]);

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      renderType: 'full',
      settings,
      showStudentsScore,
      selectedComponentIndex,
      setSelectedComponentIndex,
      resizedComponentIndex,
      setResizedComponentIndex,
      setCoords: (index, { x, y }) => {
        patchComponents([selectedSlideIndex, index, 'props', 'position'], { x, y });
      },
      setTextValue: (index, value) => {
        if (index === -1) {
          return;
        }

        const draggableElementProps = [selectedSlideIndex, index, 'props'];

        patchComponents([...draggableElementProps, 'children', 'props', 'value'], value);

        if (role === 'teacher') {
          patchComponents([...draggableElementProps, 'correctAnswers'], Array.isArray(value) ? value : [value]);
        }
      },
      setDims,
      setZoom,
      markChecked: async (control, controlIndex, checked) => {
        if (selectedComponentIndex === -1) {
          return;
        }

        const correctAnswersObj: { [key: string]: boolean } = {};

        const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
        const groupElementProps = [...draggableElementProps, 'children', 'props'];
        const siblingsPath = [...groupElementProps, 'children'];

        await Promise.all(
          (
            await getValueAsync(siblingsPath)
          )?.map(async (elem: any, i: number) => {
            const formControlLabelProps = await getValueAsync([...siblingsPath, i, 'props']);

            correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;

            if (control.type === 'Radio' && i !== controlIndex && checked) {
              patchComponents([...siblingsPath, i, 'props', 'checked'], false);
              correctAnswersObj[formControlLabelProps.value] = false;
            }

            if (i === controlIndex) {
              patchComponents([...siblingsPath, i, 'props', 'checked'], checked);
              correctAnswersObj[formControlLabelProps.value] = checked;
            }
          })
        );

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

  const reassignControlValuesDebounced = useDebouncedCallback((controlsListPath: (string | number)[]) => {
    reassignControlValues({
      getValue: getComponents,
      patchValue: patchComponents,
      parentPath: controlsListPath,
    });
  }, 10);


  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <PrimaryToolbar role={role} settings={settings} patchSettings={patchSettings} isLoading={isLoading}>
          {role === 'teacher' ? (
            <>
              <Divider orientation="vertical" variant="middle" flexItem />

              <Typography fontSize="14px" fontWeight={500} color="rgba(0,0,0,0.7)">
                <span>Total points:</span>{' '}
                <Typography
                  sx={{
                    display: 'inline-block',
                    backgroundColor: totalScore ? '#28a745' : '#ffc107',
                    color: totalScore ? 'white' : 'black',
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
        </PrimaryToolbar>
        <SecondaryToolbar role={role} settings={settings} patchSettings={patchSettings} isLoading={isLoading} >
          <Box display="flex" alignItems="center">
            <Typography variant="body1">
	    { `Alt + X Next Page ; Alt Z Prev Page`  }
	    </Typography>
	  
	    <IconButton onClick={handlePreviousPage} disabled={currentPage === 0}>
              <ChevronLeftIcon />
            </IconButton>

            <Typography variant="body2">
              {`${currentPage + 1} of ${totalPages}`}
            </Typography>

            <IconButton onClick={handleNextPage} disabled={currentPage === totalPages - 1}>
              <ChevronRightIcon />
            </IconButton>


          </Box>



          </SecondaryToolbar>
      
      
      </Grid>

      <Grid xs={12}>
        <ErrorOrLoading
          error={error || fetchComponents.error || saveComponents.error}
          isLoading={isLoading || fetchComponents.isLoading}
          sx={{ pb: 1 }}
        />

        <Stack spacing={1} direction="row" sx={{ maxWidth: 'calc(100vw - 16px)', minHeight: '100vh' }}>
          {isLeftPaneVisible && (          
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
          )}
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <IconButton onClick={() => setIsLeftPaneVisible(!isLeftPaneVisible)}>
              {isLeftPaneVisible ? <ChevronLeftIcon /> : <ChevronRightIcon />}
            </IconButton>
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
                    label="Number of Points for Correct Answer"
                    type="number"
                    {...getToolbarElemProps([selectedSlideIndex, selectedComponentIndex, 'props', 'score'], {
                      postProcessor: parseInt,
                    })}
                  />
                </Grid>

                <Grid xs={12}>
                  <Divider />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="X (%)"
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
                    label="Y (%)"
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
                    label="Background Colour"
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
                    label="Scale (%)"
                    type="number"
                    value={zoom}
                    onChange={(event: any) => {
                      setZoom(selectedComponentIndex, Math.round(parseInt(event?.target?.value)) / 100);
                    }}
                  />
                </Grid>

                <Grid xs={12}>
                  <Divider />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Left"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pl'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Top"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pt'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>
                <Grid xs={6}>
                  <AppTextField
                    label="Offset Right"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pr'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                <Grid xs={6}>
                  <AppTextField
                    label="Offset Bottom"
                    type="number"
                    {...getToolbarElemProps(
                      [selectedSlideIndex, selectedComponentIndex, 'props', 'children', 'props', 'sx', 'pb'],
                      { postProcessor: parseInt }
                    )}
                  />
                </Grid>

                {getComponents(controlsListPath) ? (
                  <>
                    <Grid xs={6}>
                      <AppTextField
                        label="Items Gap"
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
                  </>
                ) : null}

                {getComponents(controlsListPath) ? (
                  <>
                    <Grid xs={12}>
                      <Divider />
                    </Grid>

                    <Grid xs={12}>
                      <Typography>Labels</Typography>
                    </Grid>
                    <Grid xs={12} display="flex" flexDirection="column" gap={1}>
                      {getComponents(controlsListPath)?.map((elem: Record<string, any>, i: number, elements: any[]) => (
                        <Box display="flex" flexDirection="row" gap={1} alignItems="center" key={i}>
                          <AppTextField {...getToolbarElemProps([...controlsListPath, i, 'props', 'label'])} />

                          {elements.length > 1 ? (
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => {
                                removeFromArray(controlsListPath, i);
                                reassignControlValuesDebounced(controlsListPath);
                              }}
                            >
                              <RemoveIcon fontSize="small" />
                            </IconButton>
                          ) : null}

                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => {
                              addToArray(controlsListPath, i);
                              reassignControlValuesDebounced(controlsListPath);
                            }}
                          >
                            <AddIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      ))}
                    </Grid>
                  </>
                ) : null}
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
*/
