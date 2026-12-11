// @level domain

/** The dataset's field with this id, or undefined where it has none. Typed on
 * the shape it reads, so this level imports nothing outside the project. */
export const findField = <Field extends { id: string }>(dataset: { fields: readonly Field[] }, id: string): Field | undefined =>
  dataset.fields.find((f) => f.id === id);
