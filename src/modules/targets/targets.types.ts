/**
 * Target lists (planned): building website lists for a client brief from offline place sources (Overture,
 * Foursquare, OpenStreetMap, Wikidata), as the CLI's build-target-lists workflow does. The types below are the
 * agreed contract; the service and tables are added when the feature is implemented.
 */
export interface TargetBrief {
  id: string;
  title: string;
  countries: string[]; // ISO 3166-1 alpha-2, e.g. ['AU', 'NZ']
  sectors: string[]; // e.g. ['theme parks', 'zoos']
  status: 'DRAFT' | 'BUILDING' | 'READY';
  createdAt: string;
}

export interface TargetListPreview {
  name: string;
  category: string;
  sites: number;
  sources: string[];
}

/** What the module will expose; implemented later. */
export interface TargetsService {
  listBriefs(): Promise<TargetBrief[]>;
  preview(briefId: string): Promise<TargetListPreview[]>;
}
