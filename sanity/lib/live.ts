import { defineLive } from "next-sanity/live";
import { client } from "./client";

/**
 * Live/draft-preview fetching. This is now the *preview-only* path — published
 * pages fetch through `contentClient` in `FetchData.ts` with tag-based ISR.
 *
 * `SanityLive` must only be mounted when `draftMode().isEnabled`; rendering it
 * on published pages opens a listener and defeats static generation.
 *
 * The token is read lazily rather than asserted at module load: this file is in
 * the import graph of every page, and a missing token used to throw at import
 * time and fail the whole build instead of just disabling preview.
 */
const token = process.env.SANITY_API_TOKEN ?? process.env.NEXT_PUBLIC_SANITY_API_TOKEN;

export const isPreviewConfigured = Boolean(token);

export const { sanityFetch, SanityLive } = defineLive({
  client,
  serverToken: token,
  browserToken: token,
});
