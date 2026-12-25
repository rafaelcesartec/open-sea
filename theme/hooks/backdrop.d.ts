// The types of backdrop.js, which `npm run theme` bundles from src/backdrop.ts.
type Look = { readonly shape: string; readonly colour: string }
/** A look of the page by its two names; of an unknown one, undefined. */
export function look(shape: string, colour: string): Look | undefined
export function createBackdrop(o?: { style?: 'mosaic' | 'smooth'; width?: number; height?: number; cell?: number; seconds?: number; atOnce?: number; species?: string[]; water?: string; lightWater?: string; texture?: boolean; look?: Look; limit?: number }): { at: (from: number, shared?: unknown) => string; saved: (by: number) => { at: number } | undefined }
