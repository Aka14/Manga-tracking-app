import { useState, useEffect } from "react";
import Card from "../components/card.jsx";
import { API_URL } from "../config/index.js";
import { supabase } from "../lib/supabase.js";

export default function SavedManga({ data, onChanged }) {
  console.log("hello");
  console.log("data", data);
  const [mangaList, setMangaList] = useState(data || []);
  useEffect(() => setMangaList(data || []), [data]);

  const [contextMenu, setContextMenu] = useState({
    visible: false,
    x: 0,
    y: 0,
    manga: null,
    confirming: false,
    renaming: false,
    draftName: "",
  });

  const handleRename = async (manga, name) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const response = await fetch(`${API_URL}library/items/saved/${manga.id}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const result = await response.json();
    if (!response.ok) {
      console.error("Failed to rename manga:", result);
      return;
    }
    setMangaList((items) => items.map((item) => item.id === manga.id ? result : item));
    setContextMenu({ visible: false, x: 0, y: 0, manga: null, confirming: false, renaming: false, draftName: "" });
    onChanged?.();
  };

  const handleDelete = async (manga) => {
    const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session) {
          console.log("No active session");
          return;
        }
    const token = session.access_token;
    console.log("Deleting manga:", manga);
    
    try {
      // Get the auth token (adjust this based on how you store your token)
      console.log("Token exists:", !!token);
      
      if (!token) {
        console.error("No auth token found!");
        // Still try to delete from UI
        // setMangaList((prev) => prev.filter((m) => m.name !== manga.name));
        // setContextMenu({ visible: false, x: 0, y: 0, manga: null, confirming: false });
        return;
      }
      
      const response = await fetch(`${API_URL}library/items/saved/${manga.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        }
      });
      console.log("Response body:", response.body);
      console.log("Response status:", response.status);
      const result = await response.json();
      console.log("Response data:", result);

      if (response.ok) {
        // Only update UI if backend deletion was successful
        setMangaList((prev) => prev.filter((m) => m.name !== manga.name));
        onChanged?.();
        console.log("Manga deleted successfully");
      } else {
        console.error("Failed to delete manga:", result);
      }
    } catch (error) {
      console.error("Error deleting manga:", error);
    }
    
    // Close the context menu regardless
    setContextMenu({ visible: false, x: 0, y: 0, manga: null, confirming: false });
  };


  // Show menu
  const handleRightClick = (e, manga) => {
    e.preventDefault();
    console.log("Right click detected!", manga);
    setContextMenu({
      visible: true,
      x: Math.min(e.clientX, window.innerWidth - 224),
      y: Math.min(e.clientY, window.innerHeight - 160),
      manga,
      confirming: false,
      renaming: false,
      draftName: manga.name,
    });
  };

  // Hide menu on click anywhere else
  const handleClickAnywhere = () => {
    console.log("Click anywhere", contextMenu.visible);
    if (contextMenu.visible) {
      setContextMenu({
        visible: false,
        x: 0,
        y: 0,
        manga: null,
        confirming: false,
      });
    }
  };

  return (
    <div onClick={handleClickAnywhere} className="relative min-h-screen p-4">
      <div className="grid grid-flow-row grid-cols-5 gap-2">
        {mangaList.map((manga, index) => (
          <Card
            key={index}
            manga_name={manga.name}
            series_id={manga.series_id}
            cover={manga.cover_link}
            current_chapter={"Chapter " + manga.current_chapter}
            chapter_url={manga.chapter_url}
            onRightClick={(e) => handleRightClick(e, manga)}
          />
        ))}
      </div>
      {contextMenu.visible && (
        <div
          className="fixed bg-gray-800 rounded-md z-50 w-56"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.renaming ? (
            <form className="flex flex-col gap-2 p-2" onSubmit={(e) => {
              e.preventDefault();
              handleRename(contextMenu.manga, contextMenu.draftName);
            }}>
              <input
                autoFocus
                maxLength={120}
                className="rounded bg-white px-2 py-1 text-black"
                value={contextMenu.draftName}
                onChange={(e) => setContextMenu((prev) => ({ ...prev, draftName: e.target.value }))}
              />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 rounded bg-[#dfd0b8] px-2 py-1 text-black">Save</button>
                <button type="button" className="flex-1 rounded border border-gray-400 px-2 py-1 text-white" onClick={() => setContextMenu((prev) => ({ ...prev, renaming: false }))}>Cancel</button>
              </div>
            </form>
          ) : !contextMenu.confirming ? (
            <div className="flex flex-col">
              <button className="w-full rounded-md px-4 py-2 text-left text-white hover:bg-gray-600" onClick={() => setContextMenu((prev) => ({ ...prev, renaming: true }))}>Rename Manga</button>
              <button
                className="w-full rounded-md px-4 py-2 text-left text-white hover:bg-red-500 hover:text-black"
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu((prev) => ({ ...prev, confirming: true }));
                }}
              >
                Remove Manga
              </button>
            </div>
          ) : (
            <div className="flex flex-col p-2">
              <span className="text-sm mb-2">
                Are you sure you want to remove{" "}
                <span className="font-bold">{contextMenu.manga?.name}</span>{" "}
                from saved manga?
              </span>{" "}
              <div className="flex gap-2">
                <button
                  className="flex-1 px-2 py-1 bg-red-600 text-white rounded"
                  onClick={(e) => {
                    e.stopPropagation(); // Stop propagation
                    handleDelete(contextMenu.manga);
                  }}
                >
                  Yes
                </button>
                <button
                  className="flex-1 px-2 py-1 bg-blue-600 rounded"
                  onClick={(e) => {
                    e.stopPropagation(); // Stop propagation
                    setContextMenu({
                      visible: false,
                      x: 0,
                      y: 0,
                      manga: null,
                      confirming: false,
                    });
                  }}
                >
                  No
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
