/** The name of a building of the player: “Farm”, or “Farm 2” if there are several. */
export function nameBuilding(
  buildings: { buildingId: string; buildingType: string }[],
  types: { id: string; name: string }[],
  buildingId: string,
): string {
  const type = buildings.find((building) => building.buildingId === buildingId)?.buildingType;
  if (type === undefined) return '';
  const alike = buildings.filter(({ buildingType }) => buildingType === type);
  const place = alike.findIndex((building) => building.buildingId === buildingId) + 1;
  return alike.length > 1 ? `${nameOf(types, type)} ${place}` : nameOf(types, type);
}

/** The name of a type of building or of a resource, by its id. The server reads them from `rules/`. */
export function nameOf(things: { id: string; name: string }[], id: string): string {
  // A building of a type that is no longer in the rules shows its id.
  return things.find((thing) => thing.id === id)?.name ?? id;
}
