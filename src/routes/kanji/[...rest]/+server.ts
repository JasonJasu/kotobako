import { redirect } from "@sveltejs/kit";

// These pages were under /kanji before other languages had theirs
export const GET = ({ params }) => redirect(308, `/writing/${params.rest === "kana" ? "letters" : encodeURIComponent(params.rest)}`);
