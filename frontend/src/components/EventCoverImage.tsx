import { useState } from 'react';
import { Ticket } from 'lucide-react';
import { getCategoryImage } from '../utils/categories';

interface EventCoverImageProps {
  category: string;
  alt: string;
  className?: string;
}

export function EventCoverImage({
  category,
  alt,
  className = 'h-full w-full object-cover',
}: EventCoverImageProps) {
  const [imageError, setImageError] = useState(false);

  if (imageError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-700 via-purple-700 to-violet-600 text-white/80"
      >
        <Ticket className="h-10 w-10" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={getCategoryImage(category)}
      alt={alt}
      loading="lazy"
      onError={() => setImageError(true)}
      className={className}
    />
  );
}
