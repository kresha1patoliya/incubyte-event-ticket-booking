import {
  Briefcase,
  Cpu,
  Music,
  PartyPopper,
  Smile,
  Sparkles,
  Theater,
  Trophy,
  Wrench,
} from 'lucide-react';

interface CategoryIconProps {
  categoryId: string;
  className?: string;
}

export function CategoryIcon({
  categoryId,
  className = 'h-4 w-4',
}: CategoryIconProps) {
  switch (categoryId.trim().toLowerCase()) {
    case 'music':
    case 'concert':
      return <Music className={className} aria-hidden="true" />;
    case 'sports':
      return <Trophy className={className} aria-hidden="true" />;
    case 'comedy':
      return <Smile className={className} aria-hidden="true" />;
    case 'conference':
      return <Briefcase className={className} aria-hidden="true" />;
    case 'workshop':
      return <Wrench className={className} aria-hidden="true" />;
    case 'festival':
      return <PartyPopper className={className} aria-hidden="true" />;
    case 'theatre':
      return <Theater className={className} aria-hidden="true" />;
    case 'technology':
      return <Cpu className={className} aria-hidden="true" />;
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
