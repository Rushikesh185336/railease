import {
  buildCoachesForTrain,
  CLASS_ORDER,
  computeFarePerSeat,
  FARE_RULES,
  getBaselineOccupiedSeatIds,
  STATION_MAP,
  STATIONS,
  TRAIN_MAP,
  TRAINS,
} from "./seed-data";
import type {
  Booking,
  BookingSelectionDraft,
  ClassAvailabilitySummary,
  ClassCode,
  CoachView,
  PassengerDraft,
  PassengerEntry,
  PnrStatusResult,
  QuotaCode,
  RepoResult,
  SavedPassenger,
  Seat,
  SeatAllocation,
  SeatAvailability,
  Station,
  TrainSearchResult,
  User,
} from "./types";
import {
  addDays,
  computeDurationMinutes,
  DEMO_SAMPLE_PNR,
  DEMO_USER_EMAIL,
  DEMO_USER_PASS,
  generateDemoPnr,
  getTodayIST,
  halfOpenRangesOverlap,
} from "./utils";

interface StoredAccount {
  id: string;
  email: string;
  password: string; // Local demo only — NEVER store plaintext in production
  fullName: string;
  isDemo?: boolean;
}

interface LocalDbState {
  version: number;
  accounts: StoredAccount[];
  bookings: Booking[];
  allocations: SeatAllocation[];
  savedPassengers: SavedPassenger[];
}

const STORAGE_KEY = "railease_local_db_v1";
const SESSION_KEY = "railease_session_user_id_v1";
const SELECTION_KEY = "railease_selection_draft_v1";
const PASSENGER_DRAFT_KEY = "railease_passenger_drafts_v1";
const SYNC_CHANNEL = "railease_sync_v1";
const HOLD_DURATION_MS = 10 * 60 * 1000; // 10 minutes
const DEMO_USER_ID = "user-demo-reviewer";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function createInitialState(): LocalDbState {
  const today = getTodayIST();
  const sampleDate = addDays(today, 2);
  const sampleTrain = TRAIN_MAP["tr-12124"] || TRAINS[0];
  const fromStop = sampleTrain.stops[0];
  const toStop = sampleTrain.stops[sampleTrain.stops.length - 1];
  const sampleCoach =
    buildCoachesForTrain(sampleTrain).find((c) => c.coach.classCode === "CC") ||
    buildCoachesForTrain(sampleTrain)[0];
  const occupiedIds = new Set(
    getBaselineOccupiedSeatIds(sampleTrain, sampleCoach.coach.classCode).map((o) => o.seatId)
  );
  const freeSeats = sampleCoach.seats.filter((s) => !occupiedIds.has(s.id));
  const s1 = freeSeats[0] || sampleCoach.seats[0];
  const s2 = freeSeats[1] || sampleCoach.seats[1];
  const distanceKm = Math.max(1, toStop.distanceKm - fromStop.distanceKm);
  const fareEach = computeFarePerSeat(sampleCoach.coach.classCode, distanceKm, "GN");
  const depTime = fromStop.departureTime || "07:15";
  const arrTime = toStop.arrivalTime || "10:25";
  const arrivalDate = addDays(sampleDate, toStop.dayOffset - fromStop.dayOffset);
  const sampleBookingId = "bk-demo-confirmed-1";

  const sampleBooking: Booking = {
    id: sampleBookingId,
    userId: DEMO_USER_ID,
    trainId: sampleTrain.id,
    trainNumber: sampleTrain.trainNumber,
    trainName: sampleTrain.name,
    serviceDate: sampleDate,
    arrivalDate,
    fromStationCode: fromStop.stationCode,
    toStationCode: toStop.stationCode,
    fromStopOrder: fromStop.stopOrder,
    toStopOrder: toStop.stopOrder,
    departureTime: depTime,
    arrivalTime: arrTime,
    durationMinutes: computeDurationMinutes(depTime, fromStop.dayOffset, arrTime, toStop.dayOffset),
    distanceKm,
    classCode: sampleCoach.coach.classCode,
    quota: "GN",
    pnr: DEMO_SAMPLE_PNR,
    status: "confirmed",
    seatCount: 2,
    seatIds: [s1.id, s2.id],
    seatLabels: [`${s1.coachCode}-${s1.seatNumber} (${s1.berthType})`, `${s2.coachCode}-${s2.seatNumber} (${s2.berthType})`],
    farePerSeat: fareEach,
    totalFare: fareEach * 2,
    passengers: [
      {
        seatId: s1.id,
        coachCode: s1.coachCode,
        seatNumber: s1.seatNumber,
        berthType: s1.berthType,
        fullName: "Aarav Kulkarni",
        age: 29,
        gender: "M",
        berthPref: "WS",
      },
      {
        seatId: s2.id,
        coachCode: s2.coachCode,
        seatNumber: s2.seatNumber,
        berthType: s2.berthType,
        fullName: "Meera Deshmukh",
        age: 27,
        gender: "F",
        berthPref: "NP",
      },
    ],
    holdExpiresAt: null,
    confirmedAt: new Date().toISOString(),
    cancelledAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    version: 1,
    accounts: [
      {
        id: DEMO_USER_ID,
        email: DEMO_USER_EMAIL,
        password: DEMO_USER_PASS,
        fullName: "Rishi (Demo Reviewer)",
        isDemo: true,
      },
    ],
    bookings: [sampleBooking],
    allocations: [
      {
        id: "alloc-demo-1",
        bookingId: sampleBookingId,
        trainId: sampleTrain.id,
        serviceDate: sampleDate,
        seatId: s1.id,
        fromStopOrder: fromStop.stopOrder,
        toStopOrder: toStop.stopOrder,
        status: "confirmed",
      },
      {
        id: "alloc-demo-2",
        bookingId: sampleBookingId,
        trainId: sampleTrain.id,
        serviceDate: sampleDate,
        seatId: s2.id,
        fromStopOrder: fromStop.stopOrder,
        toStopOrder: toStop.stopOrder,
        status: "confirmed",
      },
    ],
    savedPassengers: [
      {
        id: "sp-demo-1",
        userId: DEMO_USER_ID,
        fullName: "Aarav Kulkarni",
        age: 29,
        gender: "M",
        berthPref: "WS",
      },
      {
        id: "sp-demo-2",
        userId: DEMO_USER_ID,
        fullName: "Meera Deshmukh",
        age: 27,
        gender: "F",
        berthPref: "LB",
      },
      {
        id: "sp-demo-3",
        userId: DEMO_USER_ID,
        fullName: "Sunita Joshi",
        age: 62,
        gender: "F",
        berthPref: "LB",
      },
    ],
  };
}

function readDb(): LocalDbState {
  if (!isBrowser()) return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as LocalDbState;
  } catch {
    return createInitialState();
  }
}

function notifyTabs(): void {
  if (!isBrowser()) return;
  try {
    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: "db-updated", at: Date.now() });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel failures
  }
}

function writeDb(state: LocalDbState): void {
  if (!isBrowser()) return;
  state.version += 1;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  notifyTabs();
}

/** Release expired holds atomically inside any state mutation/query */
function releaseExpiredHoldsInState(state: LocalDbState): boolean {
  const now = Date.now();
  let changed = false;
  const expiredIds = new Set<string>();

  for (const bk of state.bookings) {
    if (bk.status === "held" && bk.holdExpiresAt && new Date(bk.holdExpiresAt).getTime() <= now) {
      bk.status = "expired";
      bk.holdExpiresAt = null;
      bk.updatedAt = new Date().toISOString();
      expiredIds.add(bk.id);
      changed = true;
    }
  }

  if (expiredIds.size > 0) {
    for (const al of state.allocations) {
      if (expiredIds.has(al.bookingId) && al.status === "held") {
        al.status = "released";
        changed = true;
      }
    }
  }

  return changed;
}

function getSeatLookup(trainId: string): Map<string, Seat> {
  const train = TRAIN_MAP[trainId];
  const map = new Map<string, Seat>();
  if (!train) return map;
  for (const { seats } of buildCoachesForTrain(train)) {
    for (const seat of seats) map.set(seat.id, seat);
  }
  return map;
}

function getActiveAllocations(
  state: LocalDbState,
  trainId: string,
  serviceDate: string
): Array<{ seatId: string; fromStopOrder: number; toStopOrder: number; status: "held" | "confirmed"; bookingId: string; userId?: string }> {
  const train = TRAIN_MAP[trainId];
  if (!train) return [];

  const bookingUserMap = new Map<string, string>();
  for (const b of state.bookings) bookingUserMap.set(b.id, b.userId);

  const list: Array<{
    seatId: string;
    fromStopOrder: number;
    toStopOrder: number;
    status: "held" | "confirmed";
    bookingId: string;
    userId?: string;
  }> = [];

  // Baseline deterministic demo allocations
  for (const tpl of train.coachTemplates) {
    const base = getBaselineOccupiedSeatIds(train, tpl.classCode);
    for (const occ of base) {
      list.push({
        seatId: occ.seatId,
        fromStopOrder: occ.fromStopOrder,
        toStopOrder: occ.toStopOrder,
        status: "confirmed",
        bookingId: "baseline-demo",
      });
    }
  }

  // Real user/demo allocations persisted in local DB
  for (const al of state.allocations) {
    if (al.trainId === trainId && al.serviceDate === serviceDate && (al.status === "held" || al.status === "confirmed")) {
      list.push({
        seatId: al.seatId,
        fromStopOrder: al.fromStopOrder,
        toStopOrder: al.toStopOrder,
        status: al.status,
        bookingId: al.bookingId,
        userId: bookingUserMap.get(al.bookingId),
      });
    }
  }

  return list;
}

function toPublicUser(acc: StoredAccount): User {
  return { id: acc.id, email: acc.email, fullName: acc.fullName, isDemo: acc.isDemo };
}

export const bookingRepo = {
  syncChannelName: SYNC_CHANNEL,

  // ===== Stations =====
  searchStations(query: string): Station[] {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Top stations first
      const preferred = ["PUNE", "CSTM", "BCT", "NDLS", "NZM", "ADI", "JP", "LNL"];
      return preferred.map((c) => STATION_MAP[c]).filter(Boolean);
    }
    return STATIONS.filter((st) => {
      const hay = [st.code, st.name, st.city, st.state, ...st.aliases].join(" ").toLowerCase();
      return hay.includes(q);
    }).slice(0, 8);
  },

  getStation(code: string): Station | undefined {
    return STATION_MAP[code.toUpperCase()];
  },

  // ===== Search & Availability =====
  searchTrains(params: {
    fromCode: string;
    toCode: string;
    serviceDate: string;
    quota?: QuotaCode;
  }): TrainSearchResult[] {
    const fromCode = params.fromCode.toUpperCase();
    const toCode = params.toCode.toUpperCase();
    const quota: QuotaCode = params.quota || "GN";
    const fromStation = STATION_MAP[fromCode];
    const toStation = STATION_MAP[toCode];
    if (!fromStation || !toStation || fromCode === toCode) return [];

    const state = readDb();
    if (releaseExpiredHoldsInState(state)) writeDb(state);

    const results: TrainSearchResult[] = [];

    for (const train of TRAINS) {
      const fromStop = train.stops.find((s) => s.stationCode === fromCode);
      const toStop = train.stops.find((s) => s.stationCode === toCode);
      if (!fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder) continue;
      if (!fromStop.departureTime || !toStop.arrivalTime) continue;

      const distanceKm = Math.max(1, toStop.distanceKm - fromStop.distanceKm);
      const durationMinutes = computeDurationMinutes(
        fromStop.departureTime,
        fromStop.dayOffset,
        toStop.arrivalTime,
        toStop.dayOffset
      );
      const arrivalDate = addDays(params.serviceDate, toStop.dayOffset - fromStop.dayOffset);
      const coaches = buildCoachesForTrain(train);
      const activeAllocs = getActiveAllocations(state, train.id, params.serviceDate);

      // Group seats by classCode
      const classSet = new Set<ClassCode>(train.coachTemplates.map((t) => t.classCode));
      const classes: ClassAvailabilitySummary[] = CLASS_ORDER.filter((c) => classSet.has(c)).map(
        (classCode) => {
          const classSeats = coaches
            .filter((c) => c.coach.classCode === classCode)
            .flatMap((c) => c.seats);
          const totalSeats = classSeats.length;
          let availableSeats = 0;

          for (const seat of classSeats) {
            const blocked = activeAllocs.some(
              (al) =>
                al.seatId === seat.id &&
                halfOpenRangesOverlap(
                  fromStop.stopOrder,
                  toStop.stopOrder,
                  al.fromStopOrder,
                  al.toStopOrder
                )
            );
            if (!blocked) availableSeats += 1;
          }

          let status: ClassAvailabilitySummary["status"] = "available";
          let demoWaitlistNumber: number | undefined;
          if (availableSeats === 0 && train.demoWaitlistClass === classCode) {
            status = "demo_wl";
            demoWaitlistNumber = 4;
          } else if (availableSeats === 0) {
            status = "sold_out";
          } else if (availableSeats <= Math.max(5, Math.floor(totalSeats * 0.25))) {
            status = "few";
          }

          return {
            classCode,
            className: FARE_RULES[classCode].className,
            totalSeats,
            availableSeats,
            farePerSeat: computeFarePerSeat(classCode, distanceKm, quota),
            status,
            demoWaitlistNumber,
          };
        }
      );

      results.push({
        train,
        fromStop,
        toStop,
        fromStation,
        toStation,
        serviceDate: params.serviceDate,
        arrivalDate,
        durationMinutes,
        distanceKm,
        classes,
      });
    }

    return results.sort((a, b) => a.fromStop.departureTime!.localeCompare(b.fromStop.departureTime!));
  },

  getCoachViews(params: {
    trainId: string;
    classCode: ClassCode;
    fromCode: string;
    toCode: string;
    serviceDate: string;
    currentUserId?: string;
  }): CoachView[] {
    const train = TRAIN_MAP[params.trainId];
    if (!train) return [];

    const fromStop = train.stops.find((s) => s.stationCode === params.fromCode.toUpperCase());
    const toStop = train.stops.find((s) => s.stationCode === params.toCode.toUpperCase());
    if (!fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder) return [];

    const state = readDb();
    if (releaseExpiredHoldsInState(state)) writeDb(state);

    const activeAllocs = getActiveAllocations(state, train.id, params.serviceDate);
    const matchingCoaches = buildCoachesForTrain(train).filter(
      (c) => c.coach.classCode === params.classCode
    );

    return matchingCoaches.map(({ coach, seats }) => {
      let availableCount = 0;
      const seatViews: SeatAvailability[] = seats.map((seat) => {
        const seatAllocs = activeAllocs.filter((al) => al.seatId === seat.id);
        const overlapping = seatAllocs.filter((al) =>
          halfOpenRangesOverlap(
            fromStop.stopOrder,
            toStop.stopOrder,
            al.fromStopOrder,
            al.toStopOrder
          )
        );
        const nonOverlappingExists = seatAllocs.some(
          (al) =>
            !halfOpenRangesOverlap(
              fromStop.stopOrder,
              toStop.stopOrder,
              al.fromStopOrder,
              al.toStopOrder
            )
        );

        let stateLabel: SeatAvailability["state"] = "available";
        let heldByCurrentUser = false;

        if (overlapping.some((al) => al.status === "confirmed")) {
          stateLabel = "booked";
        } else if (overlapping.some((al) => al.status === "held")) {
          stateLabel = "held";
          heldByCurrentUser = Boolean(
            params.currentUserId && overlapping.some((al) => al.userId === params.currentUserId)
          );
        } else {
          availableCount += 1;
        }

        return {
          seat,
          state: stateLabel,
          sharedOtherLeg: stateLabel === "available" && nonOverlappingExists,
          heldByCurrentUser,
        };
      });

      return { coach, seats: seatViews, availableCount };
    });
  },

  // ===== Auth (Local Demo Only) =====
  getCurrentUser(): User | null {
    if (!isBrowser()) return null;
    const uid = window.localStorage.getItem(SESSION_KEY);
    if (!uid) return null;
    const state = readDb();
    const acc = state.accounts.find((a) => a.id === uid);
    return acc ? toPublicUser(acc) : null;
  },

  loginDemoReviewer(): RepoResult<User> {
    return this.login(DEMO_USER_EMAIL, DEMO_USER_PASS);
  },

  login(email: string, password: string): RepoResult<User> {
    const state = readDb();
    const acc = state.accounts.find(
      (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password
    );
    if (!acc) {
      return {
        ok: false,
        error: "INVALID_CREDENTIALS",
        message: "Email or password did not match. Try the 1-click demo reviewer account.",
      };
    }
    if (isBrowser()) {
      window.localStorage.setItem(SESSION_KEY, acc.id);
    }
    return { ok: true, data: toPublicUser(acc) };
  },

  signUp(fullName: string, email: string, password: string): RepoResult<User> {
    const cleanEmail = email.trim().toLowerCase();
    const state = readDb();
    if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return {
        ok: false,
        error: "EMAIL_EXISTS",
        message: "An account with this email already exists. Please sign in instead.",
      };
    }
    const acc: StoredAccount = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      email: cleanEmail,
      password,
      fullName: fullName.trim(),
    };
    state.accounts.push(acc);
    writeDb(state);
    if (isBrowser()) {
      window.localStorage.setItem(SESSION_KEY, acc.id);
    }
    return { ok: true, data: toPublicUser(acc) };
  },

  logout(): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(SESSION_KEY);
  },

  // ===== Atomic 10-min Seat Hold =====
  createSeatHold(params: {
    userId: string;
    trainId: string;
    serviceDate: string;
    fromCode: string;
    toCode: string;
    classCode: ClassCode;
    quota: QuotaCode;
    seatIds: string[];
  }): RepoResult<Booking> {
    if (!params.userId) {
      return { ok: false, error: "AUTH_REQUIRED", message: "Please sign in to hold seats." };
    }
    const uniqueSeatIds = Array.from(new Set(params.seatIds));
    if (uniqueSeatIds.length < 1 || uniqueSeatIds.length > 6) {
      return {
        ok: false,
        error: "INVALID_SEAT_COUNT",
        message: "Please choose between 1 and 6 seats.",
      };
    }

    const train = TRAIN_MAP[params.trainId];
    if (!train) {
      return { ok: false, error: "INVALID_ROUTE", message: "Train not found." };
    }
    const fromStop = train.stops.find((s) => s.stationCode === params.fromCode.toUpperCase());
    const toStop = train.stops.find((s) => s.stationCode === params.toCode.toUpperCase());
    if (!fromStop || !toStop || fromStop.stopOrder >= toStop.stopOrder || !fromStop.departureTime || !toStop.arrivalTime) {
      return { ok: false, error: "INVALID_ROUTE", message: "Invalid station range for this train." };
    }

    const state = readDb();
    releaseExpiredHoldsInState(state);

    const activeAllocs = getActiveAllocations(state, train.id, params.serviceDate);
    for (const seatId of uniqueSeatIds) {
      const conflict = activeAllocs.some(
        (al) =>
          al.seatId === seatId &&
          halfOpenRangesOverlap(
            fromStop.stopOrder,
            toStop.stopOrder,
            al.fromStopOrder,
            al.toStopOrder
          )
      );
      if (conflict) {
        return {
          ok: false,
          error: "SEAT_UNAVAILABLE",
          message: "One or more selected seats were just held or booked. Please pick another seat.",
        };
      }
    }

    const seatLookup = getSeatLookup(train.id);
    const distanceKm = Math.max(1, toStop.distanceKm - fromStop.distanceKm);
    const farePerSeat = computeFarePerSeat(params.classCode, distanceKm, params.quota);
    const nowIso = new Date().toISOString();
    const holdExpiresAt = new Date(Date.now() + HOLD_DURATION_MS).toISOString();
    const bookingId = `bk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const seatLabels = uniqueSeatIds.map((id) => {
      const s = seatLookup.get(id);
      return s ? `${s.coachCode}-${s.seatNumber} (${s.berthType})` : id;
    });

    const booking: Booking = {
      id: bookingId,
      userId: params.userId,
      trainId: train.id,
      trainNumber: train.trainNumber,
      trainName: train.name,
      serviceDate: params.serviceDate,
      arrivalDate: addDays(params.serviceDate, toStop.dayOffset - fromStop.dayOffset),
      fromStationCode: fromStop.stationCode,
      toStationCode: toStop.stationCode,
      fromStopOrder: fromStop.stopOrder,
      toStopOrder: toStop.stopOrder,
      departureTime: fromStop.departureTime,
      arrivalTime: toStop.arrivalTime,
      durationMinutes: computeDurationMinutes(
        fromStop.departureTime,
        fromStop.dayOffset,
        toStop.arrivalTime,
        toStop.dayOffset
      ),
      distanceKm,
      classCode: params.classCode,
      quota: params.quota,
      pnr: null,
      status: "held",
      seatCount: uniqueSeatIds.length,
      seatIds: uniqueSeatIds,
      seatLabels,
      farePerSeat,
      totalFare: farePerSeat * uniqueSeatIds.length,
      passengers: [],
      holdExpiresAt,
      confirmedAt: null,
      cancelledAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.bookings.unshift(booking);
    for (const seatId of uniqueSeatIds) {
      state.allocations.push({
        id: `al-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        bookingId,
        trainId: train.id,
        serviceDate: params.serviceDate,
        seatId,
        fromStopOrder: fromStop.stopOrder,
        toStopOrder: toStop.stopOrder,
        status: "held",
      });
    }

    writeDb(state);
    return { ok: true, data: booking };
  },

  getBooking(bookingId: string, userId: string): RepoResult<Booking> {
    const state = readDb();
    if (releaseExpiredHoldsInState(state)) writeDb(state);
    const bk = state.bookings.find((b) => b.id === bookingId && b.userId === userId);
    if (!bk) {
      return {
        ok: false,
        error: "NOT_FOUND",
        message: "Booking not found or you do not have access to view it.",
      };
    }
    return { ok: true, data: bk };
  },

  // ===== Idempotent Demo Payment Confirmation =====
  confirmBooking(params: {
    bookingId: string;
    userId: string;
    passengers: PassengerDraft[];
  }): RepoResult<Booking> {
    const state = readDb();
    releaseExpiredHoldsInState(state);

    const bk = state.bookings.find((b) => b.id === params.bookingId && b.userId === params.userId);
    if (!bk) {
      return { ok: false, error: "NOT_FOUND", message: "Booking not found." };
    }

    // Idempotency guard against double-clicks
    if (bk.status === "confirmed") {
      return { ok: true, data: bk };
    }

    if (bk.status !== "held" || !bk.holdExpiresAt || new Date(bk.holdExpiresAt).getTime() <= Date.now()) {
      return {
        ok: false,
        error: "HOLD_EXPIRED",
        message: "Your 10-minute seat hold expired. Your passenger details are saved—please pick seats again.",
      };
    }

    const seatLookup = getSeatLookup(bk.trainId);
    const entries: PassengerEntry[] = bk.seatIds.map((seatId, idx) => {
      const s = seatLookup.get(seatId);
      const p = params.passengers[idx];
      return {
        seatId,
        coachCode: s?.coachCode || "",
        seatNumber: s?.seatNumber || idx + 1,
        berthType: s?.berthType || "LB",
        fullName: p.fullName.trim(),
        age: Number(p.age),
        gender: p.gender,
        berthPref: p.berthPref,
      };
    });

    let pnr = generateDemoPnr();
    while (state.bookings.some((x) => x.pnr === pnr)) {
      pnr = generateDemoPnr();
    }

    bk.passengers = entries;
    bk.pnr = pnr;
    bk.status = "confirmed";
    bk.holdExpiresAt = null;
    bk.confirmedAt = new Date().toISOString();
    bk.updatedAt = bk.confirmedAt;

    for (const al of state.allocations) {
      if (al.bookingId === bk.id) al.status = "confirmed";
    }

    writeDb(state);
    return { ok: true, data: bk };
  },

  releaseHeldBooking(params: {
    bookingId: string;
    userId: string;
    reason: "failed" | "expired";
  }): RepoResult<Booking> {
    const state = readDb();
    const bk = state.bookings.find((b) => b.id === params.bookingId && b.userId === params.userId);
    if (!bk) {
      return { ok: false, error: "NOT_FOUND", message: "Booking not found." };
    }
    if (bk.status === "held") {
      bk.status = params.reason;
      bk.holdExpiresAt = null;
      bk.updatedAt = new Date().toISOString();
      for (const al of state.allocations) {
        if (al.bookingId === bk.id && al.status === "held") al.status = "released";
      }
      writeDb(state);
    }
    return { ok: true, data: bk };
  },

  // ===== All-or-Nothing Cancellation =====
  cancelBooking(params: { bookingId: string; userId: string }): RepoResult<Booking> {
    const state = readDb();
    const bk = state.bookings.find((b) => b.id === params.bookingId && b.userId === params.userId);
    if (!bk) {
      return { ok: false, error: "NOT_FOUND", message: "Booking not found." };
    }
    if (bk.status === "cancelled") {
      return { ok: true, data: bk };
    }
    if (bk.status !== "held" && bk.status !== "confirmed") {
      return {
        ok: false,
        error: "CANNOT_CANCEL",
        message: "Only active held or confirmed bookings can be cancelled.",
      };
    }

    bk.status = "cancelled";
    bk.holdExpiresAt = null;
    bk.cancelledAt = new Date().toISOString();
    bk.updatedAt = bk.cancelledAt;

    for (const al of state.allocations) {
      if (al.bookingId === bk.id && (al.status === "held" || al.status === "confirmed")) {
        al.status = "released";
      }
    }

    writeDb(state);
    return { ok: true, data: bk };
  },

  listUserBookings(userId: string): Booking[] {
    const state = readDb();
    if (releaseExpiredHoldsInState(state)) writeDb(state);
    return state.bookings
      .filter((b) => b.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getBookingByPnrForUser(pnr: string, userId: string): Booking | null {
    const state = readDb();
    const clean = pnr.trim().toUpperCase();
    return state.bookings.find((b) => b.pnr?.toUpperCase() === clean && b.userId === userId) || null;
  },

  // ===== Public Non-PII PNR Lookup =====
  getPnrStatus(pnr: string): RepoResult<PnrStatusResult> {
    const state = readDb();
    const clean = pnr.trim().toUpperCase();
    const bk = state.bookings.find((b) => b.pnr?.toUpperCase() === clean);
    if (!bk || !bk.pnr) {
      return {
        ok: false,
        error: "PNR_NOT_FOUND",
        message: `No demo booking found for PNR "${clean}". Try ${DEMO_SAMPLE_PNR}.`,
      };
    }

    return {
      ok: true,
      data: {
        pnr: bk.pnr,
        status: bk.status,
        trainNumber: bk.trainNumber,
        trainName: bk.trainName,
        serviceDate: bk.serviceDate,
        arrivalDate: bk.arrivalDate,
        fromStationCode: bk.fromStationCode,
        fromCity: STATION_MAP[bk.fromStationCode]?.city || bk.fromStationCode,
        toStationCode: bk.toStationCode,
        toCity: STATION_MAP[bk.toStationCode]?.city || bk.toStationCode,
        departureTime: bk.departureTime,
        arrivalTime: bk.arrivalTime,
        classCode: bk.classCode,
        quota: bk.quota,
        seatCount: bk.seatCount,
        totalFare: bk.totalFare,
        seats: bk.seatLabels,
      },
    };
  },

  // ===== Saved Passengers =====
  listSavedPassengers(userId: string): SavedPassenger[] {
    const state = readDb();
    return state.savedPassengers.filter((sp) => sp.userId === userId);
  },

  addSavedPassenger(
    userId: string,
    draft: Omit<SavedPassenger, "id" | "userId">
  ): SavedPassenger {
    const state = readDb();
    const sp: SavedPassenger = {
      id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      fullName: draft.fullName.trim(),
      age: draft.age,
      gender: draft.gender,
      berthPref: draft.berthPref,
    };
    state.savedPassengers.push(sp);
    writeDb(state);
    return sp;
  },

  deleteSavedPassenger(userId: string, id: string): void {
    const state = readDb();
    state.savedPassengers = state.savedPassengers.filter(
      (sp) => !(sp.id === id && sp.userId === userId)
    );
    writeDb(state);
  },

  // ===== Draft Persistence (survives login redirects, errors & hold expiry) =====
  saveSelectionDraft(draft: BookingSelectionDraft | null): void {
    if (!isBrowser()) return;
    if (!draft) {
      window.sessionStorage.removeItem(SELECTION_KEY);
      return;
    }
    window.sessionStorage.setItem(SELECTION_KEY, JSON.stringify(draft));
  },

  loadSelectionDraft(): BookingSelectionDraft | null {
    if (!isBrowser()) return null;
    try {
      const raw = window.sessionStorage.getItem(SELECTION_KEY);
      return raw ? (JSON.parse(raw) as BookingSelectionDraft) : null;
    } catch {
      return null;
    }
  },

  savePassengerDrafts(drafts: PassengerDraft[]): void {
    if (!isBrowser()) return;
    window.sessionStorage.setItem(PASSENGER_DRAFT_KEY, JSON.stringify(drafts));
  },

  loadPassengerDrafts(): PassengerDraft[] | null {
    if (!isBrowser()) return null;
    try {
      const raw = window.sessionStorage.getItem(PASSENGER_DRAFT_KEY);
      return raw ? (JSON.parse(raw) as PassengerDraft[]) : null;
    } catch {
      return null;
    }
  },

  clearPassengerDrafts(): void {
    if (!isBrowser()) return;
    window.sessionStorage.removeItem(PASSENGER_DRAFT_KEY);
  },
};
