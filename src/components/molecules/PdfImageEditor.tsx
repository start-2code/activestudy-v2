import BrushIcon from '@mui/icons-material/Brush';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import RotateLeftIcon from '@mui/icons-material/RotateLeft';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import TextFieldsIcon from '@mui/icons-material/TextFields';
import UndoIcon from '@mui/icons-material/Undo';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  Slider,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import React, { PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

export interface PdfReviewImage {
  name: string;
  url: string;
}

interface Props {
  images: PdfReviewImage[];
  pdfName: string;
  isSaving: boolean;
  onCancel: () => void;
  onSave: (images: { name: string; blob: Blob }[]) => Promise<void>;
}

interface Point {
  x: number;
  y: number;
}

interface CropArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

type Annotation =
  | { type: 'stroke'; points: Point[]; color: string; width: number }
  | {
      id: string;
      type: 'text';
      x: number;
      y: number;
      rotation: number;
      text: string;
      color: string;
      size: number;
    }
  | {
      id: string;
      type: 'image';
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      src: string;
    };

type SelectableAnnotation = Extract<Annotation, { id: string }>;

const getAnnotationSize = (annotation: SelectableAnnotation) =>
  annotation.type === 'image'
    ? { width: annotation.width, height: annotation.height }
    : {
        width: Math.max(80, annotation.text.length * annotation.size * 0.62),
        height: annotation.size * 1.25,
      };

const clampAnnotationPosition = (
  annotation: SelectableAnnotation,
  x: number,
  y: number,
  pageWidth: number,
  pageHeight: number
) => {
  const { width, height } = getAnnotationSize(annotation);
  const angle = (annotation.rotation * Math.PI) / 180;
  const rotatedHalfWidth = (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2;
  const rotatedHalfHeight = (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2;
  const centerX = Math.max(rotatedHalfWidth, Math.min(pageWidth - rotatedHalfWidth, x + width / 2));
  const centerY = Math.max(rotatedHalfHeight, Math.min(pageHeight - rotatedHalfHeight, y + height / 2));

  return { x: centerX - width / 2, y: centerY - height / 2 };
};

interface PageState {
  rotation: number;
  brightness: number;
  contrast: number;
  erasures: CropArea[];
  annotations: Annotation[];
}

type Tool = 'none' | 'erase' | 'draw' | 'text';

const initialPageState = (): PageState => ({
  rotation: 0,
  brightness: 100,
  contrast: 100,
  erasures: [],
  annotations: [],
});

const loadImage = (url: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to load this PDF page'));
    image.src = url;
  });

const renderPage = async (imageUrl: string, state: PageState) => {
  const image = await loadImage(imageUrl);
  const normalizedRotation = ((state.rotation % 360) + 360) % 360;
  const swapsDimensions = normalizedRotation === 90 || normalizedRotation === 270;
  const pageWidth = swapsDimensions ? image.naturalHeight : image.naturalWidth;
  const pageHeight = swapsDimensions ? image.naturalWidth : image.naturalHeight;
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = pageWidth;
  fullCanvas.height = pageHeight;
  const context = fullCanvas.getContext('2d');

  if (!context) {
    throw new Error('Image editing is not supported in this browser');
  }

  context.save();
  context.filter = `brightness(${state.brightness}%) contrast(${state.contrast}%)`;
  context.translate(pageWidth / 2, pageHeight / 2);
  context.rotate((normalizedRotation * Math.PI) / 180);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  context.restore();
  context.filter = 'none';

  for (const annotation of state.annotations) {
    context.save();

    if (annotation.type === 'stroke' && annotation.points.length) {
      context.fillStyle = annotation.color;
      context.strokeStyle = annotation.color;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.lineWidth = annotation.width;
      context.beginPath();
      context.moveTo(annotation.points[0].x, annotation.points[0].y);
      annotation.points.slice(1).forEach((point) => context.lineTo(point.x, point.y));
      context.stroke();
    } else if (annotation.type === 'text') {
      const { width, height } = getAnnotationSize(annotation);
      context.fillStyle = annotation.color;
      context.translate(annotation.x + width / 2, annotation.y + height / 2);
      context.rotate((annotation.rotation * Math.PI) / 180);
      context.font = `600 ${annotation.size}px sans-serif`;
      context.textBaseline = 'top';
      context.fillText(annotation.text, -width / 2, -height / 2);
    } else if (annotation.type === 'image') {
      const pastedImage = await loadImage(annotation.src);
      context.translate(annotation.x + annotation.width / 2, annotation.y + annotation.height / 2);
      context.rotate((annotation.rotation * Math.PI) / 180);
      context.drawImage(
        pastedImage,
        -annotation.width / 2,
        -annotation.height / 2,
        annotation.width,
        annotation.height
      );
    }

    context.restore();
  }

  state.erasures.forEach((area) => {
    context.fillStyle = '#fff';
    context.fillRect(area.x, area.y, area.width, area.height);
  });

  return fullCanvas;
};

const canvasToBlob = (canvas: HTMLCanvasElement) =>
  new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Unable to export edited image'))), 'image/png');
  });

export default function PdfImageEditor({ images, pdfName, isSaving, onCancel, onSave }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const isSelectingRef = useRef(false);
  const objectDragRef = useRef<{
    id: string;
    pointerX: number;
    pointerY: number;
    objectX: number;
    objectY: number;
  } | null>(null);
  const imageResizeRef = useRef<{
    id: string;
    pointerX: number;
    startWidth: number;
    aspectRatio: number;
    x: number;
    y: number;
  } | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pageStates, setPageStates] = useState<PageState[]>(() => images.map(initialPageState));
  const [tool, setTool] = useState<Tool>('none');
  const [selectionStart, setSelectionStart] = useState<Point | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<Point | null>(null);
  const [inkColor, setInkColor] = useState('#d32f2f');
  const [exportError, setExportError] = useState<string | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [pendingTextPoint, setPendingTextPoint] = useState<Point | null>(null);
  const [annotationText, setAnnotationText] = useState('');
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 1, height: 1 });
  const [renderedPageKey, setRenderedPageKey] = useState<string | null>(null);
  const [pasteMessage, setPasteMessage] = useState<string | null>(null);
  const currentState = pageStates[currentIndex];
  const currentImage = images[currentIndex];
  const currentPageKey = `${currentIndex}:${currentState.rotation}`;
  const isGeometryReady = renderedPageKey === currentPageKey;

  const updateCurrentState = useCallback((update: (state: PageState) => PageState) => {
    setPageStates((states) => states.map((state, index) => (index === currentIndex ? update(state) : state)));
  }, [currentIndex]);

  const selectableAnnotations = useMemo(
    () => currentState.annotations.filter((annotation): annotation is SelectableAnnotation => 'id' in annotation),
    [currentState.annotations]
  );
  const selectedObject = useMemo(
    () => selectableAnnotations.find((annotation) => annotation.id === selectedObjectId) || null,
    [selectableAnnotations, selectedObjectId]
  );

  useEffect(() => {
    let cancelled = false;
    const previewState = showOriginal
      ? initialPageState()
      : {
          ...currentState,
          annotations: currentState.annotations.filter((annotation) => annotation.type === 'stroke'),
        };

    renderPage(currentImage.url, previewState)
      .then((renderedCanvas) => {
        if (cancelled || !canvasRef.current) {
          return;
        }

        canvasRef.current.width = renderedCanvas.width;
        canvasRef.current.height = renderedCanvas.height;
        canvasRef.current.getContext('2d')?.drawImage(renderedCanvas, 0, 0);
        setCanvasSize({ width: renderedCanvas.width, height: renderedCanvas.height });
        setRenderedPageKey(`${currentIndex}:${currentState.rotation}`);
      })
      .catch((error) => {
        if (!cancelled) {
          setExportError(error.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentImage.url, currentIndex, currentState, showOriginal]);

  useEffect(() => {
    setTool('none');
    setSelectionStart(null);
    setSelectionEnd(null);
    setShowOriginal(false);
    setSelectedObjectId(null);
    setPasteMessage(null);
  }, [currentIndex]);

  const getCanvasPoint = (event: PointerEvent<HTMLDivElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }

    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) / bounds.width) * canvas.width,
      y: ((event.clientY - bounds.top) / bounds.height) * canvas.height,
    };
  };

  const getDisplayPoint = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = canvasRef.current?.getBoundingClientRect();
    return bounds
      ? {
          x: Math.max(0, Math.min(bounds.width, event.clientX - bounds.left)),
          y: Math.max(0, Math.min(bounds.height, event.clientY - bounds.top)),
        }
      : null;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (showOriginal || tool === 'none') {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    if (tool === 'erase') {
      const point = getDisplayPoint(event);
      isSelectingRef.current = true;
      setSelectionStart(point);
      setSelectionEnd(point);
      return;
    }

    const point = getCanvasPoint(event);
    if (!point) {
      return;
    }

    if (tool === 'draw') {
      isDrawingRef.current = true;
      updateCurrentState((state) => ({
        ...state,
        annotations: [...state.annotations, { type: 'stroke', points: [point], color: inkColor, width: 8 }],
      }));
      return;
    }

    setPendingTextPoint(point);
    setAnnotationText('');
  };

  const addTextAnnotation = () => {
    const text = annotationText.trim();
    if (!pendingTextPoint || !text) {
      return;
    }
    const id = uuidv4();
    updateCurrentState((state) => ({
      ...state,
      annotations: [
        ...state.annotations,
        {
          id,
          type: 'text',
          x: pendingTextPoint.x,
          y: pendingTextPoint.y,
          rotation: 0,
          text,
          color: inkColor,
          size: 36,
        },
      ],
    }));
    setSelectedObjectId(id);
    setPendingTextPoint(null);
    setAnnotationText('');
    setTool('none');
  };

  const addPastedImage = useCallback(
    (file: File) => {
      if (!isGeometryReady) {
        setPasteMessage('Please wait for the current page to finish rendering, then paste again.');
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => setPasteMessage('Unable to read the pasted image.');
      reader.onload = async () => {
        if (typeof reader.result !== 'string') {
          setPasteMessage('Unable to read the pasted image.');
          return;
        }

        try {
          const image = await loadImage(reader.result);
          const pageWidth = canvasRef.current?.width || canvasSize.width;
          const pageHeight = canvasRef.current?.height || canvasSize.height;
          const scale = Math.min(1, (pageWidth * 0.45) / image.naturalWidth, (pageHeight * 0.45) / image.naturalHeight);
          const width = Math.max(40, image.naturalWidth * scale);
          const height = Math.max(40, image.naturalHeight * scale);
          const id = uuidv4();

          updateCurrentState((state) => ({
            ...state,
            annotations: [
              ...state.annotations,
              {
                id,
                type: 'image',
                x: (pageWidth - width) / 2,
                y: (pageHeight - height) / 2,
                width,
                height,
                rotation: 0,
                src: reader.result as string,
              },
            ],
          }));
          setSelectedObjectId(id);
          setTool('none');
          setPasteMessage('Image pasted. Drag it to reposition or use the corner handle to resize.');
        } catch {
          setPasteMessage('Unable to load the pasted image.');
        }
      };
      reader.readAsDataURL(file);
    },
    [canvasSize.height, canvasSize.width, isGeometryReady, updateCurrentState]
  );

  useEffect(() => {
    const handlePaste = (rawEvent: Event) => {
      const event = rawEvent as ClipboardEvent;
      const target = event.target;
      if (
        (target instanceof HTMLElement && target.closest('input, textarea, [contenteditable="true"]')) ||
        showOriginal
      ) {
        return;
      }

      const imageItem = Array.from(event.clipboardData?.items || []).find((item) => item.type.startsWith('image/'));
      const imageFile = imageItem?.getAsFile();
      if (!imageFile) {
        return;
      }

      event.preventDefault();
      addPastedImage(imageFile);
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [addPastedImage, showOriginal]);

  const handleObjectPointerDown = (event: PointerEvent<HTMLDivElement>, annotation: SelectableAnnotation) => {
    if (showOriginal || tool !== 'none' || !isGeometryReady) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setSelectedObjectId(annotation.id);
    objectDragRef.current = {
      id: annotation.id,
      pointerX: event.clientX,
      pointerY: event.clientY,
      objectX: annotation.x,
      objectY: annotation.y,
    };
  };

  const handleImageResizePointerDown = (
    event: PointerEvent<HTMLSpanElement>,
    annotation: Extract<Annotation, { type: 'image' }>
  ) => {
    if (showOriginal || tool !== 'none' || !isGeometryReady) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    setSelectedObjectId(annotation.id);
    objectDragRef.current = null;
    imageResizeRef.current = {
      id: annotation.id,
      pointerX: event.clientX,
      startWidth: annotation.width,
      aspectRatio: annotation.width / annotation.height,
      x: annotation.x,
      y: annotation.y,
    };
  };

  useEffect(() => {
    const handlePointerMove = (rawEvent: Event) => {
      const event = rawEvent as MouseEvent;
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }

      const bounds = canvas.getBoundingClientRect();
      const resize = imageResizeRef.current;
      if (resize) {
        const widthDelta = ((event.clientX - resize.pointerX) / bounds.width) * canvas.width;
        const maxWidth = Math.min(canvas.width - resize.x, (canvas.height - resize.y) * resize.aspectRatio);
        const width = Math.max(40, Math.min(maxWidth, resize.startWidth + widthDelta));

        updateCurrentState((state) => ({
          ...state,
          annotations: state.annotations.map((annotation) =>
            annotation.type === 'image' && annotation.id === resize.id
              ? { ...annotation, width, height: width / resize.aspectRatio }
              : annotation
          ),
        }));
        return;
      }

      const drag = objectDragRef.current;
      if (!drag) {
        return;
      }

      const x = drag.objectX + ((event.clientX - drag.pointerX) / bounds.width) * canvas.width;
      const y = drag.objectY + ((event.clientY - drag.pointerY) / bounds.height) * canvas.height;

      updateCurrentState((state) => ({
        ...state,
        annotations: state.annotations.map((annotation) => {
          if (!('id' in annotation) || annotation.id !== drag.id) {
            return annotation;
          }
          return { ...annotation, ...clampAnnotationPosition(annotation, x, y, canvas.width, canvas.height) };
        }),
      }));
    };
    const handlePointerUp = () => {
      objectDragRef.current = null;
      imageResizeRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [updateCurrentState]);

  const rotateSelectedObject = (degrees: number) => {
    if (!selectedObjectId || !isGeometryReady) {
      return;
    }

    updateCurrentState((state) => ({
      ...state,
      annotations: state.annotations.map((annotation) =>
        'id' in annotation && annotation.id === selectedObjectId
          ? { ...annotation, rotation: annotation.rotation + degrees }
          : annotation
      ),
    }));
  };

  const moveObject = (id: string, deltaX: number, deltaY: number) => {
    if (!isGeometryReady) {
      return;
    }

    updateCurrentState((state) => ({
      ...state,
      annotations: state.annotations.map((annotation) => {
        if (!('id' in annotation) || annotation.id !== id) {
          return annotation;
        }
        return {
          ...annotation,
          ...clampAnnotationPosition(
            annotation,
            annotation.x + deltaX,
            annotation.y + deltaY,
            canvasSize.width,
            canvasSize.height
          ),
        };
      }),
    }));
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (tool === 'erase' && isSelectingRef.current && selectionStart) {
      setSelectionEnd(getDisplayPoint(event));
      return;
    }

    if (tool !== 'draw' || !isDrawingRef.current) {
      return;
    }

    const point = getCanvasPoint(event);
    if (!point) {
      return;
    }

    updateCurrentState((state) => {
      const annotations = [...state.annotations];
      const lastAnnotation = annotations[annotations.length - 1];
      if (lastAnnotation?.type === 'stroke') {
        annotations[annotations.length - 1] = {
          ...lastAnnotation,
          points: [...lastAnnotation.points, point],
        };
      }
      return { ...state, annotations };
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (tool === 'erase' && isSelectingRef.current) {
      setSelectionEnd(getDisplayPoint(event));
      isSelectingRef.current = false;
    }

    isDrawingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const cropSelection = useMemo(() => {
    if (!selectionStart || !selectionEnd) {
      return null;
    }

    return {
      left: Math.min(selectionStart.x, selectionEnd.x),
      top: Math.min(selectionStart.y, selectionEnd.y),
      width: Math.abs(selectionEnd.x - selectionStart.x),
      height: Math.abs(selectionEnd.y - selectionStart.y),
    };
  }, [selectionEnd, selectionStart]);

  const applyErase = () => {
    const canvas = canvasRef.current;
    if (!canvas || !cropSelection || cropSelection.width < 10 || cropSelection.height < 10) {
      return;
    }

    const bounds = canvas.getBoundingClientRect();
    updateCurrentState((state) => ({
      ...state,
      erasures: [
        ...state.erasures,
        {
          x: (cropSelection.left / bounds.width) * canvas.width,
          y: (cropSelection.top / bounds.height) * canvas.height,
          width: (cropSelection.width / bounds.width) * canvas.width,
          height: (cropSelection.height / bounds.height) * canvas.height,
        },
      ],
    }));
    setSelectionStart(null);
    setSelectionEnd(null);
    isSelectingRef.current = false;
    setTool('none');
  };

  const chooseEraseTool = () => {
    setSelectionStart(null);
    setSelectionEnd(null);
    isSelectingRef.current = false;
    setTool('erase');
  };

  const saveImages = async () => {
    setExportError(null);
    try {
      const editedImages = await Promise.all(
        images.map(async (image, index) => ({
          name: image.name,
          blob: await canvasToBlob(await renderPage(image.url, pageStates[index])),
        }))
      );
      await onSave(editedImages);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Unable to save the edited pages');
    }
  };

  return (
    <Dialog open fullScreen aria-labelledby="pdf-image-editor-title">
      <DialogTitle id="pdf-image-editor-title">
        Review and edit PDF pages
        <Typography variant="body2" color="text.secondary">
          {pdfName} · Page {currentIndex + 1} of {images.length}
        </Typography>
      </DialogTitle>

      <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Stack direction="row" gap={0.5} flexWrap="wrap" alignItems="center">
          <Tooltip title="Rotate selected text left">
            <span>
              <IconButton
                aria-label="Rotate selected text left"
                onClick={() => rotateSelectedObject(-15)}
                disabled={showOriginal || selectedObject?.type !== 'text' || !isGeometryReady}
              >
                <RotateLeftIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Rotate selected text right">
            <span>
              <IconButton
                aria-label="Rotate selected text right"
                onClick={() => rotateSelectedObject(15)}
                disabled={showOriginal || selectedObject?.type !== 'text' || !isGeometryReady}
              >
                <RotateRightIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Delete selected area">
            <IconButton
              aria-label="Delete selected area"
              color={tool === 'erase' ? 'primary' : 'default'}
              onClick={chooseEraseTool}
              disabled={showOriginal || !isGeometryReady}
            >
              <DeleteSweepIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Draw">
            <IconButton
              color={tool === 'draw' ? 'primary' : 'default'}
              onClick={() => setTool(tool === 'draw' ? 'none' : 'draw')}
              disabled={showOriginal || !isGeometryReady}
            >
              <BrushIcon />
            </IconButton>
          </Tooltip>
          <Tooltip title="Add text">
            <IconButton
               aria-label="Add text"
              color={tool === 'text' ? 'primary' : 'default'}
              onClick={() => setTool(tool === 'text' ? 'none' : 'text')}
              disabled={showOriginal || !isGeometryReady}
            >
              <TextFieldsIcon />
            </IconButton>
          </Tooltip>
          <input
            type="color"
            aria-label="Annotation color"
            value={inkColor}
            onChange={(event) => setInkColor(event.target.value)}
            disabled={showOriginal}
            style={{ width: 34, height: 34, padding: 2 }}
          />
          <Tooltip title="Undo last annotation">
            <span>
              <IconButton
                onClick={() =>
                  updateCurrentState((state) => ({ ...state, annotations: state.annotations.slice(0, -1) }))
                }
                disabled={showOriginal || !currentState.annotations.length}
              >
                <UndoIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Reset this page">
            <IconButton onClick={() => updateCurrentState(() => initialPageState())} disabled={showOriginal}>
              <RestartAltIcon />
            </IconButton>
          </Tooltip>
          <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
          <Tooltip title="Zoom out">
            <span>
              <IconButton
                aria-label="Zoom out"
                onClick={() => setZoom((value) => Math.max(50, value - 25))}
                disabled={zoom <= 50}
              >
                <ZoomOutIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Slider
            aria-label="Page zoom"
            min={50}
            max={200}
            step={10}
            value={zoom}
            onChange={(_, value) => setZoom(value as number)}
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => `${value}%`}
            sx={{ width: 130 }}
          />
          <Tooltip title="Zoom in">
            <span>
              <IconButton
                aria-label="Zoom in"
                onClick={() => setZoom((value) => Math.min(200, value + 25))}
                disabled={zoom >= 200}
              >
                <ZoomInIcon />
              </IconButton>
            </span>
          </Tooltip>
          <Typography variant="body2" sx={{ minWidth: 42 }}>
            {zoom}%
          </Typography>
          <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
          <FormControlLabel
            control={<Switch checked={showOriginal} onChange={(event) => setShowOriginal(event.target.checked)} />}
            label="Compare original"
          />
        </Stack>

        {tool === 'erase' ? (
          <Stack direction="row" gap={1} alignItems="center">
            <Typography variant="body2">Drag over the page to select the area to delete.</Typography>
            <Button
              variant="contained"
              size="small"
              disabled={!cropSelection || cropSelection.width < 10 || cropSelection.height < 10}
              onClick={applyErase}
            >
              Delete selected area
            </Button>
            <Button size="small" onClick={() => setTool('none')}>
              Cancel
            </Button>
          </Stack>
        ) : currentState.erasures.length ? (
          <Typography variant="body2" color="success.main" role="status">
            {currentState.erasures.length === 1
              ? 'Selected area deleted.'
              : `${currentState.erasures.length} areas deleted.`}
          </Typography>
        ) : null}

        {pasteMessage ? (
          <Typography variant="body2" color={pasteMessage.startsWith('Unable') ? 'error' : 'success.main'} role="status">
            {pasteMessage}
          </Typography>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Paste an image from your clipboard, then drag the selected image or text to reposition it.
          </Typography>
        )}

        <Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems="center">
          <Box sx={{ minWidth: 180, width: { xs: '100%', md: 220 } }}>
            <Typography gutterBottom>Brightness</Typography>
            <Slider
              min={50}
              max={150}
              value={currentState.brightness}
              valueLabelDisplay="auto"
              disabled={showOriginal}
              onChange={(_, value) =>
                updateCurrentState((state) => ({ ...state, brightness: value as number }))
              }
            />
          </Box>
          <Box sx={{ minWidth: 180, width: { xs: '100%', md: 220 } }}>
            <Typography gutterBottom>Contrast</Typography>
            <Slider
              min={50}
              max={150}
              value={currentState.contrast}
              valueLabelDisplay="auto"
              disabled={showOriginal}
              onChange={(_, value) =>
                updateCurrentState((state) => ({ ...state, contrast: value as number }))
              }
            />
          </Box>
        </Stack>

        <Box sx={{ flex: 1, minHeight: 240, maxHeight: '58vh', overflow: 'auto', bgcolor: 'grey.100', p: 2 }}>
          <Box
            onPointerDown={() => tool === 'none' && setSelectedObjectId(null)}
            sx={{
              width: `${zoom}%`,
              minWidth: `${zoom}%`,
              position: 'relative',
              containerType: 'inline-size',
              lineHeight: 0,
              mx: zoom <= 100 ? 'auto' : 0,
            }}
          >
            <canvas
              ref={canvasRef}
              aria-label={`Editable PDF page ${currentIndex + 1}`}
              style={{ display: 'block', width: '100%', height: 'auto' }}
            />
            <Box
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              sx={{
                position: 'absolute',
                inset: 0,
                cursor: tool === 'none' || showOriginal ? 'default' : 'crosshair',
                touchAction: 'none',
                pointerEvents: tool === 'none' || showOriginal || !isGeometryReady ? 'none' : 'auto',
              }}
            >
              {cropSelection ? (
                <Box
                  data-testid="erase-selection"
                  sx={{
                    position: 'absolute',
                    border: '2px dashed white',
                    outline: '1px solid black',
                    bgcolor: 'rgba(25, 118, 210, 0.12)',
                    ...cropSelection,
                  }}
                />
              ) : null}
            </Box>
            {!showOriginal && selectableAnnotations.map((annotation) => {
              const { width, height } = getAnnotationSize(annotation);
              const isSelected = annotation.id === selectedObjectId;

              return (
                <Box
                  key={annotation.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`${annotation.type === 'image' ? 'Pasted image' : `Text: ${annotation.text}`}${
                    isSelected ? ', selected' : ''
                  }`}
                  onFocus={() => setSelectedObjectId(annotation.id)}
                  onKeyDown={(event) => {
                    const movement = event.shiftKey ? 20 : 5;
                    const offsets: Record<string, Point> = {
                      ArrowLeft: { x: -movement, y: 0 },
                      ArrowRight: { x: movement, y: 0 },
                      ArrowUp: { x: 0, y: -movement },
                      ArrowDown: { x: 0, y: movement },
                    };
                    const offset = offsets[event.key];

                    if (offset) {
                      event.preventDefault();
                      moveObject(annotation.id, offset.x, offset.y);
                    } else if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedObjectId(annotation.id);
                    }
                  }}
                  onPointerDown={(event) => handleObjectPointerDown(event, annotation)}
                  sx={{
                    position: 'absolute',
                    zIndex: 1,
                    left: `${(annotation.x / canvasSize.width) * 100}%`,
                    top: `${(annotation.y / canvasSize.height) * 100}%`,
                    width: `${(width / canvasSize.width) * 100}%`,
                    height: `${(height / canvasSize.height) * 100}%`,
                    border: isSelected ? '2px dashed #1976d2' : '2px solid transparent',
                    bgcolor: isSelected ? 'rgba(25, 118, 210, 0.08)' : 'transparent',
                    cursor: tool === 'none' && !showOriginal ? 'move' : 'default',
                    pointerEvents: tool === 'none' && !showOriginal && isGeometryReady ? 'auto' : 'none',
                    touchAction: 'none',
                    overflow: 'visible',
                    lineHeight: 1.25,
                  }}
                >
                  {annotation.type === 'image' ? (
                    <>
                      <Box
                        component="img"
                        src={annotation.src}
                        alt=""
                        draggable={false}
                        sx={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none' }}
                      />
                      {isSelected ? (
                        <Box
                          component="span"
                          aria-label="Resize pasted image"
                          onPointerDown={(event) => handleImageResizePointerDown(event, annotation)}
                          sx={{
                            position: 'absolute',
                            right: -8,
                            bottom: -8,
                            width: 16,
                            height: 16,
                            border: '2px solid white',
                            borderRadius: '50%',
                            bgcolor: 'primary.main',
                            boxShadow: 1,
                            cursor: 'nwse-resize',
                            pointerEvents: 'auto',
                            touchAction: 'none',
                          }}
                        />
                      ) : null}
                    </>
                  ) : (
                    <Box
                      component="span"
                      sx={{
                        display: 'block',
                        color: annotation.color,
                        fontSize: `${(annotation.size / canvasSize.width) * 100}cqw`,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        transform: `rotate(${annotation.rotation}deg)`,
                        transformOrigin: 'center',
                        pointerEvents: 'none',
                      }}
                    >
                      {annotation.text}
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>

        <Stack direction="row" justifyContent="center" alignItems="center" gap={1}>
          <Button
            startIcon={<NavigateBeforeIcon />}
            disabled={currentIndex === 0}
            onClick={() => setCurrentIndex((index) => index - 1)}
          >
            Previous
          </Button>
          <Typography>
            {currentIndex + 1} / {images.length}
          </Typography>
          <Button
            endIcon={<NavigateNextIcon />}
            disabled={currentIndex === images.length - 1}
            onClick={() => setCurrentIndex((index) => index + 1)}
          >
            Next
          </Button>
        </Stack>

        {exportError ? (
          <Typography color="error" role="alert">
            {exportError}
          </Typography>
        ) : null}
      </DialogContent>

      <DialogActions>
        <Button onClick={onCancel} disabled={isSaving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={saveImages} disabled={isSaving}>
          {isSaving ? 'Saving activity…' : 'Save activity'}
        </Button>
      </DialogActions>

      <Dialog
        open={pendingTextPoint !== null}
        onClose={() => setPendingTextPoint(null)}
        aria-labelledby="add-page-text-title"
      >
        <DialogTitle id="add-page-text-title">Add text to this page</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            label="Text"
            value={annotationText}
            onChange={(event) => setAnnotationText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && annotationText.trim()) {
                event.preventDefault();
                addTextAnnotation();
              }
            }}
            sx={{ mt: 1, minWidth: 320 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingTextPoint(null)}>Cancel</Button>
          <Button variant="contained" onClick={addTextAnnotation} disabled={!annotationText.trim()}>
            Add text
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}