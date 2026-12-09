import { Link } from "react-router-dom";

export default function PrivacyPolicy() {
  return (
    <main className="mx-auto max-w-3xl py-10 text-left text-gray-300">
      <Link to="/" className="text-3xl font-black text-[#dfd0b8]">Chapterly</Link>
      <h1 className="mt-10 text-4xl font-black text-[#dfd0b8]">Privacy Policy</h1>
      <p className="mt-3 text-sm text-gray-400">Effective December 8, 2026</p>

      <div className="mt-10 space-y-9 leading-7">
        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Overview</h2>
          <p className="mt-3">Chapterly is a manga and manhwa chapter-tracking application and Chrome extension. This policy explains what information Chapterly processes, why it is used, and the choices available to you.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Information we process</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li><strong className="text-white">Account information:</strong> your email address and Supabase authentication identifiers. Passwords are sent directly to Supabase Authentication and are not stored by the Chapterly backend.</li>
            <li><strong className="text-white">Library information:</strong> saved series, source, chapter number, chapter URL, reread progress, and any custom display name you choose.</li>
            <li><strong className="text-white">Active chapter URL:</strong> when you open the extension and choose Bookmark Chapter, the extension reads the active tab URL and sends it to the Chapterly API to identify the series and chapter.</li>
            <li><strong className="text-white">Session information:</strong> the extension stores your Supabase access and refresh tokens in Chrome extension local storage so you can remain signed in.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">How information is used</h2>
          <p className="mt-3">Information is used only to authenticate your account, save and update reading progress, distinguish rereads, display your library, check public chapter sources for updates, and provide cover and title metadata. Chapterly does not sell personal information, serve targeted advertising, or use browsing history for analytics.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Extension permissions</h2>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            <li><strong className="text-white">activeTab:</strong> temporary access to the tab where you invoke the extension, used to read the current chapter URL.</li>
            <li><strong className="text-white">storage:</strong> stores your authentication session locally in the extension.</li>
            <li><strong className="text-white">Chapterly API host access:</strong> sends authenticated bookmark requests to the Chapterly backend.</li>
            <li><strong className="text-white">Supabase host access:</strong> signs you in and refreshes your authentication session.</li>
          </ul>
          <p className="mt-3">The extension does not request access to all browsing history, page contents, downloads, cookies, or browser scripting.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Service providers</h2>
          <p className="mt-3">Chapterly uses Supabase for authentication and database storage, Northflank for the backend API, and Vercel for the website. These providers process information as needed to deliver their services under their own privacy terms. The backend also requests publicly available metadata from supported manga and manhwa sources.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Retention and your choices</h2>
          <p className="mt-3">Library records remain stored until you remove them or request account deletion. Logging out removes the active website session; removing the extension clears its data according to Chrome’s extension behavior. To request deletion of your account and associated library data, contact the project maintainer through the Chapterly GitHub repository. Do not include passwords or access tokens in a request.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Security and children</h2>
          <p className="mt-3">Chapterly uses HTTPS and authenticated API requests, but no online service can guarantee absolute security. Chapterly is not directed to children under 13 and does not knowingly collect their personal information.</p>
        </section>

        <section>
          <h2 className="text-2xl font-bold text-[#dfd0b8]">Changes and contact</h2>
          <p className="mt-3">This policy may be updated when Chapterly’s features or service providers change. The effective date above will be revised when material changes are published.</p>
          <p className="mt-3">Questions or deletion requests can be directed to the maintainer at <a className="font-semibold text-[#dfd0b8] hover:underline" href="https://github.com/Aka14/Manga-tracking-app/issues">Chapterly’s GitHub repository</a>.</p>
        </section>
      </div>
    </main>
  );
}
