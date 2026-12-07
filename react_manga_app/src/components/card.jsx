import React from "react";
import { API_URL } from "../config/index.js";

const coverUrl = (seriesId, cover) => {
  if (seriesId) return `${API_URL}covers/${encodeURIComponent(seriesId)}`;
  return cover || null;
};

const Card = ({
  manga_name,
  series_id,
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
          className="h-85 w-full rounded-2xl py-2 object-cover"
          src={coverUrl(series_id, cover) || undefined}
          alt={`Cover image for ${manga_name}`}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      </a>
    </div>
  );
};

export default Card;
