/**
 * RailEase — datameet/railways CC0 importer
 *
 * Reads the large raw files from ./archive/ (NOT committed to Git):
 *   - archive/stations.json
 *   - archive/trains.json
 *   - archive/schedules.json
 *
 * Extracts ~25–35 real intercity trains across key corridors and writes:
 *   - src/lib/generated-rail-data.json  (compact JSON for Local Demo Mode)
 *   - supabase/004_seed.sql             (matching SQL seed for Supabase Free)
 *
 * Usage (Node 18+):
 *   node scripts/import-datameet.mjs
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ARCHIVE_DIR = path.join(ROOT, "archive");
const OUT_JSON = path.join(ROOT, "src", "lib", "generated-rail-data.json");
const OUT_SQL = path.join(ROOT, "supabase", "004_seed.sql");

// Corridors to sample (supports 2016 codes like CSTM, BCT, YPR alongside NDLS/PUNE/ADI/JP)
const CORRIDORS = [
  { name: "Pune -> Mumbai", from: ["PUNE"], to: ["CSTM", "BCT", "LTT", "BDTS", "DR", "DDR"], limit: 5 },
  { name: "Mumbai -> Pune", from: ["CSTM", "BCT", "LTT", "BDTS", "DR", "DDR"], to: ["PUNE"], limit: 5 },
  { name: "Pune -> Delhi", from: ["PUNE"], to: ["NDLS", "NZM", "DLI", "DEE", "ANVT"], limit: 3 },
  { name: "Delhi -> Pune", from: ["NDLS", "NZM", "DLI", "DEE", "ANVT"], to: ["PUNE"], limit: 3 },
  { name: "Mumbai -> Delhi", from: ["CSTM", "BCT", "LTT", "BDTS"], to: ["NDLS", "NZM", "DLI"], limit: 3 },
  { name: "Delhi -> Mumbai", from: ["NDLS", "NZM", "DLI"], to: ["CSTM", "BCT", "LTT", "BDTS"], limit: 3 },
  { name: "Mumbai -> Ahmedabad", from: ["CSTM", "BCT", "BDTS", "DDR"], to: ["ADI"], limit: 2 },
  { name: "Ahmedabad -> Mumbai", from: ["ADI"], to: ["CSTM", "BCT", "BDTS", "DDR"], limit: 2 },
  { name: "Pune -> Bengaluru", from: ["PUNE"], to: ["SBC", "YPR"], limit: 2 },
  { name: "Bengaluru -> Pune", from: ["SBC", "YPR"], to: ["PUNE"], limit: 2 },
  { name: "Delhi -> Jaipur", from: ["NDLS", "NZM", "DLI", "DEE"], to: ["JP"], limit: 2 },
  { name: "Jaipur -> Delhi", from: ["JP"], to: ["NDLS", "NZM", "DLI", "DEE"], limit: 2 },
];

const KEEP_IMPORTANT_STOPS = new Set([
  "PUNE", "LNL", "KJT", "KYN", "TNA", "DR", "DDR", "CSTM", "BCT", "LTT", "BDTS",
  "NK", "BSL", "ET", "BPL", "JHS", "GWL", "AGC", "MTJ", "NDLS", "NZM", "DLI",
  "ST", "BRC", "ADI", "RTM", "KOTA", "JP", "SUR", "MRJ", "BGM", "UBL", "YPR", "SBC",
]);

const KNOWN_ALIASES = {
  CSTM: ["mumbai", "csmt", "cstm", "vt", "bombay"],
  BCT: ["mumbai", "mmct", "mumbai central", "bombay"],
  LTT: ["mumbai", "kurla", "bombay"],
  BDTS: ["mumbai", "bandra", "bombay"],
  DR: ["mumbai", "dadar", "bombay"],
  DDR: ["mumbai", "dadar", "bombay"],
  PUNE: ["poona", "pune"],
  LNL: ["lonavla", "lonavala"],
  NDLS: ["delhi", "new delhi"],
  NZM: ["delhi", "nizamuddin"],
  DLI: ["delhi", "old delhi"],
  ADI: ["amdavad", "ahmedabad"],
  BRC: ["baroda", "vadodara"],
  SBC: ["bangalore", "bengaluru"],
  YPR: ["bangalore", "bengaluru", "yesvantpur"],
  SUR: ["sholapur", "solapur"],
  JHS: ["jhansi"],
  JP: ["jaipur"],
};

const KNOWN_CITIES = {
  CSTM: "Mumbai",
  BCT: "Mumbai",
  LTT: "Mumbai",
  BDTS: "Mumbai",
  DR: "Mumbai",
  DDR: "Mumbai",
  TNA: "Thane",
  NDLS: "Delhi",
  NZM: "Delhi",
  DLI: "Delhi",
  DEE: "Delhi",
  ANVT: "Delhi",
  SBC: "Bengaluru",
  YPR: "Bengaluru",
  PUNE: "Pune",
  ADI: "Ahmedabad",
  JP: "Jaipur",
  BRC: "Vadodara",
  ST: "Surat",
  LNL: "Lonavala",
  KJT: "Karjat",
  KYN: "Kalyan",
  SUR: "Solapur",
};

const ACRONYMS = new Set(["CST", "CSTM", "LTT", "KSR", "JN", "RD", "SF", "AC", "BG", "MG", "T", "H", "VT"]);
const SKIP_TYPES = new Set(["Pass", "DEMU", "MEMU", "EMU", "MMTS", "Toy"]);

function toTitleCase(input) {
  if (!input) return "";
  return input
    .trim()
    .split(/\s+/)
    .map((word) => {
      const upper = word.toUpperCase();
      if (ACRONYMS.has(upper)) return upper === "JN" ? "Jn" : upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function cleanTime(val) {
  if (!val || val === "None" || typeof val !== "string") return null;
  const parts = val.trim().split(":");
  if (parts.length < 2) return null;
  const hh = String(Number(parts[0])).padStart(2, "0");
  const mm = String(Number(parts[1])).padStart(2, "0");
  return `${hh}:${mm}`;
}

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function haversineKm(a, b) {
  if (!a || !b) return 0;
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLng = toRad(b[0] - a[0]);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * s2 * s2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function mapTrainType(rawType) {
  const t = String(rawType || "").toUpperCase();
  if (t.includes("RAJ") || t.includes("SHTB") || t.includes("DRNT")) return "Premium Sample";
  if (t.includes("SF")) return "Superfast";
  if (t.includes("INT")) return "Intercity";
  return "Express";
}

function buildCoachTemplates(props) {
  const templates = [];
  if (props.chair_car) {
    templates.push({ coachCode: "D1", classCode: "2S", seatCount: 30 });
    templates.push({ coachCode: "C1", classCode: "CC", seatCount: 24 });
    templates.push({ coachCode: "C2", classCode: "CC", seatCount: 24 });
  }
  if (props.sleeper) {
    templates.push({ coachCode: "S1", classCode: "SL", seatCount: 32 });
    templates.push({ coachCode: "S2", classCode: "SL", seatCount: 32 });
  }
  if (props.third_ac) {
    templates.push({ coachCode: "B1", classCode: "3A", seatCount: 24 });
  }
  if (props.second_ac) {
    templates.push({ coachCode: "A1", classCode: "2A", seatCount: 16 });
  }
  if (props.first_ac) {
    templates.push({ coachCode: "H1", classCode: "1A", seatCount: 12 });
  }
  if (templates.length === 0) {
    // Fallback if 2016 metadata had blank class flags
    templates.push({ coachCode: "S1", classCode: "SL", seatCount: 32 });
    templates.push({ coachCode: "B1", classCode: "3A", seatCount: 24 });
  }
  return templates;
}

function sqlEscape(str) {
  return String(str ?? "").replace(/'/g, "''");
}

function main() {
  for (const name of ["stations.json", "trains.json", "schedules.json"]) {
    const p = path.join(ARCHIVE_DIR, name);
    if (!fs.existsSync(p)) {
      console.error(`Missing ${p}. Put stations.json, trains.json, and schedules.json inside ./archive/.`);
      process.exit(1);
    }
  }

  console.log("Reading stations.json...");
  const stationsRaw = JSON.parse(fs.readFileSync(path.join(ARCHIVE_DIR, "stations.json"), "utf8"));
  const stationMeta = new Map();

  for (const feat of stationsRaw.features || []) {
    const p = feat?.properties;
    if (!p?.code) continue;
    const code = String(p.code).trim().toUpperCase();
    const coords =
      Array.isArray(feat?.geometry?.coordinates) && feat.geometry.coordinates.length === 2
        ? feat.geometry.coordinates
        : null;
    const name = toTitleCase(p.name || code);
    const cityFromAddr = p.address ? String(p.address).split(",")[0].trim() : "";
    const city =
      KNOWN_CITIES[code] ||
      (cityFromAddr && cityFromAddr.length <= 24 ? cityFromAddr : name.replace(/\b(Jn|Cant|Cantt|Term|Terminus|City|Central|Cntl)\b/gi, "").trim() || name);

    stationMeta.set(code, {
      code,
      name,
      city,
      state: p.state ? String(p.state).trim() : "India",
      aliases: KNOWN_ALIASES[code] || [],
      coords,
    });
  }

  console.log(`Loaded ${stationMeta.size} stations.`);

  console.log("Reading trains.json...");
  const trainsRaw = JSON.parse(fs.readFileSync(path.join(ARCHIVE_DIR, "trains.json"), "utf8"));
  const trainByNumber = new Map();

  for (const feat of trainsRaw.features || []) {
    const p = feat?.properties;
    if (!p?.number || !p?.from_station_code || !p?.to_station_code) continue;
    const number = String(p.number).trim();
    if (number.includes("-")) continue; // skip slip coaches
    if (SKIP_TYPES.has(p.type)) continue; // skip unreserved/suburban trains
    trainByNumber.set(number, p);
  }

  console.log(`Loaded ${trainByNumber.size} reservable train candidates.`);

  console.log("Reading schedules.json (this may take a second)...");
  const schedulesRaw = JSON.parse(fs.readFileSync(path.join(ARCHIVE_DIR, "schedules.json"), "utf8"));
  const stopsByTrain = new Map();

  for (const row of schedulesRaw) {
    const num = String(row?.train_number || "").trim();
    if (!trainByNumber.has(num)) continue;
    const arr = cleanTime(row.arrival);
    const dep = cleanTime(row.departure);
    if ((!arr && !dep) || row.day == null || !row.station_code) continue;

    if (!stopsByTrain.has(num)) stopsByTrain.set(num, []);
    stopsByTrain.get(num).push({
      stationCode: String(row.station_code).trim().toUpperCase(),
      stationName: toTitleCase(row.station_name || row.station_code),
      arrivalTime: arr,
      departureTime: dep,
      day: Number(row.day),
    });
  }

  function cleanAndOrderStops(rawStops, targetDistanceKm) {
    const minDay = Math.min(...rawStops.map((s) => s.day));
    const sorted = [...rawStops].sort((a, b) => {
      if (a.day !== b.day) return a.day - b.day;
      const aMin = timeToMinutes(a.arrivalTime || a.departureTime);
      const bMin = timeToMinutes(b.arrivalTime || b.departureTime);
      return aMin - bMin;
    });

    // Deduplicate station codes (unique constraint in Supabase schema)
    const seen = new Set();
    const deduped = [];
    for (const st of sorted) {
      if (seen.has(st.stationCode)) continue;
      seen.add(st.stationCode);
      deduped.push(st);
    }

    if (deduped.length < 2) return [];

    // Trim excessive intermediate halts while ALWAYS preserving origin, dest, and key junctions
    let kept = deduped;
    if (deduped.length > 16) {
      kept = deduped.filter((s, idx) => {
        if (idx === 0 || idx === deduped.length - 1) return true;
        if (KEEP_IMPORTANT_STOPS.has(s.stationCode)) return true;
        return idx % Math.ceil(deduped.length / 12) === 0;
      });
    }

    // Compute approximate haversine cumulative distance and scale to real train distance
    const cumRaw = [0];
    for (let i = 1; i < kept.length; i++) {
      const prevCoords = stationMeta.get(kept[i - 1].stationCode)?.coords || null;
      const currCoords = stationMeta.get(kept[i].stationCode)?.coords || null;
      const leg = prevCoords && currCoords ? haversineKm(prevCoords, currCoords) : 0;
      cumRaw.push(cumRaw[i - 1] + (leg > 0 ? leg : 35));
    }
    const rawTotal = cumRaw[cumRaw.length - 1] || 1;
    const realTotal = Number(targetDistanceKm) > 0 ? Number(targetDistanceKm) : Math.round(rawTotal * 1.18);

    return kept.map((st, idx) => {
      const scaled = idx === 0 ? 0 : Math.max(idx, Math.round((cumRaw[idx] / rawTotal) * realTotal));
      return {
        stationCode: st.stationCode,
        stopOrder: idx,
        arrivalTime: idx === 0 ? null : st.arrivalTime || st.departureTime,
        departureTime: idx === kept.length - 1 ? null : st.departureTime || st.arrivalTime,
        dayOffset: Math.max(0, st.day - minDay),
        distanceKm: idx === kept.length - 1 ? Math.max(scaled, Math.round(realTotal)) : scaled,
        platform: String(1 + (idx % 6)),
      };
    });
  }

  // Pick trains matching each corridor
  const selectedTrains = [];
  const usedTrainNumbers = new Set();
  const usedStationCodes = new Set();

  for (const corridor of CORRIDORS) {
    const matches = [];
    for (const [num, props] of trainByNumber.entries()) {
      if (usedTrainNumbers.has(num)) continue;
      const fromCode = String(props.from_station_code).toUpperCase();
      const toCode = String(props.to_station_code).toUpperCase();
      if (!corridor.from.includes(fromCode) || !corridor.to.includes(toCode)) continue;

      const rawStops = stopsByTrain.get(num);
      if (!rawStops || rawStops.length < 2) continue;

      const classScore =
        (props.chair_car ? 1 : 0) +
        (props.sleeper ? 1 : 0) +
        (props.third_ac ? 1 : 0) +
        (props.second_ac ? 1 : 0) +
        (props.first_ac ? 1 : 0);

      matches.push({ num, props, rawStops, classScore });
    }

    // Prefer trains with more reservable classes and realistic timetable entries
    matches.sort((a, b) => b.classScore - a.classScore || a.rawStops.length - b.rawStops.length);

    let added = 0;
    for (const m of matches) {
      if (added >= corridor.limit) break;
      const stops = cleanAndOrderStops(m.rawStops, m.props.distance);
      if (stops.length < 2) continue;

      // Ensure monotonic distances
      for (let i = 1; i < stops.length; i++) {
        if (stops[i].distanceKm <= stops[i - 1].distanceKm) {
          stops[i].distanceKm = stops[i - 1].distanceKm + 5;
        }
      }

      const trainObj = {
        id: `tr-${m.num}`,
        trainNumber: m.num,
        name: toTitleCase(m.props.name || `Train ${m.num}`),
        trainType: mapTrainType(m.props.type),
        runsOnDays: [0, 1, 2, 3, 4, 5, 6],
        stops,
        coachTemplates: buildCoachTemplates(m.props),
        isSample: true,
      };

      selectedTrains.push(trainObj);
      usedTrainNumbers.add(m.num);
      stops.forEach((s) => usedStationCodes.add(s.stationCode));
      added += 1;
    }

    console.log(`  ${corridor.name}: picked ${added} train(s)`);
  }

  const stationsOut = Array.from(usedStationCodes)
    .map((code) => {
      const m = stationMeta.get(code);
      if (!m) {
        return { code, name: code, city: code, state: "India", aliases: [] };
      }
      return {
        code: m.code,
        name: m.name,
        city: m.city,
        state: m.state,
        aliases: m.aliases,
      };
    })
    .sort((a, b) => a.city.localeCompare(b.city) || a.code.localeCompare(b.code));

  const payload = {
    source: "datameet/railways (CC0, ~2016 sample timetables)",
    generatedAt: new Date().toISOString(),
    stations: stationsOut,
    trains: selectedTrains,
  };

  fs.writeFileSync(OUT_JSON, JSON.stringify(payload, null, 2), "utf8");
  console.log(`\nWrote ${OUT_JSON} (${stationsOut.length} stations, ${selectedTrains.length} trains).`);

  // Write matching supabase/004_seed.sql
  const sqlLines = [
    "-- RailEase — 004_seed.sql (generated by scripts/import-datameet.mjs)",
    "-- Source: datameet/railways (CC0, ~2016 sample timetables). Fares & seats are demo-generated.",
    "",
    "insert into fare_rules (class_code, class_name, base_fare, rate_per_km, min_fare, reservation_fee) values",
    "  ('2S', 'Second Sitting', 35, 0.45, 70, 15),",
    "  ('CC', 'AC Chair Car', 140, 1.35, 290, 40),",
    "  ('SL', 'Sleeper', 90, 0.65, 160, 20),",
    "  ('3A', 'AC 3 Tier', 220, 1.85, 480, 40),",
    "  ('2A', 'AC 2 Tier', 340, 2.55, 720, 50),",
    "  ('1A', 'AC First Class', 550, 4.10, 1200, 60)",
    "on conflict (class_code) do nothing;",
    "",
    "insert into stations (code, name, city, state, aliases) values",
    ...stationsOut.map((s, idx) => {
      const aliasArr =
        s.aliases.length > 0
          ? `array[${s.aliases.map((a) => `'${sqlEscape(a)}'`).join(", ")}]`
          : "array[]::text[]";
      const suffix = idx === stationsOut.length - 1 ? "\non conflict (code) do nothing;" : ",";
      return `  ('${sqlEscape(s.code)}', '${sqlEscape(s.name)}', '${sqlEscape(s.city)}', '${sqlEscape(s.state)}', ${aliasArr})${suffix}`;
    }),
    "",
  ];

  for (const t of selectedTrains) {
    sqlLines.push(`-- ${t.trainNumber} ${t.name}`);
    sqlLines.push("do $$");
    sqlLines.push("declare v_train_id uuid; v_coach_id uuid; v_i int;");
    sqlLines.push("begin");
    sqlLines.push(
      `  insert into trains (train_number, name, train_type, is_sample) values ('${sqlEscape(t.trainNumber)}', '${sqlEscape(t.name)}', '${sqlEscape(t.trainType)}', true) on conflict (train_number) do update set name = excluded.name returning id into v_train_id;`
    );
    sqlLines.push(
      "  insert into stops (train_id, station_code, stop_order, arrival_time, departure_time, day_offset, distance_km, platform) values"
    );
    t.stops.forEach((s, idx) => {
      const arrVal = s.arrivalTime ? `'${s.arrivalTime}'` : "null";
      const depVal = s.departureTime ? `'${s.departureTime}'` : "null";
      const end = idx === t.stops.length - 1 ? "\n  on conflict (train_id, stop_order) do nothing;" : ",";
      sqlLines.push(
        `    (v_train_id, '${sqlEscape(s.stationCode)}', ${s.stopOrder}, ${arrVal}, ${depVal}, ${s.dayOffset}, ${s.distanceKm}, '${sqlEscape(s.platform)}')${end}`
      );
    });
    t.coachTemplates.forEach((c, cIdx) => {
      const berthArr =
        c.classCode === "2S" || c.classCode === "CC"
          ? "array['WS','MS','AS','AS','MS','WS']"
          : c.classCode === "2A"
          ? "array['LB','UB','LB','UB','SL','SU']"
          : c.classCode === "1A"
          ? "array['LB','UB','LB','UB']"
          : "array['LB','MB','UB','LB','MB','UB','SL','SU']";
      sqlLines.push(
        `  insert into coaches (train_id, coach_code, class_code, coach_order) values (v_train_id, '${sqlEscape(c.coachCode)}', '${c.classCode}', ${cIdx + 1}) on conflict (train_id, coach_code) do update set coach_order = excluded.coach_order returning id into v_coach_id;`
      );
      sqlLines.push(`  for v_i in 1..${c.seatCount} loop`);
      sqlLines.push(
        `    insert into seats (coach_id, seat_number, berth_type) values (v_coach_id, v_i, (${berthArr})[1 + ((v_i - 1) % array_length(${berthArr}, 1))]) on conflict (coach_id, seat_number) do nothing;`
      );
      sqlLines.push("  end loop;");
    });
    sqlLines.push("end $$;");
    sqlLines.push("");
  }

  fs.writeFileSync(OUT_SQL, sqlLines.join("\n"), "utf8");
  console.log(`Wrote ${OUT_SQL}.`);
}

main();

