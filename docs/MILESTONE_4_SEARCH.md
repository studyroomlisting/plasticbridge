# Milestone 4 — Business Directory & Search
## Code Review Findings + Test Checklist

---

## Code Review Results

### ✅ /api/search.js — SECURITY
- `ANTHROPIC_API_KEY` is accessed only in `pages/api/search.js` (server-side)
- Confirmed by grep: 0 occurrences in any frontend file
- `getAdminClient()` used for DB fetch — `status='approved'` enforced
- Rate limiting: 20 requests/minute per IP via in-memory map
- Rate limit headers set: `X-RateLimit-Limit`, `X-RateLimit-Remaining`

### ✅ /api/search.js — INPUT VALIDATION
- Empty query → 400
- Query > 500 chars → 400
- Query sanitised: HTML tags stripped, dangerous chars removed before sending to AI
- `sessionId` trimmed and capped at 64 chars
- Session ID is anonymous (no PII)

### ✅ /api/search.js — AI FAILURE HANDLING
- Outer try/catch catches all AI API errors (network, timeout, rate limit, auth)
- AI JSON parse wrapped in separate inner try/catch — malformed JSON doesn't crash
- Hallucination guard: any business ID returned by AI that doesn't exist in the DB is filtered out
- AI failure → graceful degradation: returns all businesses unranked + `aiUnavailable: true` flag
- Match score filter: only scores ≥ 40 included (prevents weak matches)
- Search log always attempted even on AI failure

### ✅ /api/search.js — SEARCH LOGGING
- Search logged to `search_logs` table with: query, session_id, result_ids, result_count, category_hit
- Log insert is non-blocking: `.catch(() => {})` — failure never breaks search response
- Anonymous: session_id is a random string from localStorage, not linked to user identity

### ✅ /api/search.js — CONTEXT SIZE LIMIT
- Businesses fetched with `.limit(200)` — prevents context overflow at scale
- At 200 businesses × ~200 chars each = ~40k chars — well within claude-sonnet-4-6 context

### ✅ /api/businesses GET — FILTERING
- `status='approved'` always enforced — non-approved never returned
- `category` validated against `VALID_CATEGORIES` before query — 400 on invalid
- `region` filtered with `ilike` (case-insensitive)
- `featured`, `verified` filtered as boolean
- `limit` capped at 100, minimum 1
- `offset` sanitised to non-negative integer
- Cache-Control: `s-maxage=60` — reduces DB load

### ✅ /pages/directory.js
- `routerReady` ref prevents double-fetch on mount
- Server-side filters (category, region, verified) trigger new API fetch
- Client-side filters (tags, sort) only re-process existing results — no extra fetch
- AI search failure shows red error banner — doesn't crash the page
- 429 rate limit error displayed clearly to user
- Network errors fall back to standard browse
- Empty results show helpful message with clear filters button
- Tag filter shows count: "Filtering X of Y results by material"
- Sort options: highest rated, most reviewed, name A-Z

---

## Fixes Applied vs Previous Version

| Issue | Fix |
|---|---|
| AI JSON parse not wrapped — could throw | Inner try/catch around `JSON.parse` |
| AI context had no size limit | `.limit(200)` on businesses fetch |
| Query not sanitised before sending to AI | `sanitiseQuery()` strips HTML/dangerous chars |
| `sessionId` not length-capped | Trimmed and sliced to 64 chars |
| Directory had double-fetch on mount | `routerReady` ref prevents second fetch |
| AI failure cleared loading state but left empty results | Falls back to standard browse on network error |
| `activeTags` changes didn't update displayed results consistently | `useEffect` on `[sort, activeTags, allBusinesses]` applies client filters |
| No user-visible error on 429 rate limit | Shown as red banner with dismiss button |
| No error on network failure during AI search | Red banner + fallback to standard results |
| No sort by "most reviewed" option | Added `reviews` sort option |
| Business IDs from AI not verified against DB | Hallucination guard: filter by `businessMap.has(m.id)` |
| Match score not bounded | Clamped to 0-100, minimum 40 to appear |

---

## Test Scenarios

### Test Directory Search End-to-End
1. Go to `/directory`
2. ✅ Page loads with business grid
3. ✅ All displayed businesses have `status='approved'` (confirm in Supabase)
4. ✅ Non-approved businesses (pending, rejected, suspended) NOT shown

### Test AI Search End-to-End
1. Type "HDPE recycler in the Midlands" → click AI Search
2. ✅ Loading spinner shown
3. ✅ AI response text shown above results
4. ✅ Matched businesses displayed with match score
5. ✅ Check `search_logs` table — new row with query and result_ids

### Test Search by Business Name
1. Type exact business name → AI Search
2. ✅ That business appears in results
3. ✅ Match score ≥ 40

### Test Search by Category
1. Select "Plastic Recyclers" in sidebar
2. ✅ Results show only `category='recycler'` businesses
3. GET `/api/businesses?category=recycler` directly
4. ✅ Only recyclers returned
5. GET `/api/businesses?category=badvalue`
6. ✅ 400: "Invalid category"

### Test Search by Region
1. Select "Midlands" in sidebar
2. ✅ Results show only businesses in Midlands region
3. ✅ Case-insensitive: "midlands" works the same as "Midlands"

### Test Search by Material (Tag)
1. Click "HDPE" tag button
2. ✅ Results filtered to businesses with HDPE in tags
3. ✅ Counter shows "Filtering X of Y results by material"

### Test Search by Rating
1. Sort by "Highest rated"
2. ✅ Results ordered by rating descending
3. ✅ 5-star businesses appear before 1-star businesses

### Test Combined Search Filters
1. Select category "Recycler" + region "London" + verified only
2. ✅ Only verified London recyclers shown
3. ✅ Each filter reduces result count

### Test Natural Language Search
1. Type "I need someone to collect our factory's plastic waste next week in Birmingham"
2. ✅ AI search returns waste collectors in Birmingham region
3. ✅ AI response explains what was found

### Test Empty Search
1. Click AI Search with empty input field
2. ✅ No request made (query is empty, button call returns early)
3. POST `/api/search` with `{ query: "" }`
4. ✅ 400: "Query is required"

### Test No Search Results
1. Search for something unlikely: "underwater basket weaving in Antarctica"
2. ✅ AI response explains no matches found
3. ✅ Empty state shown: "No businesses found. Try different keywords."
4. ✅ "Clear filters" button shown

### Test Search with Special Characters
1. Search: `<script>alert('xss')</script>`
2. ✅ Query sanitised server-side — tags stripped before sending to AI
3. ✅ AI response is safe (no script execution)
4. Search: `" OR 1=1 --`
5. ✅ Treated as natural language — no SQL injection (Supabase uses parameterised queries)

### Test Search with Invalid Input
1. POST `/api/search` with query longer than 500 chars
2. ✅ 400: "Search query must be 500 characters or fewer"
3. Input field has `maxLength={500}` — client-side prevention

### Test AI Search API Failure
1. Temporarily set `ANTHROPIC_API_KEY` to invalid value in .env.local
2. Run a search
3. ✅ No crash — error caught in outer try/catch
4. ✅ Response: "AI search is temporarily unavailable. Showing all businesses instead."
5. ✅ `aiUnavailable: true` in response
6. ✅ Up to 20 businesses shown unranked
7. ✅ Red banner shown on directory page: "AI search is temporarily unavailable"

### Test AI Search Timeout
- Anthropic SDK has built-in timeout handling
- If the API times out, the SDK throws an error
- ✅ Caught by outer try/catch — same graceful degradation as API failure

### Test Search Session Logging
1. Run a search with sessionId "test-session-123"
2. ✅ Check `search_logs` table — row created with:
   - `query`: the search text
   - `session_id`: "test-session-123"
   - `result_ids`: array of returned business UUIDs
   - `result_count`: number of results
   - `category_hit`: category of first result (if any)

### Test Anonymous Search
1. Clear localStorage (`pb_session` key)
2. Run a search (no session ID)
3. ✅ Search works normally
4. ✅ `search_logs` row created with `session_id = null`

### Test Approved Business Search Visibility
1. Create a listing → approve it in admin
2. Run AI search for that business name
3. ✅ Business appears in results

### Test Rejected Business Search Visibility
1. Create a listing → reject it in admin
2. Run AI search for that business name
3. ✅ Business does NOT appear (not in approved fetch)
4. GET `/api/businesses` — ✅ not in results

### Test Suspended Business Search Visibility
1. Approve a listing → then suspend it
2. Run AI search
3. ✅ Business does NOT appear
4. ✅ Was previously appearing, now removed

---

## Exit Criteria Checklist

- [ ] Directory loads and shows approved businesses
- [ ] AI search returns relevant results for natural language queries
- [ ] Category filter works (server-side)
- [ ] Region filter works (server-side, case-insensitive)
- [ ] Tag/material filter works (client-side with counter)
- [ ] Verified filter works
- [ ] Sort works (rating, reviews, name)
- [ ] Empty search handled gracefully (client + server)
- [ ] No results state shows helpful message + clear button
- [ ] AI API failure shows graceful degradation (not crash)
- [ ] 429 rate limit shown as user-visible error banner
- [ ] Network error falls back to standard browse
- [ ] Search logs created correctly in Supabase
- [ ] `ANTHROPIC_API_KEY` confirmed absent from all frontend files (grep)
- [ ] Rejected/suspended/pending businesses confirmed absent from all search results
- [ ] Milestone 4 approved by Product Owner

---

## Known Limitations (Frozen Scope)

1. **No pagination** — directory returns max 48 results per request. Offset/limit supported in API but no UI pagination.
2. **Tag filter is client-side** — tags are filtered on the 48 returned results, not across all businesses. A business with "HDPE" tag outside the top 48 by rating won't appear when filtering by HDPE.
3. **AI context capped at 200 businesses** — when directory exceeds 200 approved businesses, AI only sees the top 200 by featured+rating order.
4. **Rate limit is in-memory** — resets on server restart. For production scale, replace with Redis/Upstash.
