/**
 * Central Version Module
 * Edit VERSION below or in .env to update cache busting for all assets across the game.
 */
export const VERSION = "54";

export function withVersion(url) {
    if (!url) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}v=${VERSION}`;
}
