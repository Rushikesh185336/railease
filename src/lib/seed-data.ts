import generatedData from "./generated-rail-data.json";
import type {
  BerthType,
  ClassCode,
  FareRule,
  QuotaCode,
  Seat,
  Station,
  Train,
  TrainCoach,
} from "./types";

/**
 * Stations and train schedules imported from public CC0 datameet/railways (~2016)
 * via scripts/import-datameet.mjs (see src/lib/generated-rail-data.json).
 * Seat layouts, availability, and fares are generated for demo purposes only.
 */

export const FARE_RULES: Record<ClassCode, FareRule> = {
  "2S": {
    classCode: "2S",
    className: "Second Sitting",
    shortDesc: "Reserved non-AC bench seating",
    baseFare: 35,
    ratePerKm: 0.45,
    minFare: 70,
    reservationFee: 15,
    isChairCar: true,
  },
  CC: {
    classCode: "CC",
    className: "AC Chair Car",
    shortDesc: "Air-conditioned reclining seats",
    baseFare: 140,
    ratePerKm: 1.35,
    minFare: 290,
    reservationFee: 40,
    isChairCar: true,
  },
  SL: {
    classCode: "SL",
    className: "Sleeper",
    shortDesc: "Non-AC sleeper berths (3-tier)",
    baseFare: 90,
    ratePerKm: 0.65,
    minFare: 160,
    reservationFee: 20,
    isChairCar: false,
  },
  "3A": {
    classCode: "3A",
    className: "AC 3 Tier",
    shortDesc: "AC sleeper berths with linen",
    baseFare: 220,
    ratePerKm: 1.85,
    minFare: 480,
    reservationFee: 40,
    isChairCar: false,
  },
  "2A": {
    classCode: "2A",
    className: "AC 2 Tier",
    shortDesc: "Spacious AC 2-tier with curtains",
    baseFare: 340,
    ratePerKm: 2.55,
    minFare: 720,
    reservationFee: 50,
    isChairCar: false,
  },
  "1A": {
    classCode: "1A",
    className: "AC First Class",
    shortDesc: "Private lockable AC cabins",
    baseFare: 550,
    ratePerKm: 4.1,
    minFare: 1200,
    reservationFee: 60,
    isChairCar: false,
  },
};

export const CLASS_ORDER: ClassCode[] = ["2S", "CC", "SL", "3A", "2A", "1A"];

export function computeFarePerSeat(
  classCode: ClassCode,
  distanceKm: number,
  quota: QuotaCode = "GN"
): number {
  const rule = FARE_RULES[classCode];
  let raw = Math.max(rule.minFare, rule.baseFare + distanceKm * rule.ratePerKm);
  if (quota === "SS") {
    raw = raw * 0.8; // Demo 20% Senior Citizen discount
  }
  return Math.round(raw + rule.reservationFee);
}

export const STATIONS: Station[] = generatedData.stations as unknown as Station[];

export const STATION_MAP: Record<string, Station> = Object.fromEntries(
  STATIONS.map((s) => [s.code, s])
);

export const TRAINS: Train[] = (generatedData.trains as unknown as Train[]).map((t) =>
  t.id === "tr-12128" && t.coachTemplates.some((c) => c.classCode === "CC")
    ? { ...t, demoWaitlistClass: "CC" as ClassCode }
    : t
);

export const POPULAR_ROUTES = [
  { from: "PUNE", to: "CSTM", label: "Pune → Mumbai", note: "192 km · 5 sample trains" },
  { from: "CSTM", to: "PUNE", label: "Mumbai → Pune", note: "192 km · 5 sample trains" },
  { from: "PUNE", to: "NZM", label: "Pune → Delhi", note: "1520 km · AC Duronto (+1d)" },
  { from: "BCT", to: "NDLS", label: "Mumbai → Delhi", note: "1384 km · Rajdhani (+1d)" },
  { from: "BCT", to: "ADI", label: "Mumbai → Ahmedabad", note: "491 km · Gujarat Mail (+1d)" },
  { from: "DEE", to: "JP", label: "Delhi → Jaipur", note: "303 km · SF Special" },
];

const SLEEPER_BAY: BerthType[] = ["LB", "MB", "UB", "LB", "MB", "UB", "SL", "SU"];
const AC2_BAY: BerthType[] = ["LB", "UB", "LB", "UB", "SL", "SU"];
const AC1_BAY: BerthType[] = ["LB", "UB", "LB", "UB"];
const CHAIR_ROW: BerthType[] = ["WS", "MS", "AS", "AS", "MS", "WS"];

export function getBerthForSeat(classCode: ClassCode, seatNumber: number): BerthType {
  const idx = seatNumber - 1;
  switch (classCode) {
    case "2S":
    case "CC":
      return CHAIR_ROW[idx % CHAIR_ROW.length];
    case "SL":
    case "3A":
      return SLEEPER_BAY[idx % SLEEPER_BAY.length];
    case "2A":
      return AC2_BAY[idx % AC2_BAY.length];
    case "1A":
      return AC1_BAY[idx % AC1_BAY.length];
  }
}

export function buildCoachesForTrain(train: Train): Array<{ coach: TrainCoach; seats: Seat[] }> {
  return train.coachTemplates.map((tpl, idx) => {
    const coachId = `${train.id}-${tpl.coachCode}`;
    const coach: TrainCoach = {
      id: coachId,
      trainId: train.id,
      coachCode: tpl.coachCode,
      classCode: tpl.classCode,
      coachOrder: idx + 1,
    };
    const seats: Seat[] = Array.from({ length: tpl.seatCount }, (_, sIdx) => {
      const seatNumber = sIdx + 1;
      return {
        id: `${coachId}-S${seatNumber}`,
        coachId,
        coachCode: tpl.coachCode,
        seatNumber,
        berthType: getBerthForSeat(tpl.classCode, seatNumber),
      };
    });
    return { coach, seats };
  });
}

export const TRAIN_MAP: Record<string, Train> = Object.fromEntries(
  TRAINS.map((t) => [t.id, t])
);

/** Deterministic pseudo-availability so demo screens look realistic right away */
export function getBaselineOccupiedSeatIds(
  train: Train,
  classCode: ClassCode
): Array<{ seatId: string; fromStopOrder: number; toStopOrder: number }> {
  const lastStopOrder = train.stops[train.stops.length - 1].stopOrder;
  const coaches = buildCoachesForTrain(train).filter((c) => c.coach.classCode === classCode);
  const occupied: Array<{ seatId: string; fromStopOrder: number; toStopOrder: number }> = [];

  for (const { coach, seats } of coaches) {
    seats.forEach((seat, idx) => {
      const hash = (train.trainNumber.charCodeAt(4) + idx * 7 + coach.coachOrder * 13) % 11;
      if (train.demoWaitlistClass === classCode && idx < seats.length) {
        occupied.push({ seatId: seat.id, fromStopOrder: 0, toStopOrder: lastStopOrder });
      } else if (hash === 0 || hash === 3) {
        occupied.push({ seatId: seat.id, fromStopOrder: 0, toStopOrder: lastStopOrder });
      } else if (hash === 5 && lastStopOrder >= 3) {
        // Demonstrate half-open segment sharing! Occupied only on first leg [0, 1)
        occupied.push({ seatId: seat.id, fromStopOrder: 0, toStopOrder: 1 });
      } else if (hash === 8 && lastStopOrder >= 4) {
        // Occupied only on last leg [last-1, last)
        occupied.push({
          seatId: seat.id,
          fromStopOrder: lastStopOrder - 1,
          toStopOrder: lastStopOrder,
        });
      }
    });
  }

  return occupied;
}
