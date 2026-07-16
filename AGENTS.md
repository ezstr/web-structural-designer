# StructPlan agent guide

- Keep this project focused on a DXF-backed structural-plan editor. It is not a structural safety or code-compliance decision tool.
- Preserve the existing workflow: import DXF, display it as a background, then place/select/delete beams, columns, and walls.
- Keep DXF parsing deterministic and covered by fixtures/tests before adding AI-assisted recognition.
- Support Windows PowerShell as well as macOS/Linux for `npm run dev`, `npm run build`, and `npm test`.
- Do not publish, upload drawings, or connect MIDAS/GitHub/Vercel without explicit user approval.
- Before handing off, run the build and tests; report unsupported DXF entities and known limits plainly.
