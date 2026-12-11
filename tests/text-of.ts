export const decode = (text: string): string => text
  .replace(/&nbsp;|&#160;/g, " ")
  .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&amp;/g, "&");

export const squeeze = (text: string): string => text.split(/\s+/).join(" ").trim();

/** A fragment of markup as the text a reader reads in it. */
export function plainTextOf(fragment: string): string {
  return squeeze(decode(fragment.replace(/<[^>]+>/g, " ")));
}

/** The rendered text, with the markup taken away — what a reader actually reads. */
export const textOf = (html: string): string =>
  html.replace(/<style>[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#8599;/g, " ")
    .replace(/\s+/g, " ");

/** The rendered text with the tags dropped and every run of spaces, no-break ones included, one space. */
export const readerSees = (html: string): string =>
  html.replace(/<[^>]*>/g, "").split(/\s+/).join(" ").split(String.fromCharCode(160)).join(" ").trim();
