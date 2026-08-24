# Milestone 10 — Collection Map, Opportunities, Intelligence & Mapper
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /api/intelligence.js (fixed)
- `safeParseJson()` helper wraps all JSON.parse calls — `.match()` returning null no longer throws
- AI failure returns 200 with empty results + error message (graceful degradation, not 500)
- Context capped: max 150 businesses, max 50 recent searches — prevents context overflow
- `question` sanitised: HTML/dangerous chars stripped, max 500 chars
- `businessId` validated as UUID before DB query
- All three actions (`scan`, `ask`, `business-recommendations`) handle AI failure gracefully
- `ANTHROPIC_API_KEY` server-side only ✅

### ✅ /api/mapper.js (fixed)
- `safeParseJson()` helper — no more null.match() crash
- `requirement` sanitised: HTML stripped, max 2000 chars
- Context capped at 100 businesses
- Empty business result returns valid empty plan (not 400 error)
- Hallucination guard: AI business IDs filtered against `businessMap` — `.find()` fallback with `.filter(Boolean)` ✅
- AI failure returns 200 with empty stages + error message

### ✅ /api/collection-points.js (fixed)
- `type` param validated against `VALID_TYPES` on GET — returns 400 on invalid value
- `status` validated against `VALID_STATUSES` on POST
- `limit` capped at 100, minimum 1
- `lat`/`lng` validated as numbers within correct ranges
- All POST fields length-capped (name 150, location 200, postcode 10, opening_hours 200)
- Materials array: each item trimmed/sliced to 50 chars, max 20 items

### ✅ /api/opportunities.js (fixed)
- `type` param validated on GET — returns 400 on invalid value
- `limit` capped at 50
- `deadline` validated as parseable date
- All POST fields length-capped (title 200, body 5000, source 150, url 500, region 100)

### ✅ /pages/collection-map.js (fixed)
- `loadError` state shown as dismissible error banner — API failures no longer silent
- Type filter added in UI (recycling_centre, retail_dropoff, commercial, specialist)
- Empty state with clear filters button
- Selected point shows full details (name, location, postcode, operator)
- Map note: "Map integration available in a future release" — honest about scope
- `loadPoints()` extracted as named function — re-used by filter changes

### ✅ /pages/mapper.js (fixed)
- Client-side length check: requirement > 2000 chars shows error before API call
- Character counter (shows amber when > 90% of limit)
- `warning` state shown as amber banner when AI returns unexpected format
- Empty stages state shows "No matching businesses" with directory link
- Button disabled when requirement is empty
- Network errors shown in error banner

### ✅ /pages/opportunities.js
- Type filter buttons work correctly ✅
- Deadline "days left" calculation handles past deadlines ✅
- Error state: loadError from non-ok response shown as page message
- No issues found beyond the API fixes above

### ✅ /pages/intelligence.js
- Scan error handled: shown in error banner with dismiss ✅
- Ask question error: shown as answer text "Question failed" ✅
- Both scan and ask results reset correctly on new action

---

## Known Limitations (Frozen Scope)

1. **Collection map has no live map** — displays a list with selected-point detail. Real map integration (Google Maps, Leaflet) is a future feature. UI clearly states this.
2. **Collection points are empty until admin populates** — no seed data. Database table exists; admin POST endpoint available.
3. **Opportunities are empty until admin populates** — same as above.
4. **Intelligence context capped** — at 150 businesses, AI only sees the top 150 by rating. Beyond that, a vector search or chunked approach is needed.
5. **AI JSON parse fallback** — when AI returns unexpected format, results degrade to empty (not error). Warning shown to user.

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| `intelligence.js`: `text.match()[0]` crashes when no JSON returned | `safeParseJson()` — returns null on failure |
| `intelligence.js`: no context size limit | `businesses.limit(150)`, `searches.limit(50)` |
| `intelligence.js`: question not sanitised | `sanitise()` strips HTML/dangerous chars, max 500 |
| `intelligence.js`: businessId not validated | `validateUUID()` check added |
| `intelligence.js`: AI failure returns 500 | Returns 200 with empty results + error message |
| `mapper.js`: same JSON parse crash | `safeParseJson()` added |
| `mapper.js`: requirement not sanitised | `sanitise()` strips HTML, max 2000 chars |
| `mapper.js`: no context size limit | `businesses.limit(100)` |
| `mapper.js`: empty directory returns 400 | Returns 200 with empty plan + helpful summary |
| `mapper.js`: AI failure returns 500 | Returns 200 with empty plan + error message |
| `collection-points.js`: `type` param not validated | `VALID_TYPES` check — 400 on invalid |
| `collection-points.js`: `limit` uncapped | Capped at 100 |
| `collection-points.js`: `lat`/`lng` not validated | Range check added |
| `collection-points.js`: POST fields uncapped | All fields length-capped |
| `opportunities.js`: `type` param not validated | `VALID_TYPES` check — 400 on invalid |
| `opportunities.js`: `limit` uncapped | Capped at 50 |
| `opportunities.js`: `deadline` not validated | `Date.parse()` validation |
| `collection-map.js`: API failure silent | `loadError` state + dismissible banner |
| `collection-map.js`: no type filter in UI | Added type filter buttons |
| `collection-map.js`: no empty state | Added empty state with clear filters |
| `mapper.js`: no client-side length check | 2000 char check before API call |
| `mapper.js`: no char counter | Counter with amber warning at 90% |
| `mapper.js`: no warning state for AI format issues | `warning` banner state added |

---

## Test Scenarios

### Test Collection Point Search End-to-End
1. Go to `/collection-map`
2. ✅ Page loads with "0 collection points" (empty DB) or list if populated
3. Click a material filter (e.g. HDPE)
4. ✅ Points filtered to those with HDPE in materials array
5. Click a type filter (e.g. Recycling Centre)
6. ✅ Points filtered by type
7. Click a point in the list
8. ✅ Detail panel shows name, location, postcode, operator

### Test Collection Point Creation (admin)
1. POST `/api/collection-points` with `x-admin-key` header
2. Body: `{ name:"Greenline Recycling Centre", type:"recycling_centre", location:"Birmingham", materials:["HDPE","PP"], status:"active" }`
3. ✅ 201: point created
4. ✅ Appears in GET results
5. POST with `type: "badtype"`
6. ✅ 400: "type must be one of: recycling_centre, retail_dropoff, commercial, specialist"

### Test Collection Point Filtering
1. Create 3 points: types recycling_centre, retail_dropoff, commercial
2. GET `/api/collection-points?type=recycling_centre`
3. ✅ Only recycling_centre returned
4. GET `?material=HDPE`
5. ✅ Only points with HDPE in materials array returned
6. GET `?type=badtype`
7. ✅ 400: invalid type error

### Test Collection Point Empty Result
1. Filter by rare material with no points
2. ✅ List shows "No collection points match your filters."
3. ✅ "Clear filters" button visible and functional

### Test Opportunities Page End-to-End
1. Go to `/opportunities`
2. ✅ Page loads (empty or populated)
3. Click "Tenders" filter
4. ✅ Only tender-type items shown
5. Click "All updates"
6. ✅ All items shown

### Test Opportunity Filtering
1. GET `/api/opportunities?type=grant`
2. ✅ Only grants returned
3. GET `?type=badtype`
4. ✅ 400: invalid type

### Test Opportunity Content Display
1. Create opportunity with deadline in future
2. ✅ "X days left" badge shown
3. Create opportunity with past deadline
4. ✅ Days-left badge not shown (negative days suppressed)
5. Create with `url` field
6. ✅ "View source →" link rendered

### Test AI Intelligence End-to-End
1. Go to `/intelligence`
2. Click "Run intelligence scan"
3. ✅ Loading state shown on button
4. ✅ Results shown: matches, gaps, opportunities sections
5. If no businesses: ✅ empty results shown (not error)

### Test AI Intelligence Match Analysis
1. Run scan with businesses from complementary categories (e.g. waste collector + recycler)
2. ✅ "Bridge Matches" section shows connection between them
3. Each match has: title, body, tags

### Test AI Intelligence Gap Analysis
1. Run scan
2. ✅ "Market Gaps" section shows underrepresented regions or materials
3. At least 1 gap identified

### Test AI Intelligence Opportunity Analysis
1. Run scan
2. ✅ "Opportunities" section shows UK plastic industry trends
3. Tags shown on each opportunity

### Test AI Intelligence API Failure
1. Set invalid `ANTHROPIC_API_KEY`
2. Click "Run intelligence scan"
3. ✅ Returns 200 with `{ insights: { matches:[], gaps:[], opportunities:[] }, error: "..." }`
4. ✅ Error banner shown on page (not crash, not 500)
5. ✅ `warning` parameter shown if AI returned malformed JSON

### Test Project Mapper End-to-End
1. Go to `/mapper`
2. Enter: "I need an injection mould for HDPE containers"
3. ✅ Loading state on button
4. ✅ Summary text shown
5. ✅ 2-4 stage columns shown
6. ✅ Each stage shows category badge + description

### Test Project Mapper Multi-Stage Search
1. Enter complex requirement: "Prototype in recycled PETG, then injection mould, then production run"
2. ✅ Multiple stages mapped (3D printing → Mould Maker → Manufacturer)
3. ✅ Matched businesses shown per stage with reason text

### Test Project Mapper No Match
1. Enter requirement for service not in directory
2. ✅ Stage shown with "No matching business in directory for this stage yet."
3. ✅ No crash — graceful empty state

### Test Project Mapper API Failure
1. Set invalid `ANTHROPIC_API_KEY`
2. Submit requirement
3. ✅ Returns 200 with `{ plan: { summary: "...unavailable", stages: [] } }`
4. ✅ Page shows "No matching businesses" state with directory link
5. ✅ No 500 error surface to user

### Test Requirement Length Limit
1. Type 2001+ character requirement
2. ✅ Input truncated at 2000 by `maxLength`
3. ✅ Character counter turns amber at 1800+
4. POST directly with 2001+ chars
5. ✅ 400: requirement sanitised/sliced server-side

---

## Exit Criteria Checklist

- [ ] Collection point API validates type, limit, lat/lng — 400 on invalid
- [ ] Collection map page shows API errors as dismissible banner
- [ ] Collection map empty state shown with clear filters button
- [ ] Opportunities API validates type, deadline, caps limit — 400 on invalid
- [ ] Intelligence scan returns graceful empty result on AI failure (not 500)
- [ ] Intelligence ask returns graceful fallback text on AI failure
- [ ] Mapper returns graceful empty plan on AI failure (not 500)
- [ ] Mapper JSON parse failure returns warning, not crash
- [ ] Mapper requirement sanitised: max 2000 chars, HTML stripped
- [ ] Map page clearly notes map integration is a future feature
- [ ] ANTHROPIC_API_KEY not in any frontend file (confirmed by grep)
- [ ] Milestone 10 approved by Product Owner
