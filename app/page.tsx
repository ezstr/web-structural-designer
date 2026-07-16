"use client";

import { ChangeEvent, PointerEvent, useMemo, useRef, useState } from "react";

type Point = { x: number; y: number };
type Segment = Point & { x2: number; y2: number };
type Tool = "select" | "beam" | "wall" | "column";
type Member =
  | { id: string; type: "column"; x: number; y: number }
  | { id: string; type: "beam" | "wall"; x: number; y: number; x2: number; y2: number };

const demoLines: Segment[] = [
  { x: 80, y: 75, x2: 860, y2: 75 }, { x: 860, y: 75, x2: 860, y2: 570 },
  { x: 860, y: 570, x2: 80, y2: 570 }, { x: 80, y: 570, x2: 80, y2: 75 },
  { x: 310, y: 75, x2: 310, y2: 570 }, { x: 570, y: 75, x2: 570, y2: 570 },
  { x: 80, y: 250, x2: 860, y2: 250 }, { x: 80, y: 405, x2: 860, y2: 405 },
  { x: 325, y: 90, x2: 555, y2: 90 }, { x: 325, y: 90, x2: 325, y2: 235 },
  { x: 555, y: 90, x2: 555, y2: 235 }, { x: 325, y: 235, x2: 555, y2: 235 },
];

const initialMembers: Member[] = [
  { id: "b1", type: "beam", x: 120, y: 250, x2: 820, y2: 250 },
  { id: "b2", type: "beam", x: 310, y: 115, x2: 310, y2: 530 },
  { id: "w1", type: "wall", x: 570, y: 100, x2: 570, y2: 225 },
  { id: "c1", type: "column", x: 310, y: 250 }, { id: "c2", type: "column", x: 570, y: 250 },
  { id: "c3", type: "column", x: 310, y: 405 }, { id: "c4", type: "column", x: 570, y: 405 },
];

function parseDxf(source: string): Segment[] {
  const rows = source.replace(/\r/g, "").split("\n");
  const pairs: Array<[string, string]> = [];
  for (let i = 0; i + 1 < rows.length; i += 2) pairs.push([rows[i].trim(), rows[i + 1].trim()]);
  const segments: Segment[] = [];
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i][0] !== "0") continue;
    const entity = pairs[i][1].toUpperCase();
    let end = i + 1;
    while (end < pairs.length && pairs[end][0] !== "0") end++;
    const fields = pairs.slice(i + 1, end);
    const values = (code: string) => fields.filter(([key]) => key === code).map(([, value]) => Number(value));
    if (entity === "LINE") {
      const [x] = values("10"), [y] = values("20"), [x2] = values("11"), [y2] = values("21");
      if ([x, y, x2, y2].every(Number.isFinite)) segments.push({ x, y: -y, x2, y2: -y2 });
    }
    if (entity === "LWPOLYLINE") {
      const xs = values("10"), ys = values("20");
      for (let p = 0; p < Math.min(xs.length, ys.length) - 1; p++) segments.push({ x: xs[p], y: -ys[p], x2: xs[p + 1], y2: -ys[p + 1] });
    }
    i = end - 1;
  }
  return segments;
}

function bounds(lines: Segment[]) {
  const all = lines.flatMap((line) => [{ x: line.x, y: line.y }, { x: line.x2, y: line.y2 }]);
  if (!all.length) return { minX: 0, minY: 0, width: 1000, height: 650 };
  const minX = Math.min(...all.map((p) => p.x)); const minY = Math.min(...all.map((p) => p.y));
  const maxX = Math.max(...all.map((p) => p.x)); const maxY = Math.max(...all.map((p) => p.y));
  const pad = Math.max(maxX - minX, maxY - minY) * 0.08 || 80;
  return { minX: minX - pad, minY: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
}

export default function Home() {
  const [lines, setLines] = useState<Segment[]>(demoLines);
  const [fileName, setFileName] = useState("sample-plan.dxf");
  const [members, setMembers] = useState<Member[]>(initialMembers);
  const [tool, setTool] = useState<Tool>("select");
  const [pending, setPending] = useState<Point | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [notice, setNotice] = useState("샘플 평면도를 불러왔습니다. DXF 파일을 올려 실제 도면으로 교체하세요.");
  const svgRef = useRef<SVGSVGElement>(null);
  const frame = useMemo(() => bounds(lines), [lines]);
  const active = members.find((member) => member.id === selected);

  const toPoint = (event: PointerEvent<SVGSVGElement>): Point => {
    const svg = svgRef.current!; const pt = svg.createSVGPoint();
    pt.x = event.clientX; pt.y = event.clientY;
    const result = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: Math.round(result.x), y: Math.round(result.y) };
  };

  const addAt = (point: Point) => {
    if (tool === "select") { setSelected(null); return; }
    if (tool === "column") {
      const id = `c-${Date.now()}`;
      setMembers((old) => [...old, { id, type: "column", ...point }]); setSelected(id); setNotice("기둥을 배치했습니다."); return;
    }
    if (!pending) { setPending(point); setNotice("끝점을 클릭해 부재를 완성하세요."); return; }
    const id = `${tool[0]}-${Date.now()}`;
    setMembers((old) => [...old, { id, type: tool, ...pending, x2: point.x, y2: point.y }]);
    setPending(null); setSelected(id); setNotice(`${tool === "beam" ? "보" : "벽"}을 추가했습니다.`);
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    const parsed = parseDxf(await file.text());
    if (!parsed.length) { setNotice("LINE 또는 LWPOLYLINE 객체를 찾지 못했습니다. ASCII DXF 파일인지 확인하세요."); return; }
    setLines(parsed); setFileName(file.name); setMembers([]); setSelected(null); setPending(null);
    setNotice(`${parsed.length}개의 DXF 선을 불러왔습니다. 이제 구조 부재를 배치하세요.`);
  };

  const deleteSelected = () => {
    if (!selected) return; setMembers((old) => old.filter((member) => member.id !== selected)); setSelected(null); setNotice("선택한 부재를 삭제했습니다.");
  };

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">SP</span><div><strong>StructPlan</strong><small>DXF 기반 구조평면 편집기</small></div></div>
      <div className="file-pill"><span className="pulse" />{fileName}</div>
      <label className="import-button">DXF 불러오기<input type="file" accept=".dxf" onChange={onFile} /></label>
    </header>
    <section className="workspace">
      <aside className="sidebar">
        <p className="eyebrow">도구</p>
        <div className="tools">
          {([ ["select", "↖", "선택"], ["beam", "━", "보"], ["column", "■", "기둥"], ["wall", "▌", "벽"] ] as const).map(([key, icon, label]) =>
            <button key={key} className={tool === key ? "tool active" : "tool"} onClick={() => { setTool(key); setPending(null); setNotice(`${label} 도구를 선택했습니다.`); }}><span>{icon}</span>{label}</button>
          )}
        </div>
        <div className="divider" />
        <p className="eyebrow">레이어</p>
        <div className="layers"><span><i className="layer cad" />DXF 배경</span><b>{lines.length}</b><span><i className="layer beam" />보</span><b>{members.filter((m) => m.type === "beam").length}</b><span><i className="layer column" />기둥</span><b>{members.filter((m) => m.type === "column").length}</b><span><i className="layer wall" />벽</span><b>{members.filter((m) => m.type === "wall").length}</b></div>
        <div className="sidebar-note"><strong>작업 방법</strong><p>도구를 선택하고 도면을 클릭하세요. 보와 벽은 시작점과 끝점을 차례로 클릭합니다.</p></div>
      </aside>
      <section className="canvas-panel">
        <div className="canvas-head"><div><span className="status-dot" />편집 가능</div><div className="hint">{pending ? "끝점을 선택하세요" : "클릭하여 배치"}</div></div>
        <div className="drawing-wrap">
          <svg ref={svgRef} viewBox={`${frame.minX} ${frame.minY} ${frame.width} ${frame.height}`} onPointerDown={(event) => { if (event.target === event.currentTarget) addAt(toPoint(event)); }} aria-label="구조평면 편집 캔버스">
            <defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M 25 0 L 0 0 0 25" fill="none" stroke="#d9e1e7" strokeWidth="0.7" /></pattern></defs>
            <rect x={frame.minX} y={frame.minY} width={frame.width} height={frame.height} fill="url(#grid)" />
            <g className="dxf-lines">{lines.map((line, index) => <line key={index} x1={line.x} y1={line.y} x2={line.x2} y2={line.y2} />)}</g>
            {pending && <circle className="pending" cx={pending.x} cy={pending.y} r="8" />}
            <g className="members">{members.map((member) => member.type === "column"
              ? <rect key={member.id} className={`member column ${selected === member.id ? "selected" : ""}`} x={member.x - 12} y={member.y - 12} width="24" height="24" onPointerDown={(event) => { event.stopPropagation(); setSelected(member.id); setTool("select"); }} />
              : <line key={member.id} className={`member ${member.type} ${selected === member.id ? "selected" : ""}`} x1={member.x} y1={member.y} x2={member.x2} y2={member.y2} onPointerDown={(event) => { event.stopPropagation(); setSelected(member.id); setTool("select"); }} />
            )}</g>
            <text x={frame.minX + 20} y={frame.minY + 35} className="drawing-label">STRUCTURAL PLAN · 1F</text>
          </svg>
        </div>
        <div className="notice"><span>●</span>{notice}</div>
      </section>
      <aside className="inspector">
        <p className="eyebrow">속성</p>
        {active ? <><div className="member-type">{active.type === "beam" ? "보" : active.type === "wall" ? "벽" : "기둥"}</div><dl><div><dt>ID</dt><dd>{active.id}</dd></div><div><dt>좌표</dt><dd>{active.x}, {active.y}</dd></div>{active.type !== "column" && <div><dt>끝점</dt><dd>{active.x2}, {active.y2}</dd></div>}</dl><button className="delete" onClick={deleteSelected}>선택 부재 삭제</button></> : <div className="empty-state"><span>＋</span><p>도면의 부재를 선택하면<br />여기에 속성이 표시됩니다.</p></div>}
        <div className="summary"><p>구조 부재</p><strong>{members.length}</strong><span>개 배치됨</span></div>
      </aside>
    </section>
  </main>;
}
