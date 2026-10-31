# Real Kedarnath: what exists, and what we have built

The single checklist of everything real about Kedarnath that the simulator could show. Read this before picking up any world module. **If a session ends mid-task, the [Active](#active) section is the one list of what is left.**

_Created: 2026-10-31. Branch: `abhishek/fix/mountains`._

**How to read the Evidence column**

| Mark | Means |
| --- | --- |
| **Photo** | Visible in `public/reference_images/approach-path-photo.jpg` |
| **Sources** | Several sources agree |
| **Weak** | One source, or travel blogs and listings only |
| **Unchecked** | General knowledge, not confirmed by research. Do not treat as fact until checked |

Where sources disagree, the number we will build to is given and the disagreement is stated.

---

## Completed

Built and in the scene today. All of it is rough-pass quality unless noted, and **stays at its current quality for now** (owner, 2026-10-31).

| Real thing | In the simulator | Verified? |
| --- | --- | --- |
| Main temple: porch, hall, gable with pediment, curved shikhara, chhatri, gold kalash | `src/game/models/temple/` | Seen in landscape shots. Never compared closely against a reference. **Do not work on it now** |
| Temple faces south, Kedarnath peak behind it to the north | World orientation | Yes |
| Stone-paved courtyard with kerb and balustrade | `environment/TempleCourtyard.tsx`, `Props.tsx` | Yes |
| Nandi facing the shrine | `environment/Props.tsx` | Yes |
| Courtyard lamps, prayer flags | `environment/Props.tsx` | Yes |
| Snow massif and layered ridges | `models/terrain/` | Yes, polish items remain in `PENDING.md` |
| Valley shape: flanks either side, falling south | `models/terrain/valleyProfile.ts` | Yes |
| Alpine meadow, boulders, no trees near the temple, conifers down-valley | `Rocks.tsx`, `models/vegetation/` | Yes |
| Mandakini river west of the temple, flowing north to south, with gravel and boulders | `models/river/` | Seen by screenshot. **Flow direction was never compared, see Active** |
| Walking pilgrim, follow camera, collisions | `character/` | Original model, not reworked |
| Darshan interaction and temple information panel | `InteractionSystem.tsx`, `components/` | Worked at the last smoke test, not re-run since the area widened |

---

## Active

Everything real that is **not** built yet. Nothing below exists in `src/` (checked by search on 2026-10-31).

### Asked for now (owner, 2026-10-31)

**Build next, plan written, waiting for go-ahead:** A1 and A2 ([trail](feature/trail.md), about 600 m) and A7 ([Bhim Shila](feature/bhim-shila.md)). A3 to A6 stay here until the owner picks them.

Low quality, no sound, no temple changes, and existing modules keep their current quality.

| # | Real thing | What is true | Evidence | Rough build |
| --- | --- | --- | --- | --- |
| A1 | **Stone approach path, climbing from below** | Irregular flat stones laid edge to edge, pale grey-cream, low stone edge, turf on both sides, gentle curves, no railing | Photo | Paved ribbon on the terrain, walkable, from the south up to the courtyard gate |
| A2 | **Scenery beside the path** | Large grey boulders on the turf, a small red-roofed shelter far along the path, a utility pole with an overhead wire, pilgrims walking | Photo | Reuse boulders; one shelter; poles later |
| A3 | **Bigger town** | Post-2013 layout: arrival plaza, then a wide non-vehicular approach street lined with homes and shops on raised plinths with covered walkways, then the open temple plaza | Sources (INI Design Studio, Wikipedia, PIB) | Grey boxes first: correct mass and placement beats one detailed lodge |
| A4 | **Accommodation** | Prefabricated huts, cottages and tents. GMVN operates several camps; Himlok Tent Colony is listed about 550 m from the temple with a 570-person tent dormitory | Weak (listings and reviews) | Rows of box huts and A-frame tents south of town |
| A5 | **Side map** | Not a real object: a game aid, needed once the world is larger than the courtyard | n/a | Small corner map with temple, town, river, path and player marker |
| A6 | **Ponies and mules** | The main way up besides walking. Share the same trail as walkers, booked at Gaurikund and Sonprayag counters | Sources | Low-poly animal, standing or walking a fixed line, no rider logic |
| A7 | **Bhim Shila** | Large weathered boulder directly behind the temple. Believed to have stopped the 2013 flood from reaching the shrine | Sources | One rough boulder with a collider |

**Bhim Shila numbers.** Sources differ. Most say about 20 ft wide and 12 ft tall (6 m by 3.6 m); one says 20 to 25 ft tall. Distance behind the temple is given as "a few meters" or about 30 ft. We build **6 m by 3.6 m, about 9 m behind the temple**. The courtyard back balustrade must be checked first, because it may cut the player off from that spot.

**Trail numbers.** The whole walk is about 16 km; some sources say 18 km. Altitudes: Gaurikund about 1,982 m, temple about 3,583 m. One source describes the path as about 8 ft wide (2.4 m), but the path in the photo looks wider. **We build 4 m**, which also keeps the character and camera comfortable.

| Stretch | Distance (most sources) |
| --- | --- |
| Gaurikund to Jungle Chatti, via Rambara | 4 km |
| Jungle Chatti to Bheembali | 3 km |
| Bheembali to Linchauli | 3 to 4 km |
| Linchauli to Base Camp | 4 km |
| Base Camp to temple | **1 km** |

The last stretch is the one the simulator can realistically show. The rest would be a separate world.

### Other real things, not asked for yet

| # | Real thing | What is true | Evidence |
| --- | --- | --- | --- |
| B1 | Palki | Palanquin carried by four to six bearers, mainly for elderly or disabled pilgrims | Sources |
| B2 | Kandi | Basket carried by porters | Sources |
| B3 | Tea stalls and rest points | Along the trek, with medical aid at the main stops | Sources |
| B4 | Shops on the approach | Part of the post-2013 street | Sources |
| B5 | Purohit houses | About 70 houses for the temple priests in the redevelopment plan | Sources |
| B6 | Shankaracharya Samadhi | Part of the redeveloped temple area | Sources |
| B7 | Three-layer protection wall | Flood protection built behind the temple after 2013 | Sources |
| B8 | Ghats | On the Mandakini and Saraswati | Sources |
| B9 | Saraswati stream | East of the temple | Sources |
| B10 | Bridges | Over the river. Number and position need checking | Unchecked |
| B11 | Helipad | Common arrival point | Unchecked |
| B12 | Bhairavnath temple | Small shrine on the hill near town | Unchecked |
| B13 | Tin roofs in town | Often assumed. The search found nothing either way | Unchecked |
| B14 | Trek hours | One source says 4 am to 1:30 pm only, not confirmed against an official notice | Weak |

### Engineering work still open

- **Smoke test not re-run.** Nobody has walked the player through the west gate, across the terrain trimesh, to the river bank since the area widened. Do this before building on top of it.
- **River flow direction:** the before/after pair was captured but never compared.
- **Character triangle count** was estimated, never measured.
- **Doc and code cleanup:** stale comments in `riverPath.ts` and `riverCarve.ts`, fog numbers in `docs/models/terrain.md`, unused `GroundCollision`, and the `export:models` and `test:smoke` commands in `CLAUDE.md` that do not exist in `package.json`.
- **Earlier plans:** GLB pipeline, human rework, ESLint with husky, post-processing, module restructure, mountain polish. Details in [`ROADMAP.md`](ROADMAP.md) and [`PENDING.md`](PENDING.md).
- **Audio:** deferred by the owner.

---

## Sources

Consulted on 2026-10-31 unless noted. Most trek and pricing pages are travel sites rather than official notices, so treat exact figures as approximate.

- Trek route and altitudes: [Chardham Tour trek guide](https://www.chardhamtour.in/blog/kedarnath-trek-guide/), [Sacred Yatra trek guide](https://sacredyatra.com/kedarnath-trek-guide.html), [Yatradham route map](https://blog.yatradham.org/kedarnath-trek-distance-the-best-char-dham-route-map/), [Himalayan Hikers](https://himalayanhikers.in/kedarnath-trek)
- Bhim Shila: [Thrillophilia](https://thrillophilia.com/attractions/bhim-shila-kedarnath), [Hindu Blog](https://www.hindu-blog.com/2020/05/bhim-shila-at-kedarnath-divine-rock.html), [LatestLY](https://www.latestly.com/quickly/social-viral/what-is-bhim-shila-get-complete-details-of-the-miraculous-rock-of-kedarnath-temple-3966685.html), [Ghughuti](https://ghughuti.org/the-legendary-story-of-kedarnath-bhim-shila/)
- Ponies, palki, kandi: [Manchala Mushafir rates](https://www.manchalamushafir.com/kedarnath-pony-palquin-kandi-mules-rates/), [Sacred Yatra FAQs](https://www.sacredyatra.com/kedarnath-faqs.html), [Trek safety and rules](https://sites.google.com/view/kedarnath-trip-booking-2026/Trek-Safety-and-Rules), [IANS on yatra animals](https://ianslive.in/char-dham-yatra-8000-animals-set-to-tackle-himalayan-trails-for-pilgrims--20250429184204)
- Accommodation: [euttaranchal GMVN listing](https://www.euttaranchal.com/hotels/gmvn-kedarnath-trh.php), [Yatradham Himlok Tent Colony](https://yatradham.org/kedarnath-himlok-tent-colony-ground-bedded-c-bath-gmvn.html), [Tripadvisor GMVN Kedarnath](https://www.tripadvisor.in/Hotel_Review-g1162521-d3545321-Reviews-GMVN_Kedarnath-Kedarnath_Rudraprayag_District_Uttarakhand.html)
- Town layout (earlier session, links not retained): Wikipedia "Kedarnath", INI Design Studio Kedarnath Redevelopment, PIB press release, The Wire, Dialogue Earth, ThePrint, Swarajya, Outlook Traveller, Business Standard
