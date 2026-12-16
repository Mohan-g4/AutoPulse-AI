import { useEffect, useState } from 'react';
import { Heart, ThumbsUp } from 'lucide-react';

interface Props {
  storageKey: string;
  label?: string;
  variant?: 'thumbs' | 'heart';
  initialCount?: number;
}

export function LikeButton({
  storageKey,
  label = 'Like',
  variant = 'thumbs',
  initialCount = 0,
}: Props) {
  const fullKey = `autopulse_like_${storageKey}`;
  const [liked, setLiked] = useState(false);
  const [popping, setPopping] = useState(false);

  useEffect(() => {
    try {
      setLiked(window.localStorage.getItem(fullKey) === '1');
    } catch {
      setLiked(false);
    }
  }, [fullKey]);

  const toggle = () => {
    const next = !liked;
    setLiked(next);
    setPopping(true);
    try {
      if (next) {
        window.localStorage.setItem(fullKey, '1');
      } else {
        window.localStorage.removeItem(fullKey);
      }
    } catch {
      // Ignore storage quota errors
    }
    window.setTimeout(() => setPopping(false), 340);
  };

  const count = initialCount + (liked ? 1 : 0);
  const Icon = variant === 'heart' ? Heart : ThumbsUp;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={liked}
      className={`btn-motion inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
        liked
          ? variant === 'heart'
            ? 'bg-rose-50 text-rose-700 border-rose-200'
            : 'bg-blue-50 text-blue-700 border-blue-200'
          : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
      }`}
    >
      <Icon
        className={`w-3.5 h-3.5 transition-transform ${
          liked ? 'fill-current' : ''
        } ${popping ? 'animate-like-pop' : ''}`}
      />
      <span>{liked ? (variant === 'heart' ? 'Liked' : 'Liked') : label}</span>
      {count > 0 && (
        <span className="font-mono tabular-nums text-[11px] opacity-80">
          {count}
        </span>
      )}
    </button>
  );
}
