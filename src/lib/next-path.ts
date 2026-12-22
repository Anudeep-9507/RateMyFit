/** Only ever redirect within this site. */
export function safeNext(value: unknown) {
  return typeof value === "string" && /^\/(?![/\\])[^\\\s]*$/.test(value) ? value : "/discover";
}
