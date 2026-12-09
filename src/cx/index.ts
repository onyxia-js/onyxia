/**
 * Join class names in order, skipping empty strings, false, null, and undefined.
 *
 * @featured
 */
export function cx(
  ...classNames: (string | false | null | undefined)[]
): string {
  return classNames.filter(Boolean).join(' ')
}
