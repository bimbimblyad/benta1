/**
 * Canonical safe meetup spots for the e-benTAU campus map.
 * Kept in one place so the seed, the Safe Map page and admin copy stay in sync.
 */
export type SafeSpotSeed = {
  name: string;
  note: string;
  lat: number;
  lng: number;
  hours: string;
  pinX?: number | null;
  pinY?: number | null;
};

/**
 * Single operating window for every approved meetup spot. All safe-spot and
 * hazard descriptions on the Safe Map are based on this window.
 */
export const SAFE_SPOT_HOURS = 'Tue–Fri · 7:00 AM – 6:00 PM';

/** Admin-approved spots, in the order shown on the Safe Map page. */
export const DEFAULT_SAFE_SPOTS: SafeSpotSeed[] = [
  {
    name: 'Administration Building',
    note: 'Administrative offices and front desk. Busy during the Tue–Fri · 7:00 AM – 6:00 PM meetup window, with guards and CCTV nearby.',
    lat: 15.63505,
    lng: 120.41504,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: 'Main Gate Guard Post',
    note: 'Guarded campus entrance with CCTV. Best for handovers during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.63392,
    lng: 120.41453,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: 'University Library',
    note: 'Quiet, well-lit area at the library entrance. Ideal for books, notes and study materials during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.635631,
    lng: 120.415718,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: 'University Lagoon',
    note: 'Open area beside the campus lagoon. Good for small item exchanges during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.63461,
    lng: 120.41597,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: 'GOT Gym',
    note: 'Covered, high-traffic area beside the gym. Suitable for larger items and sports equipment during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.63422,
    lng: 120.41638,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: '7/11 TAU',
    note: 'Convenience store near the campus gate. CCTV monitored with steady student foot traffic during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.63478,
    lng: 120.41246,
    hours: SAFE_SPOT_HOURS,
  },
  {
    name: 'TAU Agribusiness',
    note: 'Agribusiness building area. Convenient for produce and bulky item meetups during the Tue–Fri · 7:00 AM – 6:00 PM meetup window.',
    lat: 15.63561,
    lng: 120.41682,
    hours: SAFE_SPOT_HOURS,
  },
];

/**
 * Hazard areas on campus that are NOT approved for meetups. Shown in red on
 * the Safe Map so students know which places to avoid, and why.
 */
export type HazardSpotSeed = {
  name: string;
  reason: string;
  tip: string;
  /** Approximate pin position as percentages of the master-plan image. */
  pin: { x: number; y: number };
};

export const HAZARD_SPOTS: HazardSpotSeed[] = [
  {
    name: "Lover's Lane",
    reason:
      'A secluded, tree-lined walkway with low foot traffic even during the Tue–Fri · 7:00 AM – 6:00 PM meetup window. Dense shrubs create blind corners, so it is easy to be approached without warning and hard for guards or CCTV to see what is happening.',
    tip: 'Avoid walking through alone during meetup hours. Use the busy Main Gate or Administration route instead.',
    pin: { x: 38, y: 52 },
  },
  {
    name: 'University Oval',
    reason:
      'A wide open field with uneven turf and little shelter. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, balls and athletes cross the area during games, the ground stays slippery after rain, and the open space makes it easy to lose sight of bags and belongings.',
    tip: 'Stay on the paved walkways around the oval and never cut across the field during games or after rain.',
    pin: { x: 18.5, y: 84.5 },
  },
  {
    name: 'Bamboo Park',
    reason:
      'Dense bamboo and tall vegetation block sightlines and muffle sound. Even during the Tue–Fri · 7:00 AM – 6:00 PM meetup window, the shaded interior has very low visibility and no CCTV coverage, and it is a known loitering spot; pests and snakes may also be present in the grove.',
    tip: 'Keep to the open perimeter and do not enter the grove alone during meetup hours.',
    pin: { x: 68.5, y: 33 },
  },
  {
    name: 'Research and Production District',
    reason:
      'An active research and farm-production zone. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, vehicles, machinery, chemical sprays, and restricted trial plots are in operation, so visitors can walk into equipment paths or recently treated crops.',
    tip: 'Enter only with staff permission and follow posted safety signage. Never use it as a shortcut between buildings.',
    pin: { x: 52, y: 35 },
  },
  {
    name: 'Agro-Ecotourism',
    reason:
      'Open farm and eco-trail area with uneven ground, irrigation canals, ponds, and free-roaming animals. During the Tue–Fri · 7:00 AM – 6:00 PM meetup window, trails are exposed to heat and rain, and cell signal can be weak, so help may be slow to arrive in an emergency.',
    tip: 'Visit in groups during meetup hours, wear closed shoes, and stay on marked trails.',
    pin: { x: 21, y: 40 },
  },
];

/** Official TAU Campus Master Development Plan shown on the Safe Map page. */
export const CAMPUS_MAP_IMAGE = '/images/tau-campus-master-plan-2018.jpg';

/**
 * Pin positions as percentages of the master-plan image (left, top).
 * Buildings labelled on the 2018 plan use their plan labels (A1, A2, A3, B2, F1).
 * The lagoon and the nearby storefront are not on the plan, so their pins are
 * placed near the relevant campus area — use Directions for exact navigation.
 */
export const SAFE_SPOT_PINS: Record<string, { x: number; y: number }> = {
  'Administration Building': { x: 26.0, y: 63.5 },
  'Main Gate Guard Post': { x: 25.0, y: 73.5 },
  'University Library': { x: 33.0, y: 68.5 },
  'University Lagoon': { x: 11.0, y: 78.0 },
  'GOT Gym': { x: 18.0, y: 77.0 },
  '7/11 TAU': { x: 10.0, y: 66.5 },
  'TAU Agribusiness': { x: 19.5, y: 60.0 },
};

const CAMPUS = 'Tarlac Agricultural University, Camiling, Tarlac';

/** Directions link used by the "Open in Google Maps" action on each spot. */
export function spotDirectionsUrl(spot: Pick<SafeSpotSeed, 'name'>): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${spot.name}, ${CAMPUS}`)}`;
}
