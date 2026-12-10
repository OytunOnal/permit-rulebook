// @level domain

/** The value a record holds under a key of its own; a key it does not hold
 * is refused with `missing`. */
export function ownValueOrThrow<T>(record: Record<string, T>, key: string, missing: string): T {
  if (!Object.hasOwn(record, key)) throw new Error(missing);
  return record[key]!;
}

/** Each value by its key, as the entries list them; a key listed twice is
 * refused with the message `twice` writes for it. */
export function byUniqueKey<T>(entries: [key: string, value: T][], twice: (key: string) => string): Record<string, T> {
  const byKey: Record<string, T> = {};
  for (const [key, value] of entries) {
    if (Object.hasOwn(byKey, key)) throw new Error(twice(key));
    byKey[key] = value;
  }
  return byKey;
}
