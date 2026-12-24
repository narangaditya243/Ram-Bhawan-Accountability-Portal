import './floorplan.css';

interface Props {
  floor: 'gf' | 'ff';
  /** Upper-case code of the highlighted room or washroom. */
  active: string;
  showTLabels: boolean;
  onSelect: (code: string) => void;
}

export function FloorPlan({ floor, active, showTLabels, onSelect }: Props) {
  const isGF = floor === 'gf';
  const [tFrontL, tFrontR, tRight, tBack, tMid, tLeft] = isGF
    ? ['T-1', 'T-2', 'T-3', 'T-4', 'T-5', 'T-6']
    : ['T-7', 'T-8', 'T-9', 'T-10', 'T-11', 'T-12'];
  const lit = (code: string) => (active === code ? 'rm-cell-active' : '');

  // Rooms are written with ground-floor numbers; the first floor is the same plan plus 2000.
  const cell = (ground: number, width = 32) => {
    const code = String(isGF ? ground : ground + 2000);
    const blocked = isGF && (ground === 1111 || ground === 1112) ? 'rm-cell-blocked' : '';
    return (
      <button key={code} type="button" aria-pressed={active === code} onClick={() => onSelect(code)}
        className={`rm-cell ${ground < 2000 ? 'rm-cell-ss' : 'rm-cell-ds'} ${blocked} ${lit(code)}`} style={{ width, height: 20 }}>
        {code}
      </button>
    );
  };
  const row = (rooms: number[], width?: number) => <div style={{ display: 'flex' }}>{rooms.map((n) => cell(n, width))}</div>;
  const column = (rooms: number[]) => rooms.map((n) => cell(n));
  const pairs = (left: number[], right: number[]) =>
    left.map((n, i) => <div key={n} style={{ display: 'flex' }}>{cell(n)}{cell(right[i])}</div>);

  const washroom = (id: string, width: number, height: number) => (
    <button type="button" aria-label={`Washroom ${id}`} onClick={() => onSelect(id)} className={`rm-cell rm-cell-wr ${lit(id)}`} style={{ width, height }}>
      WR{showTLabels && <span className="rm-t-tag">{id}</span>}
    </button>
  );
  const water = <div className="rm-cell rm-cell-water" style={{ width: 32, height: 22 }}>Water</div>;
  const quadrangle = (code: string, label: string, margin?: string) => (
    <button type="button" onClick={() => onSelect(code)} className="border border-[#222] text-center py-5 font-bold text-sm hover:bg-paper" style={{ width: 155, margin }}>{label}</button>
  );
  const tableCell = { border: '1px solid #333', padding: '2px 6px' };

  return (
    <div className="rm-blueprint-frame">
      <div className="rm-blueprint-inner">
        {/* Top back wing rows */}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 96px', alignItems: 'center' }}>
          <div style={{ display: 'flex' }}>
            {[2113, 2114, 2115, 2117, 2119, 2121, 2123, 2125, 2127, 2128, 2129].map((n) => cell(n, 30))}
            {isGF && (
              <button type="button" aria-label={`Washroom ${tBack}`} onClick={() => onSelect(tBack)} className={`rm-cell rm-cell-wr ${lit(tBack)}`} style={{ width: 30, height: 20 }}>
                {showTLabels && <span className="rm-t-tag" style={{ position: 'static' }}>{tBack}</span>}
              </button>
            )}
          </div>
          {row([2130, 2131, 2132, 2133, 2135, 2137, 2139, 2141, 2142, 2143], 30)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 156px 10px 152px' }}>
          {row([2116, 2118, 2120, 2122, 2124, 2126], 30)}
          {row([1189, 2134, 2136, 2138, 2140, 1190], 30)}
        </div>

        {/* Middle columns, QT-1, centre spine, QT-2, right wing */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'stretch' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {column([2112, 2111, 2110, 2109, 2108])}
            {water}
            {column([2107, 2106, 2105, 2104, 2103, 2102, 2101])}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 34 }}>
            {column([1188, 1187, 1186, 1185, 1184])}
            {washroom(tLeft, 32, 62)}
            {column([1183, 1182, 1181, 1180, 1179])}
          </div>

          <div style={{ flex: 1, padding: '6px 26px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ background: '#F7CFD4', border: '1px solid #333', padding: '8px 18px', fontSize: 12, fontWeight: 500 }}>{isGF ? 'Ground Floor' : 'First Floor'}</div>
              {!isGF && showTLabels && (
                <button type="button" onClick={() => onSelect(tBack)} className={`rm-cell rm-cell-wr ${lit(tBack)}`} style={{ padding: '3px 8px' }}>Back WR · {tBack}</button>
              )}
            </div>
            {isGF ? (
              <>
                {quadrangle('QT-1', 'QT – 1', '4px auto')}
                <div style={{ display: 'flex', alignItems: 'flex-start', fontSize: 11, marginTop: 4 }}>
                  <table style={{ borderCollapse: 'collapse', background: '#fff' }}>
                    <tbody>
                      {[['1111', 'Chowki Room'], ['1112', 'Store'], ['2101', 'Office']].map(([code, use]) => (
                        <tr key={code}><td style={tableCell}>{code}</td><td style={{ ...tableCell, padding: '2px 8px' }}>{use}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  <div style={{ border: '1px solid #333', borderLeft: 0, padding: '12px 10px', textAlign: 'center', lineHeight: 1.2 }}>Blocked<br />Rooms</div>
                </div>
              </>
            ) : (
              <table style={{ borderCollapse: 'collapse', fontSize: 11, width: 210, background: '#fff', marginTop: 8 }}>
                <tbody>
                  {[['CR= Common Room'], ['WR=Wash Room'], ['Single SeatedRoom', '#F6AE65'], ['Double SeatedRoom', '#A8DB34'], ['ECR = Electricity Control Room']].map(([text, background]) => (
                    <tr key={text}><td style={{ ...tableCell, background }}>{text}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {pairs([1156, 1157, 1158, 1159, 1160, 1161], [1155, 1154, 1153, 1152, 1151, 1150])}
            <div style={{ display: 'flex' }}>
              {water}
              {washroom(tMid, 32, 22)}
            </div>
            {pairs([1162, 1163, 1164, 1165, 1166, 1167], [1149, 1148, 1147, 1146, 1145, 1144])}
          </div>

          <div style={{ flex: 1, padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
            {isGF ? (
              <>
                {quadrangle('QT-2', 'QT – 2')}
                <div style={{ position: 'relative', width: 54, height: 54, fontSize: 11, fontWeight: 700, color: '#1F5B99' }}>
                  <div style={{ position: 'absolute', left: 22, top: 4, bottom: 10, width: 1.5, background: '#4A77A8' }} />
                  <div style={{ position: 'absolute', top: 24, left: 4, right: 8, height: 1.5, background: '#4A77A8' }} />
                  <span style={{ position: 'absolute', right: -4, top: 16, color: '#111' }}>N</span>
                  <span style={{ position: 'absolute', left: 28, bottom: -4, color: '#111' }}>E</span>
                </div>
              </>
            ) : <div className="font-sans" style={{ fontSize: 11, color: '#666' }}>Open courtyard view above QT-2</div>}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', marginRight: 34 }}>
            {column([1123, 1124, 1125, 1126, 1127])}
            {washroom(tRight, 32, 62)}
            {column([1128, 1129, 1130, 1131, 1132])}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {column([2144, 2145, 2146, 2147, 2148, 2149])}
            {water}
            {column([2150, 2151, 2152, 2153, 2154, 2155])}
          </div>
        </div>

        {/* Bottom entrance front corridor */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'stretch', marginTop: 4, paddingBottom: 6 }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {row([1178, 1177, 1176, 1175, 1174])}
            {row([1101, 1102, 1103, 1104, 1105])}
          </div>
          {washroom(tFrontL, 34, 40)}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {row([1173, 1172, 1171, 1170, 1169, 1168])}
            {row([1106, 1107, 1108, 1109, 1110, 1111])}
          </div>

          <button type="button" onClick={() => onSelect(isGF ? 'GF CR' : 'FF CR')} className="flex flex-col items-center justify-between px-2 py-0.5 text-center" style={{ width: 68, background: '#fff' }}>
            <span style={{ fontSize: 11, fontWeight: 600, alignSelf: 'flex-start' }}>CR</span>
            <span style={{ fontSize: 10, fontWeight: 700, color: '#B22222', letterSpacing: '0.3px' }}>ENTRANCE</span>
          </button>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {row([1143, 1142, 1141, 1140, 1139, 1138])}
            {row([1112, 1113, 1114, 1115, 1116, 1117])}
          </div>
          {washroom(tFrontR, 34, 40)}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {row([1137, 1136, 1135, 1134, 1133])}
            {row([1118, 1119, 1120, 1121, 1122])}
          </div>
        </div>
      </div>
    </div>
  );
}
