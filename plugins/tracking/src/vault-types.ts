export type PropertyValue = string | number | boolean | PropertyValue[];
export type Properties = Record<string, PropertyValue>;

export interface Task {
  path: string;
  title: string;
  status: string;
  /** As the note writes it (a number stays one): a change must expect it. */
  rawStatus: PropertyValue;
  properties: Properties;
}
