import { createImageUrlBuilder, type SanityImageSource } from '@sanity/image-url'

import { dataset, projectId } from '../env'

// https://www.sanity.io/docs/image-url
//
// Both imports come from the package root. v2 added an `exports` map that
// publishes only `.` and `./signed`, so the old deep path into
// `@sanity/image-url/lib/types/types` no longer resolves — and the default
// export is deprecated in favour of the named `createImageUrlBuilder`.
const builder = createImageUrlBuilder({ projectId, dataset })

export const urlFor = (source: SanityImageSource) => {
  return builder.image(source)
}
