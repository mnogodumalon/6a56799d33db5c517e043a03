// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Testergebnisse {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    testdatum?: string; // Format: YYYY-MM-DD oder ISO String
    thema?: string;
    ergebnis?: number;
    bewertung?: LookupValue;
    anmerkungen?: string;
  };
}

export const APP_IDS = {
  TESTERGEBNISSE: '6a567991a1f456d181aa6932',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'testergebnisse': {
    bewertung: [{ key: "sehr_gut", label: "Sehr gut" }, { key: "gut", label: "Gut" }, { key: "befriedigend", label: "Befriedigend" }, { key: "ausreichend", label: "Ausreichend" }, { key: "mangelhaft", label: "Mangelhaft" }, { key: "ungenuegend", label: "Ungenügend" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'testergebnisse': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'testdatum': 'date/date',
    'thema': 'string/text',
    'ergebnis': 'number',
    'bewertung': 'lookup/select',
    'anmerkungen': 'string/textarea',
  },
};

export const HUB_TOPOLOGY: Record<string, { field: string; entity: string }[]> = {
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateTestergebnisse = StripLookup<Testergebnisse['fields']>;