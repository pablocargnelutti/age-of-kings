/** The name of a type of building or of a resource, by its id. The server reads them from `rules/`. */
export function nameOf(things: { id: string; name: string }[], id: string): string {
  // A building of a type that is no longer in the rules shows its id.
  return things.find((thing) => thing.id === id)?.name ?? id;
}
