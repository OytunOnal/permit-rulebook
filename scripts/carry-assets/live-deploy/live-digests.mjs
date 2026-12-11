// @level application
import { DIGESTS_NAME, readAssetDigests } from "../generation/digest-list.mjs";
import { MAX_LIST_BYTES } from "./ceilings.mjs";

/**
 * Why the live deploy's digest list gives this run nothing to check a byte
 * against, each a code: no answer for it (`why`, the port's), an answer that
 * is not 200 (`status`), a body that could not be read (`why`), a list that
 * does not parse (`listRefusal`, `readAssetDigests`' refusal with its code and values), and a list naming none
 * of the page's references (`names`, the page's). `scripts/cli-carry-assets.mjs` words them.
 */
export const LIST_REFUSALS = Object.freeze({
  unanswered: "list-unanswered",
  notPublished: "list-not-published",
  bodyUnread: "list-body-unread",
  unreadable: "list-unreadable",
  otherDeploy: "list-from-another-deploy",
});

/**
 * The live deploy's digest list, or the refusal saying why this run will
 * carry nothing.
 *
 * One request, and only when there is something to carry: a deploy that
 * changed neither asset has nothing to check, and spending a request to learn
 * that is a request too many.
 */
async function readLiveAssetDigests(answerWithinBudget, url) {
  const answer = await answerWithinBudget(url, MAX_LIST_BYTES);
  if (!answer.ok) return { ok: false, refusal: { code: LIST_REFUSALS.unanswered, why: answer.why } };
  if (answer.status !== 200) return { ok: false, refusal: { code: LIST_REFUSALS.notPublished, status: answer.status } };
  const body = await answer.readBody();
  if (!body.ok) return { ok: false, refusal: { code: LIST_REFUSALS.bodyUnread, why: body.why } };
  const list = readAssetDigests(body.bytes.toString("utf8"));
  return list.ok ? list : { ok: false, refusal: { code: LIST_REFUSALS.unreadable, listRefusal: list } };
}

/**
 * The phase that reads the digest list beside the live `page`: its digests,
 * when the list describes that page, with `unlisted` the needed names it does
 * not carry — or null, with `refusal` saying why there is nothing to check a
 * byte against.
 *
 * Two questions, asked of two different sets. Whether the page and the list
 * describe the same deploy is asked of the page's WHOLE reference set: they
 * are published together, so a list naming not one of the names its page
 * references is not that page's list — a proxy holding one of them, or a
 * deploy that landed between these two requests — and there is then nothing
 * to check ANY byte against. Asked of what is left to carry instead, it would
 * make an ordinary deploy a disagreement: both real names are already built on
 * a deploy that changed neither, so one stray reference would be the whole of
 * `needed`.
 *
 * Whether one name can be carried is asked of that name alone: nothing here
 * can say what the bytes of a name the list does not carry should be. A page
 * reference `/_astro/../../pwn.css` normalises to `pwn.css`, which no list of
 * ours will ever carry, and refusing the run over it would leave every real
 * asset behind — one attribute in a page this step does not own, turning the
 * step off.
 */
export async function readLiveDigestsMatchingPage(page, run) {
  const list = await readLiveAssetDigests(run.answerWithinBudget, new URL(DIGESTS_NAME, page.from).href);
  if (!list.ok) return { digests: null, refusal: list.refusal };
  const { names } = page;
  if (!names.some((name) => list.digests.has(name)))
    return { digests: null, refusal: { code: LIST_REFUSALS.otherDeploy, names } };
  const unlisted = page.needed.filter((name) => !list.digests.has(name));
  return { digests: list.digests, unlisted };
}
