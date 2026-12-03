'use client';

import React, { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';

const PRODUCE_EMOJI_MAP: Array<[RegExp, string]> = [
  [/tomato/i, '🍅'],
  [/carrot/i, '🥕'],
  [/bean/i, '🫛'],
  [/beet/i, '🟣'],
  [/brinjal|eggplant|aubergine/i, '🍆'],
  [/cabbage|gotukola|mukunuwenna|spinach|greens|kale/i, '🥬'],
  [/capsicum|bell pepper/i, '🫑'],
  [/cauliflower|broccoli/i, '🥦'],
  [/chicken|meat/i, '🍗'],
  [/cucumber/i, '🥒'],
  [/chilli|chili|pepper/i, '🌶️'],
  [/onion|leek/i, '🧅'],
  [/potato/i, '🥔'],
  [/pumpkin|squash/i, '🎃'],
  [/corn/i, '🌽'],
  [/garlic/i, '🧄'],
  [/ginger/i, '🫚'],
  [/okra|ladies/i, '🌿'],
];

function getProduceEmoji(name: string): string | null {
  for (const [pattern, emoji] of PRODUCE_EMOJI_MAP) {
    if (pattern.test(name)) return emoji;
  }
  return null;
}

export function ProductThumbnail({
  name,
  imageUrl,
  size = 'md',
}: {
  name: string;
  imageUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [imageUrl]);
  const emoji = getProduceEmoji(name);
  const dim =
    size === 'lg'
      ? 'w-12 h-12 rounded-xl text-2xl'
      : size === 'sm'
      ? 'w-10 h-10 rounded-xl text-lg'
      : 'w-11 h-11 rounded-xl text-xl';

  if (imageUrl && !imgError) {
    return (
      <div
        className={`${dim} shrink-0 overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100`}
      >
        <img
          src={imageUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/40 select-none`}
      aria-hidden="true"
    >
      {emoji ? (
        <span>{emoji}</span>
      ) : (
        <Leaf className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
      )}
    </div>
  );
}
