export type Point = { x: number; y: number };
export type Segment = Point & { x2: number; y2: number };

type Pair = [string, string];

function values(fields: Pair[], code: string) {
  return fields.filter(([key]) => key === code).map(([, value]) => Number(value));
}

function connectVertices(xs: number[], ys: number[], closed: boolean) {
  const segments: Segment[] = [];
  const count = Math.min(xs.length, ys.length);
  for (let index = 0; index < count - 1; index++) {
    segments.push({ x: xs[index], y: -ys[index], x2: xs[index + 1], y2: -ys[index + 1] });
  }
  if (closed && count > 2) {
    segments.push({ x: xs[count - 1], y: -ys[count - 1], x2: xs[0], y2: -ys[0] });
  }
  return segments;
}

/** Extract straight LINE, LWPOLYLINE, and classic POLYLINE/VERTEX geometry from ASCII DXF. */
export function parseDxf(source: string): Segment[] {
  const rows = source.replace(/\r/g, "").split("\n");
  const pairs: Pair[] = [];
  for (let index = 0; index + 1 < rows.length; index += 2) pairs.push([rows[index].trim(), rows[index + 1].trim()]);
  const segments: Segment[] = [];

  for (let index = 0; index < pairs.length; index++) {
    if (pairs[index][0] !== "0") continue;
    const entity = pairs[index][1].toUpperCase();
    let end = index + 1;
    while (end < pairs.length && pairs[end][0] !== "0") end++;
    const fields = pairs.slice(index + 1, end);

    if (entity === "LINE") {
      const [x] = values(fields, "10"), [y] = values(fields, "20"), [x2] = values(fields, "11"), [y2] = values(fields, "21");
      if ([x, y, x2, y2].every(Number.isFinite)) segments.push({ x, y: -y, x2, y2: -y2 });
    } else if (entity === "LWPOLYLINE") {
      const flags = values(fields, "70")[0] ?? 0;
      segments.push(...connectVertices(values(fields, "10"), values(fields, "20"), (flags & 1) === 1));
    } else if (entity === "POLYLINE") {
      const flags = values(fields, "70")[0] ?? 0;
      const xs: number[] = [], ys: number[] = [];
      let cursor = end;
      while (cursor < pairs.length && !(pairs[cursor][0] === "0" && pairs[cursor][1].toUpperCase() === "SEQEND")) {
        if (pairs[cursor][0] === "0" && pairs[cursor][1].toUpperCase() === "VERTEX") {
          let vertexEnd = cursor + 1;
          while (vertexEnd < pairs.length && pairs[vertexEnd][0] !== "0") vertexEnd++;
          const vertex = pairs.slice(cursor + 1, vertexEnd);
          const [x] = values(vertex, "10"), [y] = values(vertex, "20");
          if (Number.isFinite(x) && Number.isFinite(y)) { xs.push(x); ys.push(y); }
          cursor = vertexEnd;
        } else cursor++;
      }
      segments.push(...connectVertices(xs, ys, (flags & 1) === 1));
      end = cursor;
    }
    index = end - 1;
  }
  return segments;
}

export function bounds(lines: Segment[]) {
  const all = lines.flatMap((line) => [{ x: line.x, y: line.y }, { x: line.x2, y: line.y2 }]);
  if (!all.length) return { minX: 0, minY: 0, width: 1000, height: 650 };
  const minX = Math.min(...all.map((point) => point.x)); const minY = Math.min(...all.map((point) => point.y));
  const maxX = Math.max(...all.map((point) => point.x)); const maxY = Math.max(...all.map((point) => point.y));
  const pad = Math.max(maxX - minX, maxY - minY) * 0.08 || 80;
  return { minX: minX - pad, minY: minY - pad, width: maxX - minX + pad * 2, height: maxY - minY + pad * 2 };
}
