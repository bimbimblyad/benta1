-- Align all Safe Map descriptions with the official meetup window:
-- Tuesday–Friday, 7:00 AM – 6:00 PM.

UPDATE "SafeSpot" SET "hours" = 'Tue–Fri · 7:00 AM – 6:00 PM';

UPDATE "SafeSpot"
SET "note" = 'Administrative offices and front desk. Busy during the Tue–Fri · 7:00 AM – 6:00 PM meetup window, with guards and CCTV nearby.'
WHERE "name" = 'Administration Building';

UPDATE "SafeSpot"
SET "note" = 'Guarded campus entrance with CCTV. Best for handovers during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = 'Main Gate Guard Post';

UPDATE "SafeSpot"
SET "note" = 'Quiet, well-lit area at the library entrance. Ideal for books, notes and study materials during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = 'University Library';

UPDATE "SafeSpot"
SET "note" = 'Open area beside the campus lagoon. Good for small item exchanges during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = 'University Lagoon';

UPDATE "SafeSpot"
SET "note" = 'Covered, high-traffic area beside the gym. Suitable for larger items and sports equipment during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = 'GOT Gym';

UPDATE "SafeSpot"
SET "note" = 'Convenience store near the campus gate. CCTV monitored with steady student foot traffic during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = '7/11 TAU';

UPDATE "SafeSpot"
SET "note" = 'Agribusiness building area. Convenient for produce and bulky item meetups during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.'
WHERE "name" = 'TAU Agribusiness';

UPDATE "HazardSpot"
SET "reason" = 'A secluded, tree-lined walkway with low foot traffic even during the Tue–Fri · 7:00 AM – 6:00 PM meetup window. Dense shrubs create blind corners, so it is easy to be approached without warning and hard for guards or CCTV to see what is happening.',
    "tip" = 'Avoid walking through alone during meetup hours. Use the busy Main Gate or Administration route instead.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'hazard-lovers-lane';

UPDATE "HazardSpot"
SET "reason" = 'A wide open field with uneven turf and little shelter. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, balls and athletes cross the area during games, the ground stays slippery after rain, and the open space makes it easy to lose sight of bags and belongings.',
    "tip" = 'Stay on the paved walkways around the oval and never cut across the field during games or after rain.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'hazard-university-oval';

UPDATE "HazardSpot"
SET "reason" = 'Dense bamboo and tall vegetation block sightlines and muffle sound. Even during the Tue–Fri · 7:00 AM – 6:00 PM meetup window, the shaded interior has very low visibility and no CCTV coverage, and it is a known loitering spot; pests and snakes may also be present in the grove.',
    "tip" = 'Keep to the open perimeter and do not enter the grove alone during meetup hours.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'hazard-bamboo-park';

UPDATE "HazardSpot"
SET "reason" = 'An active research and farm-production zone. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, vehicles, machinery, chemical sprays, and restricted trial plots are in operation, so visitors can walk into equipment paths or recently treated crops.',
    "tip" = 'Enter only with staff permission and follow posted safety signage. Never use it as a shortcut between buildings.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'hazard-research-production';

UPDATE "HazardSpot"
SET "reason" = 'Open farm and eco-trail area with uneven ground, irrigation canals, ponds, and free-roaming animals. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, trails are exposed to heat and rain, and cell signal can be weak, so help may be slow to arrive in an emergency.',
    "tip" = 'Visit in groups during meetup hours, wear closed shoes, and stay on marked trails.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'hazard-agro-ecotourism';
