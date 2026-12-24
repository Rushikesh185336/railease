export type ClassCode = "2S" | "CC" | "SL" | "3A" | "2A" | "1A";

export type QuotaCode = "GN" | "SS";

export type BerthType = "LB" | "MB" | "UB" | "SL" | "SU" | "WS" | "MS" | "AS";

export type BerthPref = "NP" | "LB" | "MB" | "UB" | "SL" | "SU" | "WS";

export type Gender = "F" | "M" | "O";

export type BookingStatus = "held" | "confirmed" | "cancelled" | "expired" | "failed";

export type AllocationStatus = "held" | "confirmed" | "released";

export interface Station {
  code: string;
  name: string;
  city: string;
  state: string;
  aliases: string[];
}

export interface FareRule {
  classCode: ClassCode;
  className: string;
  shortDesc: string;
  baseFare: number;
  ratePerKm: number;
  minFare: number;
  reservationFee: number;
  isChairCar: boolean;
}

export interface TrainStop {
  stationCode: string;
  stopOrder: number;
  arrivalTime: string | null; // HH:MM IST
  departureTime: string | null; // HH:MM IST
  dayOffset: number; // 0 = departure day, 1 = next day, 2 = day after
  distanceKm: number;
  platform: string;
}

export interface TrainCoach {
  id: string;
  trainId: string;
  coachCode: string;
  classCode: ClassCode;
  coachOrder: number;
}

export interface Seat {
  id: string;
  coachId: string;
  coachCode: string;
  seatNumber: number;
  berthType: BerthType;
}

export interface Train {
  id: string;
  trainNumber: string;
  name: string;
  trainType: "Superfast" | "Express" | "Intercity" | "Premium Sample";
  runsOnDays: number[]; // 0=Sun..6=Sat
  stops: TrainStop[];
  coachTemplates: Array<{ coachCode: string; classCode: ClassCode; seatCount: number }>;
  isSample: true;
  /** Optional demo waitlist flag on a single train for plain-language UX illustration */
  demoWaitlistClass?: ClassCode;
}

export interface ClassAvailabilitySummary {
  classCode: ClassCode;
  className: string;
  totalSeats: number;
  availableSeats: number;
  farePerSeat: number;
  status: "available" | "few" | "sold_out" | "demo_wl";
  demoWaitlistNumber?: number;
}

export interface TrainSearchResult {
  train: Train;
  fromStop: TrainStop;
  toStop: TrainStop;
  fromStation: Station;
  toStation: Station;
  serviceDate: string;
  arrivalDate: string;
  durationMinutes: number;
  distanceKm: number;
  classes: ClassAvailabilitySummary[];
}

export interface SeatAvailability {
  seat: Seat;
  state: "available" | "held" | "booked";
  /** True when the seat is booked/held on a NON-overlapping leg of the same train run */
  sharedOtherLeg: boolean;
  heldByCurrentUser: boolean;
}

export interface CoachView {
  coach: TrainCoach;
  seats: SeatAvailability[];
  availableCount: number;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  isDemo?: boolean;
}

export interface SavedPassenger {
  id: string;
  userId: string;
  fullName: string;
  age: number;
  gender: Gender;
  berthPref: BerthPref;
}

export interface PassengerEntry {
  seatId: string;
  coachCode: string;
  seatNumber: number;
  berthType: BerthType;
  fullName: string;
  age: number;
  gender: Gender;
  berthPref: BerthPref;
}

export interface SeatAllocation {
  id: string;
  bookingId: string;
  trainId: string;
  serviceDate: string;
  seatId: string;
  /** Half-open interval [fromStopOrder, toStopOrder) */
  fromStopOrder: number;
  toStopOrder: number;
  status: AllocationStatus;
}

export interface Booking {
  id: string;
  userId: string;
  trainId: string;
  trainNumber: string;
  trainName: string;
  serviceDate: string;
  arrivalDate: string;
  fromStationCode: string;
  toStationCode: string;
  fromStopOrder: number;
  toStopOrder: number;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  distanceKm: number;
  classCode: ClassCode;
  quota: QuotaCode;
  pnr: string | null;
  status: BookingStatus;
  seatCount: number;
  seatIds: string[];
  seatLabels: string[]; // e.g. ["C1-12 (WS)"]
  farePerSeat: number;
  totalFare: number;
  passengers: PassengerEntry[];
  holdExpiresAt: string | null; // ISO UTC
  confirmedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PnrStatusResult {
  pnr: string;
  status: BookingStatus;
  trainNumber: string;
  trainName: string;
  serviceDate: string;
  arrivalDate: string;
  fromStationCode: string;
  fromCity: string;
  toStationCode: string;
  toCity: string;
  departureTime: string;
  arrivalTime: string;
  classCode: ClassCode;
  quota: QuotaCode;
  seatCount: number;
  totalFare: number;
  seats: string[];
}

export interface BookingSelectionDraft {
  trainId: string;
  serviceDate: string;
  fromCode: string;
  toCode: string;
  classCode: ClassCode;
  quota: QuotaCode;
  seatIds: string[];
}

export interface PassengerDraft {
  fullName: string;
  age: string;
  gender: Gender;
  berthPref: BerthPref;
}

export type RepoErrorCode =
  | "AUTH_REQUIRED"
  | "INVALID_CREDENTIALS"
  | "EMAIL_EXISTS"
  | "INVALID_ROUTE"
  | "INVALID_SEAT_COUNT"
  | "SEAT_UNAVAILABLE"
  | "HOLD_EXPIRED"
  | "NOT_FOUND"
  | "CANNOT_CANCEL"
  | "PNR_NOT_FOUND";

export type RepoResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: RepoErrorCode; message: string };

