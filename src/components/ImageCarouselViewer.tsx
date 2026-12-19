import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Film,
  ImagePlus,
  Maximize2,
  Minimize2,
  Trash2,
  X,
} from 'lucide-react';
import {
  GALLERY_UPDATED_EVENT,
  GalleryMediaItem,
  addGalleryFiles,
  loadAllGalleryItems,
  removeGalleryItem,
} from '../utils/imageGalleryStorage';
import { uiSoundEngine } from '../utils/uiSoundEngine';

interface ImageCarouselViewerProps {
  variant?: 'face' | 'modal';
  onOpenFullscreen?: (items: GalleryMediaItem[], index: number) => void;
}

export const ImageCarouselViewer: React.FC<ImageCarouselViewerProps> = ({
  variant = 'face',
  onOpenFullscreen,
}) => {
  const [items, setItems] = useState<GalleryMediaItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [localFullscreenIdx, setLocalFullscreenIdx] = useState<number | null>(null);
  const [fullscreenCoverMode, setFullscreenCoverMode] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const trackDragStartX = useRef<number | null>(null);

  const refreshItems = useCallback(async () => {
    const loaded = await loadAllGalleryItems();
    setItems(loaded);
    setActiveIndex((prev) => (loaded.length === 0 ? 0 : Math.min(prev, loaded.length - 1)));
  }, []);

  useEffect(() => {
    refreshItems();
    const handler = () => {
      refreshItems();
    };
    window.addEventListener(GALLERY_UPDATED_EVENT, handler);
    return () => window.removeEventListener(GALLERY_UPDATED_EVENT, handler);
  }, [refreshItems]);

  const total = items.length;
  const safeIndex = total > 0 ? ((activeIndex % total) + total) % total : 0;
  const currentItem = items[safeIndex] || null;

  const stepCarousel = (delta: number) => {
    if (total === 0) return;
    uiSoundEngine.playButtonClick('default');
    setActiveIndex((prev) => (prev + delta + total) % total);
  };

  const handleOpenFullscreen = (index: number) => {
    if (total === 0) return;
    uiSoundEngine.playButtonClick('media');
    if (onOpenFullscreen) {
      onOpenFullscreen(items, index);
    } else {
      setLocalFullscreenIdx(index);
    }
  };

  const handleFilesSelected = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const added = await addGalleryFiles(files);
    if (added.length > 0) {
      uiSoundEngine.playButtonClick('app');
      setActiveIndex(0);
    }
  };

  const handleDeleteCurrent = async (e: React.MouseEvent, item: GalleryMediaItem) => {
    e.stopPropagation();
    if (!item.isUserUploaded) return;
    uiSoundEngine.playButtonClick('danger');
    await removeGalleryItem(item.id);
  };

  // Pointer drag inside the 3D carousel stage so user can flick left/right across GIFs & images
  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    trackDragStartX.current = e.clientX;
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (trackDragStartX.current === null) return;
    const dx = e.clientX - trackDragStartX.current;
    trackDragStartX.current = null;
    if (Math.abs(dx) > 42) {
      stepCarousel(dx < 0 ? 1 : -1);
    }
  };

  const getRelativeOffset = (idx: number) => {
    if (total === 0) return 0;
    let diff = idx - safeIndex;
    if (diff > total / 2) diff -= total;
    if (diff < -total / 2) diff += total;
    return diff;
  };

  const isFace = variant === 'face';

  return (
    <div
      className={`relative w-full h-full flex flex-col justify-between overflow-hidden select-none ${
        isFace ? 'bg-[#090b10] px-4 pt-3 pb-8' : 'bg-[#0c0e14] rounded-xl p-3 min-h-[380px]'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleFilesSelected(e.dataTransfer.files);
      }}
    >
      {/* Hidden multi-format image & GIF file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.gif,.webp,.png,.jpg,.jpeg,.svg,.bmp,.avif,.ico"
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Controls Bar */}
      <div className="flex items-center justify-between gap-2 z-20 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/20 border border-red-500/35 text-[11px] font-hud tracking-wider text-red-200 uppercase shrink-0">
            <Film className="w-3.5 h-3.5 text-red-400" />
            <span>Carrossel GIF & Imagens</span>
          </span>
          {currentItem && (
            <span className="text-xs text-slate-300 truncate hidden sm:inline">
              {currentItem.label} ·{' '}
              <strong className="text-cyan-300 font-hud">{currentItem.format}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-sound="app"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-600/25 hover:bg-cyan-500/35 border border-cyan-400/40 text-xs font-medium text-cyan-100 transition-colors cursor-pointer active:scale-95"
          >
            <ImagePlus className="w-3.5 h-3.5 text-cyan-300" />
            <span>Adicionar GIF / Img</span>
          </button>

          {currentItem && (
            <button
              type="button"
              data-sound="media"
              onClick={() => handleOpenFullscreen(safeIndex)}
              title="Abrir em tela cheia"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white transition-colors cursor-pointer active:scale-95"
            >
              <Expand className="w-3.5 h-3.5 text-red-400" />
              <span className="hidden sm:inline">Tela Cheia</span>
            </button>
          )}
        </div>
      </div>

      {/* 3D Perspective Carousel Stage (swipe-isolated so horizontal flicks browse GIFs/images) */}
      <div
        data-no-swipe="true"
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        className="relative flex-1 min-h-0 flex items-center justify-center my-2"
        style={{ perspective: '1200px' }}
      >
        {items.map((item, idx) => {
          const offset = getRelativeOffset(idx);
          const absOffset = Math.abs(offset);
          if (absOffset > 2 && total > 4) return null;

          const isCenter = offset === 0;
          const translateX = offset * (isFace ? 46 : 42); // percentage
          const translateZ = isCenter ? 60 : -absOffset * 110;
          const rotateY = offset * -22;
          const scale = isCenter ? 1 : Math.max(0.68, 1 - absOffset * 0.16);
          const opacity = isCenter ? 1 : Math.max(0.28, 1 - absOffset * 0.36);

          return (
            <div
              key={item.id}
              role="button"
              tabIndex={isCenter ? 0 : -1}
              aria-label={
                isCenter
                  ? `Abrir ${item.label} em tela cheia`
                  : `Selecionar ${item.label}`
              }
              onClick={() => {
                if (isCenter) {
                  handleOpenFullscreen(idx);
                } else {
                  uiSoundEngine.playButtonClick('default');
                  setActiveIndex(idx);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isCenter) {
                    handleOpenFullscreen(idx);
                  } else {
                    setActiveIndex(idx);
                  }
                }
              }}
              className={`group absolute transition-all duration-350 ease-out rounded-2xl overflow-hidden cursor-pointer border ${
                isCenter
                  ? 'w-[62%] max-w-[480px] h-[90%] border-red-500/60 shadow-[0_20px_55px_rgba(0,0,0,0.85),0_0_24px_rgba(239,68,68,0.22)] bg-black/80'
                  : 'w-[52%] max-w-[390px] h-[76%] border-white/15 bg-black/70 hover:border-white/35'
              }`}
              style={{
                zIndex: 20 - absOffset,
                opacity,
                transform: `translate3d(${translateX}%, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
              }}
            >
              <img
                src={item.src}
                alt={item.label}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-contain bg-black/60"
              />

              {/* Format badge (GIF highlighted) */}
              <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-hud font-semibold tracking-wider border ${
                    item.format === 'GIF'
                      ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                      : 'bg-black/65 border-white/20 text-slate-200'
                  }`}
                >
                  {item.format}
                </span>
              </div>

              {/* Delete custom uploaded image button */}
              {item.isUserUploaded && isCenter && (
                <button
                  type="button"
                  data-sound="danger"
                  onClick={(e) => handleDeleteCurrent(e, item)}
                  title="Remover da galeria"
                  aria-label="Remover imagem"
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/70 hover:bg-red-600 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Bottom caption + click-to-fullscreen hint */}
              {isCenter && (
                <div className="absolute inset-x-0 bottom-0 px-3 py-2 bg-gradient-to-t from-black/90 via-black/55 to-transparent flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white truncate">
                    {item.label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-cyan-300 shrink-0">
                    <Maximize2 className="w-3 h-3" />
                    <span>Clique p/ tela cheia</span>
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {/* Carousel Left / Right Navigation Arrows */}
        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => stepCarousel(-1)}
              aria-label="Imagem anterior"
              className="absolute left-1 z-30 w-9 h-12 rounded-xl bg-black/65 hover:bg-black/90 border border-white/15 hover:border-red-400/50 flex items-center justify-center text-slate-200 hover:text-white active:scale-95 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => stepCarousel(1)}
              aria-label="Próxima imagem"
              className="absolute right-1 z-30 w-9 h-12 rounded-xl bg-black/65 hover:bg-black/90 border border-white/15 hover:border-red-400/50 flex items-center justify-center text-slate-200 hover:text-white active:scale-95 transition-all cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Drag-and-drop overlay indicator */}
        {isDragOver && (
          <div className="absolute inset-0 z-40 rounded-2xl bg-cyan-950/75 border-2 border-dashed border-cyan-400 flex items-center justify-center">
            <span className="font-hud text-sm tracking-wider text-cyan-100 uppercase">
              Solte aqui GIFs ou Imagens
            </span>
          </div>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      <div
        data-no-swipe="true"
        className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar py-1 z-20 shrink-0"
      >
        {items.map((item, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              title={`${item.label} (${item.format})`}
              className={`relative w-11 h-8 rounded-md overflow-hidden border shrink-0 transition-all cursor-pointer ${
                active
                  ? 'border-red-500 scale-110 shadow-[0_0_10px_rgba(239,68,68,0.45)]'
                  : 'border-white/15 opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={item.src}
                alt={item.label}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover"
              />
              {item.format === 'GIF' && (
                <span className="absolute bottom-0 right-0 px-0.5 bg-emerald-600/90 text-[7px] font-hud text-white leading-tight">
                  GIF
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Fallback Local Fullscreen Lightbox (used if no external fullscreen handler provided) */}
      {localFullscreenIdx !== null && items[localFullscreenIdx] && (
        <div
          className="fixed inset-0 z-[95] bg-black flex items-center justify-center select-none"
          onClick={() => {
            uiSoundEngine.playButtonClick('default');
            setLocalFullscreenIdx(null);
          }}
        >
          <img
            src={items[localFullscreenIdx].src}
            alt={items[localFullscreenIdx].label}
            referrerPolicy="no-referrer"
            className={`w-full h-full ${fullscreenCoverMode ? 'object-cover' : 'object-contain'}`}
          />
          <div
            className="absolute top-3 right-3 flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setFullscreenCoverMode((m) => !m)}
              className="px-3 py-1.5 rounded-lg bg-black/75 border border-white/20 text-xs text-white flex items-center gap-1.5 cursor-pointer"
            >
              {fullscreenCoverMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Ajustar</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Preencher</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setLocalFullscreenIdx(null)}
              aria-label="Fechar tela cheia"
              className="w-9 h-9 rounded-lg bg-black/75 border border-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface FullscreenGalleryOverlayProps {
  items: GalleryMediaItem[];
  index: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export const FullscreenGalleryOverlay: React.FC<FullscreenGalleryOverlayProps> = ({
  items,
  index,
  onChangeIndex,
  onClose,
}) => {
  const [coverMode, setCoverMode] = useState(false);
  const total = items.length;
  const safeIdx = total > 0 ? ((index % total) + total) % total : 0;
  const current = items[safeIdx];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && total > 1) {
        onChangeIndex((safeIdx + 1) % total);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        onChangeIndex((safeIdx - 1 + total) % total);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onChangeIndex, safeIdx, total]);

  if (!current) return null;

  return (
    <div
      data-no-swipe="true"
      className="absolute inset-0 z-[90] bg-black flex items-center justify-center select-none"
      onClick={onClose}
    >
      <img
        src={current.src}
        alt={current.label}
        referrerPolicy="no-referrer"
        draggable={false}
        className={`w-full h-full transition-all duration-200 ${
          coverMode ? 'object-cover' : 'object-contain'
        }`}
      />

      {/* Top Overlay Bar */}
      <div
        className="absolute top-3 inset-x-4 flex items-center justify-between gap-3 pointer-events-none"
      >
        <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/70 backdrop-blur-md border border-white/15">
          <span className="px-1.5 py-0.5 rounded bg-red-600/85 text-[10px] font-hud font-semibold text-white">
            {current.format}
          </span>
          <span className="text-xs font-medium text-white truncate max-w-[200px]">
            {current.label}
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {safeIdx + 1}/{total}
          </span>
        </div>

        <div
          className="pointer-events-auto flex items-center gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setCoverMode((m) => !m)}
            className="px-3 py-1.5 rounded-lg bg-black/75 hover:bg-black/95 border border-white/20 text-xs text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {coverMode ? (
              <>
                <Minimize2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Ajustar</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>Preencher Tela</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar tela cheia"
            className="w-9 h-9 rounded-lg bg-black/75 hover:bg-red-600/85 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Left / Right Arrows inside Fullscreen */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((safeIdx - 1 + total) % total);
            }}
            aria-label="Imagem anterior"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-14 rounded-xl bg-black/65 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((safeIdx + 1) % total);
            }}
            aria-label="Próxima imagem"
            className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-14 rounded-xl bg-black/65 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </>
      )}

      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-black/65 border border-white/10 text-[11px] text-slate-300">
        Clique na imagem ou em X para sair da tela cheia
      </div>
    </div>
  );
};
