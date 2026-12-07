import React from "react";

const fallbackCover = `${import.meta.env.BASE_URL}vite.svg`;

const Card = ({
  manga_name,
  cover,
  current_chapter,
  chapter_url,
  latest_url,
  onRightClick,
}) => {
  console.log(manga_name, cover, current_chapter, chapter_url, latest_url);

  return (
    <div
      className="w-[200px] flex flex-col gap-.5 max-w-sm overflow-hidden mt-auto"
      onContextMenu={onRightClick}
    >
      <p className="font-bold text-xl">{manga_name}</p>
      <p className="text-md">{current_chapter}</p>
      <a
        href={chapter_url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          className="h-85 rounded-2xl py-2 object-cover"
          src={cover || fallbackCover}
          alt={`Cover image for ${manga_name}`}
          referrerPolicy="no-referrer"
          onError={(event) => {
            if (event.currentTarget.src !== new URL(fallbackCover, window.location.origin).href) {
              event.currentTarget.src = fallbackCover;
            }
          }}
        />
      </a>
    </div>
  );
};

export default Card;
