-- Admin-managed hazard areas for the Safe Map.

CREATE TABLE "HazardSpot" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "tip" TEXT,
    "pinX" DOUBLE PRECISION,
    "pinY" DOUBLE PRECISION,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HazardSpot_pkey" PRIMARY KEY ("id")
);

-- Seed the initial hazard areas so they remain visible right after migration.
INSERT INTO "HazardSpot" ("id", "name", "reason", "tip", "pinX", "pinY", "active", "createdAt", "updatedAt")
VALUES
  (
    'hazard-lovers-lane',
    'Lover''s Lane',
    'A secluded, tree-lined walkway with low foot traffic and patchy lighting after dusk. Dense shrubs create blind corners, so it is easy to be approached without warning and hard for guards or CCTV to see what is happening.',
    'Avoid walking through alone, especially at night. Use the lit Main Gate or Administration route instead.',
    38,
    52,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    'hazard-university-oval',
    'University Oval',
    'A wide open field with uneven turf and little shelter. Balls and athletes cross the area during games, the edges are poorly lit at night, and the ground turns slippery after rain. Large open spaces also make it easy to lose sight of bags and belongings.',
    'Stay on the paved walkways around the oval and never cut across the field during games or after dark.',
    18.5,
    84.5,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    'hazard-bamboo-park',
    'Bamboo Park',
    'Dense bamboo and tall vegetation block sightlines and muffle sound. The shaded interior has very low visibility, no CCTV coverage, and is a known loitering spot; pests and snakes may also be present in the grove.',
    'Keep to the open perimeter. Do not enter the grove alone or at dusk.',
    68.5,
    33,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    'hazard-research-production',
    'Research and Production District',
    'An active research and farm-production zone with moving vehicles, machinery, chemical sprays, and restricted trial plots. Visitors who wander in can walk into equipment paths or recently treated crops.',
    'Enter only with staff permission and follow posted safety signage. Never use it as a shortcut between buildings.',
    52,
    35,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    'hazard-agro-ecotourism',
    'Agro-Ecotourism',
    'Open farm and eco-trail area with uneven ground, irrigation canals, ponds, and free-roaming animals. Trails are unlit at night and cell signal can be weak, so help may be slow to arrive in an emergency.',
    'Visit in groups during daylight, wear closed shoes, and stay on marked trails.',
    21,
    40,
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("id") DO NOTHING;
