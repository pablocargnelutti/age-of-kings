/** What a modifier changes. Every key has to match, and without any, it changes everything that has its attribute. */
export interface ModifierTarget {
  /** Id of a type of building. For what happens inside buildings, such as making items, the building where it does. */
  building?: string;
  /** Id of a type of item. */
  item?: string;
  /** Id of a research. */
  research?: string;
  /** Id of a training. */
  training?: string;
  /** One of the `tags` of a building or of an item. It is also for the ones that are added later. */
  tag?: string;
}

/**
 * A change in an attribute of something. Research, levels of buildings, tools and levels of experience use the same ones.
 * It has either `percent` or `amount`. The ones for the same thing add up: 20 % and 20 % are 40 %.
 */
export interface Modifier {
  /** One of `BUILT_IN_ATTRIBUTES`, or an id of `rules/attributes.json`. */
  attribute: string;
  /** 20 is a fifth more, and -20 a fifth less. */
  percent?: number;
  /** What is added to the number of the rules, before any percent. */
  amount?: number;
  /** Id of the only resource that changes. Without it, all of them do. */
  resource?: string;
  /** Only in `performance`: id of the only skill that changes. Without it, all of them do. */
  skill?: string;
  target?: ModifierTarget;
  /** Only in the levels of a building. Without it, it is only for that building and for what happens there. */
  scope?: 'city';
}

/** A modifier that a city has from a moment on. */
export interface TimedModifier {
  modifier: Modifier;
  since: Date;
  /** Id of the only building where it counts. */
  buildingId?: string;
}

/** Something that has attributes, for finding the modifiers that change it. */
export interface Subject extends Omit<ModifierTarget, 'tag'> {
  /** Id of the building that it is, or where it happens. */
  buildingId?: string;
  tags: string[];
}

/** An attribute that the code of the game does not use on its own, as `rules/attributes.json` describes it. */
export interface AttributeType {
  id: string;
  /** What players read. */
  name: string;
}

/** The value of each attribute of `rules/attributes.json` that something has, by its id. */
export type Attributes = Record<string, number>;
