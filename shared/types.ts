export const PROMISE_STATUSES = ['Not Started', 'In Progress', 'Completed'] as const;
export const PROMISE_CATEGORIES = ['Common Room Facilities', 'Washroom Maintenance', 'Hostel Infrastructure', 'Initiatives'] as const;
export const TICKET_STEPS = ['Logged', 'Acknowledged', 'In Progress', 'Resolved'] as const;
export const COMPLAINT_CATEGORIES = ['Washroom / T-Wing', 'Electrical / Lighting', 'Plumbing / Water Cooler', 'Wi-Fi / LAN', 'Carpentry / Furniture', 'Pest / Sanitation', 'Common Room / QT', 'Other'] as const;
export const CURTAIN_STATES = ['Pending', 'Installed', 'Needs Repair'] as const;
export const NOTICE_CATEGORIES = ['General Circular', 'Water / Power', 'R-B Mess', 'Fumigation / Sanitation', 'Events / RPL'] as const;
export const MACHINES = ['GF CR Vending Machine', 'Chowki Coffee Machine'] as const;
export const STOCK_LEVELS = ['In Stock', 'Low', 'Empty'] as const;
export const LOST_FOUND_TYPES = ['Lost', 'Found'] as const;
export const EXCHANGE_TYPES = ['Sell', 'Buy / Need', 'Lend', 'Free'] as const;
export const SPORTS = ['Cricket', 'Badminton', 'Table Tennis', 'Basketball', 'Football', 'Volleyball', 'Foosball / Carrom', 'Gym / Other'] as const;
export const GEAR_CONDITIONS = ['Good', 'Worn', 'Needs Repair'] as const;
export const CONTACT_CATEGORIES = ['Emergency / MedC', 'Warden & Supri', 'Chowki & Attendants', 'Cleaners', 'Electrician & Plumber', 'Dhobi / Laundromat', 'Student Council (HRep/MRep)'] as const;
export const MAP_SLOTS = ['combined', 'gf', 'ff'] as const;
export const VOTE_KINDS = ['promise', 'complaint', 'vending', 'wishlist'] as const;

export type MapSlot = (typeof MAP_SLOTS)[number];
export type VoteKind = (typeof VOTE_KINDS)[number];

export interface Me {
  email: string;
  name: string;
  room: string | null;
  hrep: boolean;
  /** Can manage sports gear: HSRs, and HReps too. */
  hsr: boolean;
  /** Passed the join-code check, or is a rep. */
  resident: boolean;
}

interface Votes { votes: number; voted: boolean }

export interface PromiseItem extends Votes { id: number; category: string; text: string; status: string; note: string; proofUrl: string; updatedAt: string | null }
export interface Complaint extends Votes {
  id: number; ticketId: string; category: string; location: string; title: string; description: string;
  reporter: string; status: string; resolutionNote: string; createdAt: string;
}
export interface TWing { id: string; cleaner: string; morningSlot: string; afternoonSlot: string; lastCleanedAt: string | null; supriVerified: boolean; pvcCurtain: string }
export interface Notice { id: number; category: string; title: string; body: string; createdAt: string }
export interface VendingItem extends Votes { id: number; machine: string; name: string; price: string; status: string }
export interface WishlistItem extends Votes { id: number; machine: string; name: string }
export interface LostFound { id: number; type: string; item: string; location: string; details: string; contact: string; resolved: boolean; createdAt: string; mine: boolean }
export interface ExchangeItem { id: number; type: string; title: string; price: string; details: string; room: string; contact: string; closed: boolean; createdAt: string; mine: boolean }
export interface Contact { id: number; category: string; name: string; role: string; phone: string; location: string }
export interface Rep { id: number; name: string; room: string; phone: string; focus: string }
export interface Gear { id: number; sport: string; name: string; totalQty: number; issued: number; storageRoom: string; condition: string }
export interface Loan { id: number; gearId: number | null; item: string; name: string; room: string; issuedAt: string; returnedAt: string | null; mine: boolean }

export interface Fumigation { nextAt: string | null; lastAt: string | null; note: string }
export interface Navmi { goal: number; raised: number; note: string }
export interface Access { joinCode: string; residentsOnly: boolean; hrepEmails: string[]; hsrEmails: string[]; permanentHreps: string[] }

export interface Ledger {
  promises: PromiseItem[];
  complaints: Complaint[];
  twings: TWing[];
  notices: Notice[];
  vending: VendingItem[];
  wishlist: WishlistItem[];
  gear: Gear[];
  fumigation: Fumigation;
  navmi: Navmi;
  pumpOut: boolean;
  /** Slot -> last upload time, for floor plans that have an uploaded picture. */
  maps: Partial<Record<MapSlot, string>>;
  /** Names, rooms and phone numbers. Null unless the viewer is a resident. */
  private: { exchange: ExchangeItem[]; lostFound: LostFound[]; contacts: Contact[]; reps: Rep[]; loans: Loan[] } | null;
  /** Null unless the viewer is an HRep. */
  access: Access | null;
}

export interface StateResponse { me: Me | null; ledger: Ledger | null }
