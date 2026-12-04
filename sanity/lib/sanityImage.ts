// lib/sanityImage.ts
import imageUrlBuilder from "@sanity/image-url";
import { Any, createClient } from "next-sanity";

// Replace with your actual project config
const config = {
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET,
  useCdn: true,
  apiVersion: "2025-04-09",
};

const sanityClient = createClient(config);

const builder = imageUrlBuilder(sanityClient);

export function urlFor(source: Any) {
  return builder.image(source);
}

/**
 * The painted dimensions of a Sanity image *after* the crop stored on it.
 *
 * `urlFor()` honours the crop an author sets in Studio — the hero's URL comes
 * out carrying `?rect=0,358,2002,1658` — but nothing in the codebase knew the
 * resulting shape, so `next/image` was being handed `width`/`height` props
 * written by hand. Those props are the intrinsic aspect ratio as far as the
 * browser is concerned: get them wrong and the element reserves the wrong box,
 * which is layout shift on the site's LCP element.
 *
 * The asset's true pixel size is in its `_ref` (`…-2002x2560-jpg`) and the crop
 * is four fractions of it, so the real shape is derivable rather than guessable.
 * Deriving it also means an author re-cropping in Studio does not silently leave
 * a stale ratio behind in the JSX.
 *
 * Falls back to the uncropped size, then to a square, because a wrong aspect is
 * a layout bug and a crash is a blank page.
 */
export function croppedSize(source: Any): { width: number; height: number } {
  const ref: unknown = source?.asset?._ref
  const dimensions =
    typeof ref === 'string' ? /-(\d+)x(\d+)-[a-z]+$/.exec(ref) : null
  if (!dimensions) return { width: 1000, height: 1000 }

  const width = Number(dimensions[1])
  const height = Number(dimensions[2])

  const crop = source?.crop
  if (!crop) return { width, height }

  const horizontal = 1 - (crop.left ?? 0) - (crop.right ?? 0)
  const vertical = 1 - (crop.top ?? 0) - (crop.bottom ?? 0)

  return {
    width: Math.max(1, Math.round(width * horizontal)),
    height: Math.max(1, Math.round(height * vertical)),
  }
}
