import Card from "../components/card.jsx";

export default function NewChapters({ data }) {
  console.log("hi")
  const mangaList = data || [];
  return (
    <div className="relative min-h-screen p-4">
      <div className="grid grid-flow-row grid-cols-5 gap-2">
        {mangaList.map((manga, index) => (
          <Card
            key={index}
            manga_name={manga.name}
            series_id={manga.series_id}
            cover={manga.cover_link}
            current_chapter={"Chapter " + manga.latest_chapter}
            chapter_url={manga.latest_chapter_url}
          />
        ))}
      </div>
    </div>
  );
}
