// Ram Bhawan layout, from Hostel_Layout.pdf page 18.
export interface TWingInfo { id: string; floor: string; wing: string; rooms: string; hasWater: boolean }

export const TWINGS: TWingInfo[] = [
  { id: 'T-1', floor: 'Ground Floor', wing: 'Front-Left (Near 1105/1174)', rooms: '1101–1110, 1168–1178', hasWater: false },
  { id: 'T-2', floor: 'Ground Floor', wing: 'Front-Right (Near 1117/1138)', rooms: '1112–1122, 1133–1143', hasWater: false },
  { id: 'T-3', floor: 'Ground Floor', wing: 'Right Wing (Near 1127/2149)', rooms: '1123–1132, 2144–2155', hasWater: true },
  { id: 'T-4', floor: 'Ground Floor', wing: 'Back Wing (QT-1/QT-2 Rear)', rooms: '2113–2143, 1189–1190', hasWater: false },
  { id: 'T-5', floor: 'Ground Floor', wing: 'Centre Spine (Between QT-1 & QT-2)', rooms: '1144–1167', hasWater: true },
  { id: 'T-6', floor: 'Ground Floor', wing: 'Left Wing (Near 1184/2108)', rooms: '1179–1188, 2101–2112', hasWater: true },
  { id: 'T-7', floor: 'First Floor', wing: 'Front-Left (Near 3105/3174)', rooms: '3101–3111, 3168–3178', hasWater: false },
  { id: 'T-8', floor: 'First Floor', wing: 'Front-Right (Near 3117/3138)', rooms: '3112–3122, 3133–3143', hasWater: false },
  { id: 'T-9', floor: 'First Floor', wing: 'Right Wing (Near 3127/4149)', rooms: '3123–3132, 4144–4155', hasWater: true },
  { id: 'T-10', floor: 'First Floor', wing: 'Back Wing (FF Rear Corridor)', rooms: '4113–4143, 3189–3190', hasWater: false },
  { id: 'T-11', floor: 'First Floor', wing: 'Centre Spine (FF Middle)', rooms: '3144–3167', hasWater: true },
  { id: 'T-12', floor: 'First Floor', wing: 'Left Wing (Near 3184/4108)', rooms: '3179–3188, 4101–4112', hasWater: true }
];

export interface RMLocation { code: string; floor: string; type: string; wing: string; nearestT: string }

/** Understands room numbers, T-1..T-12, QT-1/QT-2 and the common rooms. Null if it is not a place in RM. */
export function parseRMLocation(input: string | null | undefined): RMLocation | null {
  const raw = (input ?? '').trim().toUpperCase();
  if (!raw) return null;

  const t = raw.match(/^T[-\s]?(\d{1,2})$/);
  const twing = t && TWINGS.find((w) => w.id === `T-${Number(t[1])}`);
  if (twing) {
    return { code: twing.id, floor: twing.floor, type: twing.hasWater ? 'Washroom + Water Cooler' : 'Washroom', wing: twing.wing, nearestT: twing.id };
  }

  // Special landmarks
  if (raw === 'QT-1' || raw === 'QT1') return { code: 'QT-1', floor: 'Ground Floor', type: 'Left Quadrangle', wing: 'West / Chowki Side', nearestT: 'T-5 / T-6' };
  if (raw === 'QT-2' || raw === 'QT2') return { code: 'QT-2', floor: 'Ground Floor', type: 'Right Quadrangle', wing: 'East / R-B Mess Side', nearestT: 'T-3 / T-5' };
  if (raw === 'CR' || raw === 'GF CR') return { code: 'GF CR', floor: 'Ground Floor', type: 'Common Room (Foosball + Vending)', wing: 'Main Entrance Centre', nearestT: 'T-1 / T-2' };
  if (raw === 'FF CR') return { code: 'FF CR', floor: 'First Floor', type: 'AC Common Room (Table Tennis)', wing: 'First Floor Centre', nearestT: 'T-7 / T-8' };

  const numMatch = raw.match(/\b(\d{4})\b/);
  if (!numMatch) return null;
  const n = Number(numMatch[1]);

  // Special blocked rooms on GF
  if (n === 1111) return { code: '1111', floor: 'Ground Floor', type: 'Blocked — Chowki Room', wing: 'Main Entrance Left', nearestT: 'T-1' };
  if (n === 1112) return { code: '1112', floor: 'Ground Floor', type: 'Blocked — Store Room', wing: 'Main Entrance Right', nearestT: 'T-2' };
  if (n === 2101) return { code: '2101', floor: 'Ground Floor', type: 'Blocked — Hostel Office', wing: 'Outer Left Wing', nearestT: 'T-6' };

  // Ground Floor Single Seated (1101-1190)
  if (n >= 1101 && n <= 1190) {
    let wing = 'Ground Floor Inner Wing', nearestT = 'T-5';
    if (n <= 1110 || (n >= 1168 && n <= 1178)) { wing = 'Front-Left Corridor'; nearestT = 'T-1'; }
    else if ((n >= 1113 && n <= 1122) || (n >= 1133 && n <= 1143)) { wing = 'Front-Right Corridor'; nearestT = 'T-2'; }
    else if (n >= 1123 && n <= 1132) { wing = 'Inner Right Wing (QT-2)'; nearestT = 'T-3 (Water)'; }
    else if (n >= 1144 && n <= 1167) { wing = 'Centre Spine (QT-1 / QT-2)'; nearestT = 'T-5 (Water)'; }
    else if (n >= 1179 && n <= 1188) { wing = 'Inner Left Wing (QT-1)'; nearestT = 'T-6 (Water)'; }
    else if (n === 1189 || n === 1190) { wing = 'Back Wing (QT-2 Rear)'; nearestT = 'T-4'; }
    return { code: String(n), floor: 'Ground Floor', type: 'Single Seated (SS)', wing, nearestT };
  }

  // Ground Floor Double Seated (2102-2155)
  if (n >= 2102 && n <= 2155) {
    let wing = 'Ground Floor Outer Wing', nearestT = 'T-4';
    if (n <= 2112) { wing = 'Outer Left Wing'; nearestT = 'T-6 (Water)'; }
    else if (n >= 2113 && n <= 2143) { wing = 'Back Wing (Outer Rear)'; nearestT = 'T-4'; }
    else { wing = 'Outer Right Wing'; nearestT = 'T-3 (Water)'; }
    return { code: String(n), floor: 'Ground Floor', type: 'Double Seated (DS)', wing, nearestT };
  }

  // First Floor Single Seated (3101-3190)
  if (n >= 3101 && n <= 3190) {
    let wing = 'First Floor Inner Wing', nearestT = 'T-11';
    if (n <= 3111 || (n >= 3168 && n <= 3178)) { wing = 'FF Front-Left Corridor'; nearestT = 'T-7'; }
    else if ((n >= 3112 && n <= 3122) || (n >= 3133 && n <= 3143)) { wing = 'FF Front-Right Corridor'; nearestT = 'T-8'; }
    else if (n >= 3123 && n <= 3132) { wing = 'FF Inner Right Wing'; nearestT = 'T-9 (Water)'; }
    else if (n >= 3144 && n <= 3167) { wing = 'FF Centre Spine'; nearestT = 'T-11 (Water)'; }
    else if (n >= 3179 && n <= 3188) { wing = 'FF Inner Left Wing'; nearestT = 'T-12 (Water)'; }
    else if (n === 3189 || n === 3190) { wing = 'FF Back Wing'; nearestT = 'T-10'; }
    return { code: String(n), floor: 'First Floor', type: 'Single Seated (SS)', wing, nearestT };
  }

  // First Floor Double Seated (4101-4155)
  if (n >= 4101 && n <= 4155) {
    let wing = 'First Floor Outer Wing', nearestT = 'T-10';
    if (n <= 4112) { wing = 'FF Outer Left Wing'; nearestT = 'T-12 (Water)'; }
    else if (n >= 4113 && n <= 4143) { wing = 'FF Back Wing (Outer Rear)'; nearestT = 'T-10'; }
    else { wing = 'FF Outer Right Wing'; nearestT = 'T-9 (Water)'; }
    return { code: String(n), floor: 'First Floor', type: 'Double Seated (DS)', wing, nearestT };
  }

  return null;
}

const BLOCKED = new Set(['1111', '1112', '2101']);

/** The room code if someone can actually live there, else null. */
export function residentialRoom(input: string): string | null {
  if (!/^\d{4}$/.test(input.trim())) return null;
  const code = parseRMLocation(input)?.code;
  return code && !BLOCKED.has(code) ? code : null;
}
