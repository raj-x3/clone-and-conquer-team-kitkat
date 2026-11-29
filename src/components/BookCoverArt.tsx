import React, { useState } from 'react';
import { BookItem } from '../data/books';

interface BookCoverArtProps {
  book: BookItem;
  size?: 'full' | 'thumb' | 'mini';
  className?: string;
}

export const BookCoverArt: React.FC<BookCoverArtProps> = ({
  book,
  size = 'full',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const isSmall = size !== 'full';

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{ backgroundColor: book.colors.cover }}
    >
      {!imgFailed && (
        <img
          src={book.coverImage}
          alt={`${book.title} by ${book.author}`}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}

      {/* Typography layer matching each cover composition */}
      {book.artPlacement === 'top-open' && (
        <div
          className="absolute inset-x-0 top-0 flex flex-col items-center text-center pointer-events-none"
          style={{
            padding: isSmall ? '10% 8% 0' : '12% 10% 0',
            color: book.colors.ink,
          }}
        >
          {!isSmall && (
            <span
              className="uppercase tracking-[0.14em] font-medium mb-1"
              style={{
                fontSize: 'calc(var(--w, 160px) * 0.045)',
                color: book.colors.mutedInk,
              }}
            >
              {book.author}
            </span>
          )}
          <span
            className="font-display font-semibold leading-[1.02] tracking-[-0.025em]"
            style={{
              fontSize: isSmall
                ? '7px'
                : 'calc(var(--w, 160px) * 0.11)',
            }}
          >
            {book.title}
          </span>
        </div>
      )}

      {book.artPlacement === 'top-dark' && (
        <div
          className="absolute inset-x-0 top-0 flex flex-col items-center text-center pointer-events-none"
          style={{
            padding: isSmall ? '10% 8% 0' : '11% 10% 0',
            background:
              'linear-gradient(180deg, rgba(16,15,14,0.82) 0%, rgba(16,15,14,0.35) 70%, rgba(16,15,14,0) 100%)',
            color: book.colors.ink,
          }}
        >
          {!isSmall && (
            <span
              className="uppercase tracking-[0.14em] font-medium mb-1"
              style={{
                fontSize: 'calc(var(--w, 160px) * 0.044)',
                color: book.colors.mutedInk,
              }}
            >
              {book.author}
            </span>
          )}
          <span
            className="font-display font-semibold leading-[1.03] tracking-[-0.02em]"
            style={{
              fontSize: isSmall
                ? '6.5px'
                : 'calc(var(--w, 160px) * 0.095)',
            }}
          >
            {book.title}
          </span>
        </div>
      )}

      {book.artPlacement === 'editorial-band' && (
        <div
          className="absolute inset-x-0 flex justify-center pointer-events-none"
          style={{
            top: isSmall ? '14%' : '11%',
            padding: '0 10%',
          }}
        >
          <div
            className="w-full text-center shadow-sm"
            style={{
              backgroundColor: 'rgba(244, 241, 234, 0.94)',
              color: book.colors.ink,
              padding: isSmall ? '3px 4px' : 'calc(var(--w, 160px) * 0.055) calc(var(--w, 160px) * 0.06)',
              border: '1px solid rgba(20, 20, 20, 0.14)',
            }}
          >
            {!isSmall && (
              <div
                className="uppercase tracking-[0.12em] font-medium mb-0.5"
                style={{
                  fontSize: 'calc(var(--w, 160px) * 0.04)',
                  color: book.colors.mutedInk,
                }}
              >
                {book.author}
              </div>
            )}
            <div
              className="font-display font-semibold leading-[1.04] tracking-[-0.02em]"
              style={{
                fontSize: isSmall
                  ? '6px'
                  : 'calc(var(--w, 160px) * 0.085)',
              }}
            >
              {book.title}
            </div>
          </div>
        </div>
      )}

      {book.artPlacement === 'svg-cover' && (
        <div
          className="absolute inset-x-0 top-0 flex flex-col items-center text-center pointer-events-none"
          style={{
            padding: isSmall ? '14% 10% 0' : '15% 12% 0',
            color: book.colors.ink,
          }}
        >
          {!isSmall && (
            <span
              className="uppercase tracking-[0.14em] font-medium mb-1"
              style={{
                fontSize: 'calc(var(--w, 160px) * 0.043)',
                color: book.colors.mutedInk,
              }}
            >
              {book.author}
            </span>
          )}
          <span
            className="font-display font-semibold leading-[1.04] tracking-[-0.025em]"
            style={{
              fontSize: isSmall
                ? '6.5px'
                : 'calc(var(--w, 160px) * 0.092)',
            }}
          >
            {book.title}
          </span>
        </div>
      )}
    </div>
  );
};
