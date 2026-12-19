import React from 'react';
import { ImageCarouselViewer } from '../ImageCarouselViewer';
import { GalleryMediaItem } from '../../utils/imageGalleryStorage';

interface Face13ImageCarouselProps {
  onOpenFullscreen: (items: GalleryMediaItem[], index: number) => void;
}

/**
 * Face 13: Full-screen Carousel Viewer for GIFs & all image formats with click-to-fullscreen.
 */
export const Face13ImageCarousel: React.FC<Face13ImageCarouselProps> = ({
  onOpenFullscreen,
}) => {
  return (
    <div className="w-full h-full bg-[#090b10] overflow-hidden">
      <ImageCarouselViewer variant="face" onOpenFullscreen={onOpenFullscreen} />
    </div>
  );
};
