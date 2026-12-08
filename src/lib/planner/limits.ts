/**
 * Size limits for a plan in a link. They have no imports, so the Convex
 * functions can share them with the site.
 */

/** Longest `p` value a share link may carry. Encoding refuses longer, decoding ignores longer. */
export const MAX_PARAM_LENGTH = 4096;
