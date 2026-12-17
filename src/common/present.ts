export function present<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function presentOne<T extends { _id?: unknown; passwordHash?: unknown }>(
  doc: T,
): Record<string, unknown> {
  const json = present(doc) as Record<string, unknown>;
  if (json._id !== undefined) {
    json.id = json._id;
    delete json._id;
  }
  delete json.__v;
  delete json.passwordHash;
  return json;
}
