import { Link } from "react-router-dom";

const extensionDownloadUrl =
  import.meta.env.VITE_EXTENSION_DOWNLOAD_URL ||
  "https://github.com/Aka14/Manga-tracking-app/archive/refs/heads/main.zip";

const features = [
  {
    title: "Bookmark as you read",
    description: "Save the chapter open in your browser with one click. Chapterly automatically advances your progress or starts a reread.",
  },
  {
    title: "Manga and manhwa together",
    description: "Track public chapters from Mangapill, Asura Scans, and WEBTOON in one library.",
  },
  {
    title: "Know when chapters arrive",
    description: "Daily chapter updates keep your library fast while the New Chapters view shows what is ready to read.",
  },
];

export default function LandingPage({ session }) {
  return (
    <main className="mx-auto max-w-6xl py-8 text-center">
      <header className="flex items-center justify-center">
        <Link to="/" className="text-4xl font-black tracking-tight text-[#dfd0b8] md:text-5xl">Chapterly</Link>
      </header>

      <section className="flex min-h-[480px] flex-col items-center justify-center py-20">
        <div className="flex max-w-4xl flex-col items-center">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.25em] text-gray-400">Your reading, remembered</p>
          <h1 className="max-w-3xl text-5xl font-black leading-tight text-[#dfd0b8] md:text-7xl">Keep every chapter in its place.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-gray-300">Chapterly is a lightweight manga and manhwa tracker built around a Chrome extension. Bookmark chapters while reading, follow new releases, and keep rereads separate from your main progress.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-4">
            <a href={extensionDownloadUrl} className="rounded-full bg-[#dfd0b8] px-6 py-3 font-bold text-black hover:bg-white">Download Chrome extension</a>
            {session ? (
              <Link to="/saved-manga" className="rounded-full border border-[#dfd0b8] px-6 py-3 font-bold text-[#dfd0b8] hover:bg-gray-700">Go to library</Link>
            ) : <>
              <Link to="/sign-up" className="rounded-full border border-[#dfd0b8] px-6 py-3 font-bold text-[#dfd0b8] hover:bg-gray-700">Create free account</Link>
              <Link to="/login" className="rounded-full border border-[#dfd0b8] px-6 py-3 font-bold text-[#dfd0b8] hover:bg-gray-700">Log in</Link>
            </>}
          </div>
          <p className="mt-4 text-sm text-gray-400">After downloading, extract the archive and load the <code className="text-[#dfd0b8]">extension</code> folder from Chrome’s Extensions page.</p>
        </div>
      </section>

      <section className="grid gap-5 pb-20 md:grid-cols-3">
        {features.map((feature) => (
          <article key={feature.title} className="rounded-3xl border border-gray-700 bg-[#272727] p-6 text-center">
            <h2 className="text-xl font-bold text-[#dfd0b8]">{feature.title}</h2>
            <p className="mt-3 leading-7 text-gray-400">{feature.description}</p>
          </article>
        ))}
      </section>
      <footer className="border-t border-gray-700 py-8 text-sm text-gray-400">
        <Link to="/privacy" className="font-semibold text-[#dfd0b8] hover:underline">Privacy Policy</Link>
      </footer>
    </main>
  );
}
