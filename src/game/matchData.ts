import {
  BowlingType,
  FieldRadarState,
  FirstInningsSummary,
  MatchConfig,
  MatchOvers,
  MatchScore,
  PitchCondition,
  PowerplayPhaseInfo,
  StadiumId,
  TimeOfDay,
  TournamentState,
  WeatherCondition,
} from './types';

export interface BatterStats {
  id: string;
  name: string;
  role: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: string;
}

export interface BowlerStats {
  id: string;
  name: string;
  bowlingType: BowlingType;
  defaultKmh: number;
  balls: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

export interface MatchRosterState {
  battingTeam: string;
  battingShort: string;
  bowlingTeam: string;
  bowlingShort: string;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  strikerIdx: number;
  nonStrikerIdx: number;
  bowlerIdx: number;
}

export interface CricketTeamSpec {
  id: string;
  name: string;
  shortName: string;
  city: string;
  rating: number;
  jerseyHex: number;
  accentHex: number;
  trouserHex: number;
  helmetHex: number;
  badgeColor: string;
  batters: { id: string; name: string; role: string }[];
  bowlers: { id: string; name: string; bowlingType: BowlingType; defaultKmh: number }[];
}

export interface StadiumSpec {
  id: StadiumId;
  name: string;
  city: string;
  capacity: string;
  boundaryRx: number;
  boundaryRz: number;
  outfieldTint: number;
  concreteTint: number;
  seatTint: number;
  description: string;
}

export interface PitchSpec {
  id: PitchCondition;
  label: string;
  summary: string;
  bounceFactor: number;
  seamTurnFactor: number;
  swingFactor: number;
  pitchTint: number;
}

export interface WeatherSpec {
  id: WeatherCondition;
  label: string;
  summary: string;
  swingBonus: number;
  windDriftX: number;
  fogDensityScale: number;
}

export interface TimeOfDaySpec {
  id: TimeOfDay;
  label: string;
  summary: string;
}

export const OVERS_OPTIONS: MatchOvers[] = [2, 5, 10, 20, 50];

export const CRICKET_TEAMS: CricketTeamSpec[] = [
  {
    id: 'bangladesh',
    name: 'Bangladesh',
    shortName: 'BAN',
    city: 'Dhaka',
    rating: 88,
    jerseyHex: 0x0b5d3b,
    accentHex: 0xdc2626,
    trouserHex: 0x073d27,
    helmetHex: 0x08472e,
    badgeColor: '#16a34a',
    batters: [
      { id: 'ban_b1', name: 'T. Hasan', role: 'Opener' },
      { id: 'ban_b2', name: 'L. Das', role: 'Wicketkeeper' },
      { id: 'ban_b3', name: 'N. Hossain Shanto', role: 'Captain' },
      { id: 'ban_b4', name: 'T. Hridoy', role: 'Middle Order' },
      { id: 'ban_b5', name: 'M. Rahim', role: 'Middle Order' },
      { id: 'ban_b6', name: 'S. Al Hasan', role: 'All-Rounder' },
      { id: 'ban_b7', name: 'Mahmudullah', role: 'Finisher' },
      { id: 'ban_b8', name: 'M. Hasan Miraz', role: 'All-Rounder' },
      { id: 'ban_b9', name: 'T. Ahmed', role: 'Bowler' },
      { id: 'ban_b10', name: 'M. Rahman', role: 'Tailender' },
      { id: 'ban_b11', name: 'S. Islam', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'ban_w1', name: 'T. Ahmed', bowlingType: 'fast', defaultKmh: 144 },
      { id: 'ban_w2', name: 'M. Rahman', bowlingType: 'medium', defaultKmh: 132 },
      { id: 'ban_w3', name: 'S. Islam', bowlingType: 'fast', defaultKmh: 139 },
      { id: 'ban_w4', name: 'M. Hasan Miraz', bowlingType: 'off_spin', defaultKmh: 86 },
      { id: 'ban_w5', name: 'R. Hossain', bowlingType: 'leg_spin', defaultKmh: 83 },
    ],
  },
  {
    id: 'india',
    name: 'India',
    shortName: 'IND',
    city: 'Mumbai',
    rating: 94,
    jerseyHex: 0x1652a8,
    accentHex: 0xf97316,
    trouserHex: 0x103b7a,
    helmetHex: 0x0f3268,
    badgeColor: '#3b82f6',
    batters: [
      { id: 'ind_b1', name: 'R. Sharma', role: 'Captain' },
      { id: 'ind_b2', name: 'Y. Jaiswal', role: 'Opener' },
      { id: 'ind_b3', name: 'V. Kohli', role: 'Top Order' },
      { id: 'ind_b4', name: 'S. Yadav', role: 'Middle Order' },
      { id: 'ind_b5', name: 'R. Pant', role: 'Wicketkeeper' },
      { id: 'ind_b6', name: 'H. Pandya', role: 'All-Rounder' },
      { id: 'ind_b7', name: 'R. Jadeja', role: 'All-Rounder' },
      { id: 'ind_b8', name: 'A. Patel', role: 'All-Rounder' },
      { id: 'ind_b9', name: 'K. Yadav', role: 'Tailender' },
      { id: 'ind_b10', name: 'J. Bumrah', role: 'Bowler' },
      { id: 'ind_b11', name: 'M. Siraj', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'ind_w1', name: 'J. Bumrah', bowlingType: 'fast', defaultKmh: 146 },
      { id: 'ind_w2', name: 'M. Siraj', bowlingType: 'fast', defaultKmh: 143 },
      { id: 'ind_w3', name: 'H. Pandya', bowlingType: 'medium', defaultKmh: 133 },
      { id: 'ind_w4', name: 'R. Jadeja', bowlingType: 'off_spin', defaultKmh: 88 },
      { id: 'ind_w5', name: 'K. Yadav', bowlingType: 'leg_spin', defaultKmh: 82 },
    ],
  },
  {
    id: 'australia',
    name: 'Australia',
    shortName: 'AUS',
    city: 'Melbourne',
    rating: 93,
    jerseyHex: 0xd9a816,
    accentHex: 0x0f5132,
    trouserHex: 0x16422b,
    helmetHex: 0x0e3a23,
    badgeColor: '#eab308',
    batters: [
      { id: 'aus_b1', name: 'T. Head', role: 'Opener' },
      { id: 'aus_b2', name: 'M. Marsh', role: 'Opener' },
      { id: 'aus_b3', name: 'S. Smith', role: 'Top Order' },
      { id: 'aus_b4', name: 'M. Labuschagne', role: 'Middle Order' },
      { id: 'aus_b5', name: 'G. Maxwell', role: 'Finisher' },
      { id: 'aus_b6', name: 'M. Stoinis', role: 'All-Rounder' },
      { id: 'aus_b7', name: 'A. Carey', role: 'Wicketkeeper' },
      { id: 'aus_b8', name: 'P. Cummins', role: 'Captain' },
      { id: 'aus_b9', name: 'M. Starc', role: 'Bowler' },
      { id: 'aus_b10', name: 'J. Hazlewood', role: 'Tailender' },
      { id: 'aus_b11', name: 'A. Zampa', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'aus_w1', name: 'M. Starc', bowlingType: 'fast', defaultKmh: 148 },
      { id: 'aus_w2', name: 'P. Cummins', bowlingType: 'fast', defaultKmh: 143 },
      { id: 'aus_w3', name: 'J. Hazlewood', bowlingType: 'medium', defaultKmh: 135 },
      { id: 'aus_w4', name: 'G. Maxwell', bowlingType: 'off_spin', defaultKmh: 86 },
      { id: 'aus_w5', name: 'A. Zampa', bowlingType: 'leg_spin', defaultKmh: 83 },
    ],
  },
  {
    id: 'england',
    name: 'England',
    shortName: 'ENG',
    city: 'London',
    rating: 91,
    jerseyHex: 0x182b4d,
    accentHex: 0xdc2626,
    trouserHex: 0x111f38,
    helmetHex: 0x122240,
    badgeColor: '#ef4444',
    batters: [
      { id: 'eng_b1', name: 'P. Salt', role: 'Opener' },
      { id: 'eng_b2', name: 'B. Duckett', role: 'Opener' },
      { id: 'eng_b3', name: 'J. Root', role: 'Top Order' },
      { id: 'eng_b4', name: 'H. Brook', role: 'Middle Order' },
      { id: 'eng_b5', name: 'J. Buttler', role: 'Wicketkeeper' },
      { id: 'eng_b6', name: 'L. Livingstone', role: 'All-Rounder' },
      { id: 'eng_b7', name: 'M. Ali', role: 'All-Rounder' },
      { id: 'eng_b8', name: 'S. Curran', role: 'All-Rounder' },
      { id: 'eng_b9', name: 'J. Archer', role: 'Bowler' },
      { id: 'eng_b10', name: 'A. Rashid', role: 'Tailender' },
      { id: 'eng_b11', name: 'M. Wood', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'eng_w1', name: 'M. Wood', bowlingType: 'fast', defaultKmh: 150 },
      { id: 'eng_w2', name: 'J. Archer', bowlingType: 'fast', defaultKmh: 146 },
      { id: 'eng_w3', name: 'S. Curran', bowlingType: 'medium', defaultKmh: 129 },
      { id: 'eng_w4', name: 'M. Ali', bowlingType: 'off_spin', defaultKmh: 85 },
      { id: 'eng_w5', name: 'A. Rashid', bowlingType: 'leg_spin', defaultKmh: 81 },
    ],
  },
  {
    id: 'pakistan',
    name: 'Pakistan',
    shortName: 'PAK',
    city: 'Lahore',
    rating: 90,
    jerseyHex: 0x14532d,
    accentHex: 0x84cc16,
    trouserHex: 0x0d3b20,
    helmetHex: 0x0f4726,
    badgeColor: '#22c55e',
    batters: [
      { id: 'pak_b1', name: 'S. Ayub', role: 'Opener' },
      { id: 'pak_b2', name: 'F. Zaman', role: 'Opener' },
      { id: 'pak_b3', name: 'B. Azam', role: 'Top Order' },
      { id: 'pak_b4', name: 'M. Rizwan', role: 'Wicketkeeper' },
      { id: 'pak_b5', name: 'S. Agha', role: 'Middle Order' },
      { id: 'pak_b6', name: 'I. Ahmed', role: 'Finisher' },
      { id: 'pak_b7', name: 'S. Khan', role: 'All-Rounder' },
      { id: 'pak_b8', name: 'S. Afridi', role: 'Bowler' },
      { id: 'pak_b9', name: 'N. Shah', role: 'Bowler' },
      { id: 'pak_b10', name: 'H. Rauf', role: 'Tailender' },
      { id: 'pak_b11', name: 'A. Ahmed', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'pak_w1', name: 'S. Afridi', bowlingType: 'fast', defaultKmh: 145 },
      { id: 'pak_w2', name: 'H. Rauf', bowlingType: 'fast', defaultKmh: 148 },
      { id: 'pak_w3', name: 'N. Shah', bowlingType: 'medium', defaultKmh: 138 },
      { id: 'pak_w4', name: 'S. Agha', bowlingType: 'off_spin', defaultKmh: 85 },
      { id: 'pak_w5', name: 'S. Khan', bowlingType: 'leg_spin', defaultKmh: 84 },
    ],
  },
  {
    id: 'south_africa',
    name: 'South Africa',
    shortName: 'SA',
    city: 'Cape Town',
    rating: 91,
    jerseyHex: 0x166534,
    accentHex: 0xfacc15,
    trouserHex: 0x114726,
    helmetHex: 0x124c28,
    badgeColor: '#eab308',
    batters: [
      { id: 'sa_b1', name: 'Q. de Kock', role: 'Wicketkeeper' },
      { id: 'sa_b2', name: 'R. Hendricks', role: 'Opener' },
      { id: 'sa_b3', name: 'A. Markram', role: 'Captain' },
      { id: 'sa_b4', name: 'T. Stubbs', role: 'Middle Order' },
      { id: 'sa_b5', name: 'H. Klaasen', role: 'Middle Order' },
      { id: 'sa_b6', name: 'D. Miller', role: 'Finisher' },
      { id: 'sa_b7', name: 'M. Jansen', role: 'All-Rounder' },
      { id: 'sa_b8', name: 'K. Maharaj', role: 'All-Rounder' },
      { id: 'sa_b9', name: 'K. Rabada', role: 'Bowler' },
      { id: 'sa_b10', name: 'A. Nortje', role: 'Tailender' },
      { id: 'sa_b11', name: 'T. Shamsi', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'sa_w1', name: 'K. Rabada', bowlingType: 'fast', defaultKmh: 146 },
      { id: 'sa_w2', name: 'A. Nortje', bowlingType: 'fast', defaultKmh: 149 },
      { id: 'sa_w3', name: 'M. Jansen', bowlingType: 'medium', defaultKmh: 134 },
      { id: 'sa_w4', name: 'A. Markram', bowlingType: 'off_spin', defaultKmh: 85 },
      { id: 'sa_w5', name: 'T. Shamsi', bowlingType: 'leg_spin', defaultKmh: 82 },
    ],
  },
  {
    id: 'new_zealand',
    name: 'New Zealand',
    shortName: 'NZ',
    city: 'Auckland',
    rating: 90,
    jerseyHex: 0x1f2937,
    accentHex: 0x38bdf8,
    trouserHex: 0x111827,
    helmetHex: 0x111827,
    badgeColor: '#38bdf8',
    batters: [
      { id: 'nz_b1', name: 'D. Conway', role: 'Wicketkeeper' },
      { id: 'nz_b2', name: 'F. Allen', role: 'Opener' },
      { id: 'nz_b3', name: 'K. Williamson', role: 'Captain' },
      { id: 'nz_b4', name: 'R. Ravindra', role: 'Top Order' },
      { id: 'nz_b5', name: 'D. Mitchell', role: 'Middle Order' },
      { id: 'nz_b6', name: 'G. Phillips', role: 'Finisher' },
      { id: 'nz_b7', name: 'M. Santner', role: 'All-Rounder' },
      { id: 'nz_b8', name: 'M. Henry', role: 'Bowler' },
      { id: 'nz_b9', name: 'T. Southee', role: 'Bowler' },
      { id: 'nz_b10', name: 'L. Ferguson', role: 'Tailender' },
      { id: 'nz_b11', name: 'I. Sodhi', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'nz_w1', name: 'L. Ferguson', bowlingType: 'fast', defaultKmh: 148 },
      { id: 'nz_w2', name: 'M. Henry', bowlingType: 'fast', defaultKmh: 141 },
      { id: 'nz_w3', name: 'T. Southee', bowlingType: 'medium', defaultKmh: 131 },
      { id: 'nz_w4', name: 'G. Phillips', bowlingType: 'off_spin', defaultKmh: 86 },
      { id: 'nz_w5', name: 'I. Sodhi', bowlingType: 'leg_spin', defaultKmh: 81 },
    ],
  },
  {
    id: 'sri_lanka',
    name: 'Sri Lanka',
    shortName: 'SL',
    city: 'Colombo',
    rating: 87,
    jerseyHex: 0x1d3f85,
    accentHex: 0xfacc15,
    trouserHex: 0x132a5c,
    helmetHex: 0x142c61,
    badgeColor: '#f59e0b',
    batters: [
      { id: 'sl_b1', name: 'P. Nissanka', role: 'Opener' },
      { id: 'sl_b2', name: 'K. Mendis', role: 'Wicketkeeper' },
      { id: 'sl_b3', name: 'K. Perera', role: 'Top Order' },
      { id: 'sl_b4', name: 'C. Asalanka', role: 'Captain' },
      { id: 'sl_b5', name: 'S. Samarawickrama', role: 'Middle Order' },
      { id: 'sl_b6', name: 'D. Shanaka', role: 'All-Rounder' },
      { id: 'sl_b7', name: 'W. Hasaranga', role: 'All-Rounder' },
      { id: 'sl_b8', name: 'M. Theekshana', role: 'All-Rounder' },
      { id: 'sl_b9', name: 'D. Chameera', role: 'Bowler' },
      { id: 'sl_b10', name: 'M. Pathirana', role: 'Bowler' },
      { id: 'sl_b11', name: 'D. Madushanka', role: 'Tailender' },
    ],
    bowlers: [
      { id: 'sl_w1', name: 'M. Pathirana', bowlingType: 'fast', defaultKmh: 147 },
      { id: 'sl_w2', name: 'D. Chameera', bowlingType: 'fast', defaultKmh: 143 },
      { id: 'sl_w3', name: 'D. Madushanka', bowlingType: 'medium', defaultKmh: 134 },
      { id: 'sl_w4', name: 'M. Theekshana', bowlingType: 'off_spin', defaultKmh: 87 },
      { id: 'sl_w5', name: 'W. Hasaranga', bowlingType: 'leg_spin', defaultKmh: 84 },
    ],
  },
];

export const STADIUM_SPECS: StadiumSpec[] = [
  {
    id: 'dhaka',
    name: 'Sher-e-Bangla National Cricket Stadium',
    city: 'Dhaka',
    capacity: '25,416',
    boundaryRx: 61,
    boundaryRz: 65,
    outfieldTint: 0xf1fff0,
    concreteTint: 0x86919e,
    seatTint: 0x133827,
    description: 'Home of Bangladesh cricket in Mirpur — roaring atmosphere and balanced turf.',
  },
  {
    id: 'sylhet',
    name: 'Sylhet International Cricket Stadium',
    city: 'Sylhet',
    capacity: '18,500',
    boundaryRx: 60,
    boundaryRz: 64,
    outfieldTint: 0xeafae6,
    concreteTint: 0x88998d,
    seatTint: 0x154430,
    description: 'Scenic green hills surround a lush outfield with crisp seam & swing early on.',
  },
  {
    id: 'chattogram',
    name: 'Zahur Ahmed Chowdhury Stadium',
    city: 'Chittagong',
    capacity: '22,000',
    boundaryRx: 60,
    boundaryRz: 64,
    outfieldTint: 0xf4f9eb,
    concreteTint: 0x8c939c,
    seatTint: 0x162f4f,
    description: 'Coastal Chittagong venue famous for high-scoring batting strips and sea breeze.',
  },
  {
    id: 'bogura',
    name: 'Shaheed Chandu Stadium',
    city: 'Bogura',
    capacity: '18,000',
    boundaryRx: 58,
    boundaryRz: 62,
    outfieldTint: 0xf0f8e8,
    concreteTint: 0x958f84,
    seatTint: 0x1b374d,
    description: 'Historic northern Bangladesh venue with lively carry and fast boundaries.',
  },
];

export const PITCH_SPECS: PitchSpec[] = [
  {
    id: 'flat',
    label: 'Flat',
    summary: 'True bounce · Batting friendly',
    bounceFactor: 1.06,
    seamTurnFactor: 0.65,
    swingFactor: 0.88,
    pitchTint: 0xffffff,
  },
  {
    id: 'green',
    label: 'Green',
    summary: 'Fresh grass · Extra seam & carry',
    bounceFactor: 1.1,
    seamTurnFactor: 1.45,
    swingFactor: 1.25,
    pitchTint: 0xcbe8c3,
  },
  {
    id: 'dry',
    label: 'Dry',
    summary: 'Hard crust · Sharp pace & spin',
    bounceFactor: 1.14,
    seamTurnFactor: 1.2,
    swingFactor: 1.0,
    pitchTint: 0xf7ebd2,
  },
  {
    id: 'dusty',
    label: 'Dusty',
    summary: 'Worn surface · Big spin turn',
    bounceFactor: 0.9,
    seamTurnFactor: 1.78,
    swingFactor: 0.92,
    pitchTint: 0xe3c8a1,
  },
];

export const WEATHER_SPECS: WeatherSpec[] = [
  {
    id: 'clear',
    label: 'Clear',
    summary: 'Crisp visibility · Standard swing',
    swingBonus: 1.0,
    windDriftX: 0.0,
    fogDensityScale: 1.0,
  },
  {
    id: 'overcast',
    label: 'Overcast',
    summary: 'Cloud cover · +35% air swing',
    swingBonus: 1.35,
    windDriftX: -0.06,
    fogDensityScale: 1.35,
  },
  {
    id: 'humid',
    label: 'Humid',
    summary: 'Dense air · +25% swing & haze',
    swingBonus: 1.25,
    windDriftX: 0.04,
    fogDensityScale: 1.25,
  },
  {
    id: 'breezy',
    label: 'Breezy',
    summary: 'Crosswind drift · Late movement',
    swingBonus: 1.12,
    windDriftX: 0.34,
    fogDensityScale: 0.95,
  },
];

export const TIME_OF_DAY_SPECS: TimeOfDaySpec[] = [
  { id: 'day', label: 'Day', summary: 'Bright natural sun' },
  { id: 'twilight', label: 'Dusk', summary: 'Day/Night golden transition' },
  { id: 'night', label: 'Night', summary: 'Full stadium floodlights' },
];

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  mode: 'quick',
  overs: 20,
  homeTeamId: 'bangladesh',
  awayTeamId: 'india',
  battingFirstTeamId: 'bangladesh',
  stadiumId: 'dhaka',
  pitchCondition: 'flat',
  weatherCondition: 'clear',
  timeOfDay: 'day',
  cameraPerspective: 'tpp',
};

export function getTeamById(id: string): CricketTeamSpec {
  return CRICKET_TEAMS.find((t) => t.id === id) ?? CRICKET_TEAMS[0];
}

export function getStadiumById(id: StadiumId): StadiumSpec {
  return STADIUM_SPECS.find((s) => s.id === id) ?? STADIUM_SPECS[0];
}

export function getPitchById(id: PitchCondition): PitchSpec {
  return PITCH_SPECS.find((p) => p.id === id) ?? PITCH_SPECS[0];
}

export function getWeatherById(id: WeatherCondition): WeatherSpec {
  return WEATHER_SPECS.find((w) => w.id === id) ?? WEATHER_SPECS[0];
}

export const DEFAULT_TARGET_RUNS = 148;
export const DEFAULT_TOTAL_OVERS = 20;

export function computeMatchTarget(
  overs: MatchOvers,
  pitchCondition: PitchCondition,
  stadiumId: StadiumId,
): number {
  const baseRunRate =
    overs === 2 ? 10.5 : overs === 5 ? 9.4 : overs === 10 ? 8.6 : overs === 20 ? 7.8 : 5.6;
  const pitchAdj =
    pitchCondition === 'flat'
      ? 1.06
      : pitchCondition === 'dry'
        ? 1.02
        : pitchCondition === 'green'
          ? 0.92
          : 0.88;
  const stadiumAdj = stadiumId === 'chattogram' ? 1.05 : stadiumId === 'sylhet' ? 0.96 : 1.0;
  return Math.max(14, Math.round(overs * baseRunRate * pitchAdj * stadiumAdj));
}

export function createScoreFromConfig(config: MatchConfig): MatchScore {
  return {
    innings: 1,
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: 0,
    extrasBreakdown: {
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
      penalties: 0,
    },
    partnership: {
      runs: 0,
      balls: 0,
    },
    targetRuns: null,
    firstInnings: null,
    totalOvers: config.mode === 'practice' ? 99 : config.overs,
    currentOverLog: [],
    reviewsRemaining: {
      batting: 2,
      bowling: 2,
    },
  };
}

export function createSecondInningsScore(
  config: MatchConfig,
  firstInnings: FirstInningsSummary,
): MatchScore {
  return {
    innings: 2,
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: 0,
    extrasBreakdown: {
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
      penalties: 0,
    },
    partnership: {
      runs: 0,
      balls: 0,
    },
    targetRuns: firstInnings.runs + 1,
    firstInnings,
    totalOvers: config.mode === 'practice' ? 99 : config.overs,
    currentOverLog: [],
    reviewsRemaining: {
      batting: 2,
      bowling: 2,
    },
  };
}

export function createRosterForTeams(
  battingTeamId: string,
  bowlingTeamId: string,
): MatchRosterState {
  const battingSpec = getTeamById(battingTeamId);
  const bowlingSpec = getTeamById(bowlingTeamId);

  return {
    battingTeam: battingSpec.name,
    battingShort: battingSpec.shortName,
    bowlingTeam: bowlingSpec.name,
    bowlingShort: bowlingSpec.shortName,
    batters: battingSpec.batters.map((b) => ({
      ...b,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissal: 'not out',
    })),
    bowlers: bowlingSpec.bowlers.map((w) => ({
      ...w,
      balls: 0,
      runs: 0,
      wickets: 0,
      wides: 0,
      noBalls: 0,
    })),
    strikerIdx: 0,
    nonStrikerIdx: 1,
    bowlerIdx: 0,
  };
}

export function createRosterFromConfig(config: MatchConfig): MatchRosterState {
  const bowlingTeamId =
    config.battingFirstTeamId === config.homeTeamId ? config.awayTeamId : config.homeTeamId;
  return createRosterForTeams(config.battingFirstTeamId, bowlingTeamId);
}

export function createSecondInningsRoster(config: MatchConfig): MatchRosterState {
  const secondBattingTeamId =
    config.battingFirstTeamId === config.homeTeamId ? config.awayTeamId : config.homeTeamId;
  const secondBowlingTeamId = config.battingFirstTeamId;
  return createRosterForTeams(secondBattingTeamId, secondBowlingTeamId);
}

export function buildFirstInningsSummary(
  config: MatchConfig,
  score: MatchScore,
  roster: MatchRosterState,
): FirstInningsSummary {
  const topBatter = [...roster.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const topBowler = [...roster.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  return {
    teamId: config.battingFirstTeamId,
    teamName: roster.battingTeam,
    shortName: roster.battingShort,
    runs: score.runs,
    wickets: score.wickets,
    balls: score.balls,
    extras: score.extras,
    topBatterText: topBatter ? `${topBatter.name} ${topBatter.runs}(${topBatter.balls})` : '—',
    topBowlerText: topBowler
      ? `${topBowler.name} ${topBowler.wickets}-${topBowler.runs}`
      : '—',
  };
}

export function createTournamentState(userTeamId: string, overs: MatchOvers): TournamentState {
  const others = CRICKET_TEAMS.filter((t) => t.id !== userTeamId);
  const sf1Opp = others[0] ?? CRICKET_TEAMS[1];
  const sf2A = others[1] ?? CRICKET_TEAMS[2];
  const sf2B = others[2] ?? CRICKET_TEAMS[3];
  return {
    userTeamId,
    overs,
    stage: 'semi',
    activeFixtureId: 'sf1',
    fixtures: [
      {
        id: 'sf1',
        round: 'semi',
        label: 'Semi-Final 1',
        teamAId: userTeamId,
        teamBId: sf1Opp.id,
        stadiumId: 'chattogram',
        winnerId: null,
        summary: 'Scheduled',
      },
      {
        id: 'sf2',
        round: 'semi',
        label: 'Semi-Final 2',
        teamAId: sf2A.id,
        teamBId: sf2B.id,
        stadiumId: 'sylhet',
        winnerId: null,
        summary: 'AI Qualifier',
      },
      {
        id: 'final',
        round: 'final',
        label: 'Grand Final',
        teamAId: userTeamId,
        teamBId: sf2A.id,
        stadiumId: 'dhaka',
        winnerId: null,
        summary: 'Winner SF1 vs Winner SF2',
      },
    ],
  };
}

export function createInitialScore(): MatchScore {
  return createScoreFromConfig(DEFAULT_MATCH_CONFIG);
}

export function createInitialRoster(): MatchRosterState {
  return createRosterFromConfig(DEFAULT_MATCH_CONFIG);
}

export function formatOvers(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export function formatStrikeRate(runs: number, balls: number): string {
  if (balls === 0) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
}

export function formatEconomy(runs: number, balls: number): string {
  if (balls === 0) return '0.00';
  return ((runs / balls) * 6).toFixed(2);
}

export function formatCurrentRunRate(runs: number, balls: number): string {
  if (balls === 0) return '0.00';
  return ((runs / balls) * 6).toFixed(2);
}

export function formatRequiredRunRate(
  runs: number,
  balls: number,
  targetRuns: number | null,
  totalOvers: number,
): string {
  if (targetRuns === null) return '--';
  const runsNeeded = Math.max(0, targetRuns - runs);
  if (runsNeeded === 0) return '0.00';
  const ballsRemaining = Math.max(0, totalOvers * 6 - balls);
  if (ballsRemaining === 0) return '--';
  return ((runsNeeded / ballsRemaining) * 6).toFixed(2);
}

export const THIRTY_YARD_RADIUS_M = 27.43;
export const NORTH_STUMP_Z = -10.06;
export const SOUTH_STUMP_Z = 10.06;

/**
 * Checks whether world coordinate (x, z) lies inside the official 30-yard (27.43m)
 * stadium fielding restriction oval formed by semi-circles around each set of stumps.
 */
export function isInsideThirtyYardCircle(x: number, z: number): boolean {
  if (z < NORTH_STUMP_Z) {
    return Math.hypot(x, z - NORTH_STUMP_Z) <= THIRTY_YARD_RADIUS_M;
  }
  if (z > SOUTH_STUMP_Z) {
    return Math.hypot(x, z - SOUTH_STUMP_Z) <= THIRTY_YARD_RADIUS_M;
  }
  return Math.abs(x) <= THIRTY_YARD_RADIUS_M;
}

/**
 * Dynamically calculates the active Powerplay / match phase and fielding restriction
 * for any match length (2, 5, 10, 20, 50 overs, or practice).
 * Uses official ICC rules for 20-over (T20) and 50-over (ODI), and balanced custom
 * rules for 2, 5, and 10 over formats.
 */
export function computePowerplayPhase(
  totalOvers: number,
  ballsBowled: number,
  isPractice: boolean,
  outsideCircleCount = 0,
): PowerplayPhaseInfo {
  const safeOvers = Math.max(1, totalOvers);
  const currentOver = Math.min(safeOvers, Math.floor(Math.max(0, ballsBowled) / 6) + 1);

  if (isPractice) {
    return {
      stageId: 'PRACTICE',
      shortLabel: 'NETS',
      label: 'Practice Nets',
      isPowerplay: false,
      currentOver,
      startOver: 1,
      endOver: safeOvers,
      maxOutsideCircle: 4,
      minInsideCircle: 5,
      outsideCircleCount,
    };
  }

  // Official ICC Men's ODI Rules (50 Overs): P1 (1-10 max 2), P2 (11-40 max 4), P3 (41-50 max 5)
  if (safeOvers === 50) {
    if (currentOver <= 10) {
      return {
        stageId: 'P1',
        shortLabel: 'P1',
        label: 'Powerplay 1 (Ov 1-10)',
        isPowerplay: true,
        currentOver,
        startOver: 1,
        endOver: 10,
        maxOutsideCircle: 2,
        minInsideCircle: 7,
        outsideCircleCount,
      };
    }
    if (currentOver <= 40) {
      return {
        stageId: 'P2',
        shortLabel: 'P2',
        label: 'Powerplay 2 (Ov 11-40)',
        isPowerplay: true,
        currentOver,
        startOver: 11,
        endOver: 40,
        maxOutsideCircle: 4,
        minInsideCircle: 5,
        outsideCircleCount,
      };
    }
    return {
      stageId: 'P3',
      shortLabel: 'P3',
      label: 'Powerplay 3 (Ov 41-50)',
      isPowerplay: true,
      currentOver,
      startOver: 41,
      endOver: 50,
      maxOutsideCircle: 5,
      minInsideCircle: 4,
      outsideCircleCount,
    };
  }

  // Official ICC Men's T20I Rules (20 Overs): P1 (1-6 max 2), Middle (7-15 max 5), Death (16-20 max 5)
  if (safeOvers === 20) {
    if (currentOver <= 6) {
      return {
        stageId: 'P1',
        shortLabel: 'P1',
        label: 'Powerplay (Ov 1-6)',
        isPowerplay: true,
        currentOver,
        startOver: 1,
        endOver: 6,
        maxOutsideCircle: 2,
        minInsideCircle: 7,
        outsideCircleCount,
      };
    }
    if (currentOver <= 15) {
      return {
        stageId: 'MIDDLE',
        shortLabel: 'MID',
        label: 'Middle Overs (Ov 7-15)',
        isPowerplay: false,
        currentOver,
        startOver: 7,
        endOver: 15,
        maxOutsideCircle: 5,
        minInsideCircle: 4,
        outsideCircleCount,
      };
    }
    return {
      stageId: 'DEATH',
      shortLabel: 'DEATH',
      label: 'Death Overs (Ov 16-20)',
      isPowerplay: false,
      currentOver,
      startOver: 16,
      endOver: 20,
      maxOutsideCircle: 5,
      minInsideCircle: 4,
      outsideCircleCount,
    };
  }

  // Balanced T10 Format (10 Overs): P1 (1-3 max 2), Middle (4-7 max 4), Death (8-10 max 5)
  if (safeOvers === 10) {
    if (currentOver <= 3) {
      return {
        stageId: 'P1',
        shortLabel: 'P1',
        label: 'Powerplay 1 (Ov 1-3)',
        isPowerplay: true,
        currentOver,
        startOver: 1,
        endOver: 3,
        maxOutsideCircle: 2,
        minInsideCircle: 7,
        outsideCircleCount,
      };
    }
    if (currentOver <= 7) {
      return {
        stageId: 'MIDDLE',
        shortLabel: 'MID',
        label: 'Middle Overs (Ov 4-7)',
        isPowerplay: false,
        currentOver,
        startOver: 4,
        endOver: 7,
        maxOutsideCircle: 4,
        minInsideCircle: 5,
        outsideCircleCount,
      };
    }
    return {
      stageId: 'DEATH',
      shortLabel: 'DEATH',
      label: 'Death Overs (Ov 8-10)',
      isPowerplay: false,
      currentOver,
      startOver: 8,
      endOver: 10,
      maxOutsideCircle: 5,
      minInsideCircle: 4,
      outsideCircleCount,
    };
  }

  // Balanced T5 Short Format (5 Overs): P1 (1-2 max 2), Middle (3 max 4), Death (4-5 max 5)
  if (safeOvers === 5) {
    if (currentOver <= 2) {
      return {
        stageId: 'P1',
        shortLabel: 'P1',
        label: 'Powerplay 1 (Ov 1-2)',
        isPowerplay: true,
        currentOver,
        startOver: 1,
        endOver: 2,
        maxOutsideCircle: 2,
        minInsideCircle: 7,
        outsideCircleCount,
      };
    }
    if (currentOver === 3) {
      return {
        stageId: 'MIDDLE',
        shortLabel: 'MID',
        label: 'Middle Over (Ov 3)',
        isPowerplay: false,
        currentOver,
        startOver: 3,
        endOver: 3,
        maxOutsideCircle: 4,
        minInsideCircle: 5,
        outsideCircleCount,
      };
    }
    return {
      stageId: 'DEATH',
      shortLabel: 'DEATH',
      label: 'Death Overs (Ov 4-5)',
      isPowerplay: false,
      currentOver,
      startOver: 4,
      endOver: 5,
      maxOutsideCircle: 5,
      minInsideCircle: 4,
      outsideCircleCount,
    };
  }

  // Balanced 2-Over Sprint Format: P1 (Ov 1 max 2), Final Over (Ov 2 max 4)
  if (safeOvers === 2) {
    if (currentOver === 1) {
      return {
        stageId: 'P1',
        shortLabel: 'P1',
        label: 'Powerplay 1 (Ov 1)',
        isPowerplay: true,
        currentOver,
        startOver: 1,
        endOver: 1,
        maxOutsideCircle: 2,
        minInsideCircle: 7,
        outsideCircleCount,
      };
    }
    return {
      stageId: 'DEATH',
      shortLabel: 'DEATH',
      label: 'Final Over (Ov 2)',
      isPowerplay: false,
      currentOver,
      startOver: 2,
      endOver: 2,
      maxOutsideCircle: 4,
      minInsideCircle: 5,
      outsideCircleCount,
    };
  }

  // Dynamic proportional fallback for any custom over length
  const p1End = Math.max(1, Math.round(safeOvers * 0.3));
  const midEnd = Math.max(p1End, Math.round(safeOvers * 0.72));
  if (currentOver <= p1End) {
    return {
      stageId: 'P1',
      shortLabel: 'P1',
      label: p1End === 1 ? 'Powerplay 1 (Ov 1)' : `Powerplay 1 (Ov 1-${p1End})`,
      isPowerplay: true,
      currentOver,
      startOver: 1,
      endOver: p1End,
      maxOutsideCircle: 2,
      minInsideCircle: 7,
      outsideCircleCount,
    };
  }
  if (currentOver <= midEnd && midEnd < safeOvers) {
    return {
      stageId: 'MIDDLE',
      shortLabel: 'MID',
      label: `Middle Overs (Ov ${p1End + 1}-${midEnd})`,
      isPowerplay: false,
      currentOver,
      startOver: p1End + 1,
      endOver: midEnd,
      maxOutsideCircle: 4,
      minInsideCircle: 5,
      outsideCircleCount,
    };
  }
  const deathStart = midEnd < safeOvers ? midEnd + 1 : p1End + 1;
  return {
    stageId: 'DEATH',
    shortLabel: 'DEATH',
    label:
      deathStart === safeOvers
        ? `Final Over (Ov ${safeOvers})`
        : `Death Overs (Ov ${deathStart}-${safeOvers})`,
    isPowerplay: false,
    currentOver,
    startOver: deathStart,
    endOver: safeOvers,
    maxOutsideCircle: 5,
    minInsideCircle: 4,
    outsideCircleCount,
  };
}

export function describePowerplaySummary(overs: MatchOvers): string {
  switch (overs) {
    case 2:
      return 'P1: Ov 1 (Max 2 out) · Final: Ov 2 (Max 4 out)';
    case 5:
      return 'P1: Ov 1-2 (Max 2 out) · Mid: Ov 3 (Max 4 out) · Death: Ov 4-5 (Max 5 out)';
    case 10:
      return 'P1: Ov 1-3 (Max 2 out) · Mid: Ov 4-7 (Max 4 out) · Death: Ov 8-10 (Max 5 out)';
    case 20:
      return 'ICC T20 · P1: Ov 1-6 (Max 2 out) · Post-PP: Ov 7-20 (Max 5 out)';
    case 50:
      return 'ICC ODI · P1: 1-10 (2 out) · P2: 11-40 (4 out) · P3: 41-50 (5 out)';
  }
}

function clampInsideThirtyYard(x: number, z: number): [number, number] {
  const maxR = 24.4;
  const anchorZ = z < NORTH_STUMP_Z ? NORTH_STUMP_Z : z > SOUTH_STUMP_Z ? SOUTH_STUMP_Z : z;
  const dz = z - anchorZ;
  const d = Math.hypot(x, dz);
  if (d <= maxR) return [x, z];
  const s = maxR / Math.max(0.01, d);
  return [x * s, anchorZ + dz * s];
}

function clampOutsideCircleInsideBoundary(
  x: number,
  z: number,
  boundaryRx: number,
  boundaryRz: number,
): [number, number] {
  const anchorZ = z < NORTH_STUMP_Z ? NORTH_STUMP_Z : z > SOUTH_STUMP_Z ? SOUTH_STUMP_Z : z;
  const dz = z - anchorZ;
  const d = Math.hypot(x, dz);
  let nx = x;
  let nz = z;
  const minOutsideR = 32.0;
  if (d < minOutsideR) {
    const s = minOutsideR / Math.max(0.01, d);
    nx = x * s;
    nz = anchorZ + dz * s;
  }
  const safeRx = Math.max(36, boundaryRx - 5.2);
  const safeRz = Math.max(38, boundaryRz - 5.2);
  const ell = Math.hypot(nx / safeRx, nz / safeRz);
  if (ell > 0.92) {
    const scale = 0.92 / ell;
    nx *= scale;
    nz *= scale;
  }
  return [nx, nz];
}

/**
 * Computes tactical 9-outfielder coordinates tailored to the active Powerplay phase,
 * bowling style (pace vs spin), pitch condition, and stadium boundary dimensions.
 * Strictly enforces the 30-yard circle restriction (`outsideCount <= phase.maxOutsideCircle`).
 */
export function computeDynamicFieldPlacements(params: {
  phase: PowerplayPhaseInfo;
  bowlingType: BowlingType;
  pitchCondition: PitchCondition;
  boundaryRx: number;
  boundaryRz: number;
}): { coords: [number, number][]; outsideCount: number } {
  const { phase, bowlingType, pitchCondition, boundaryRx, boundaryRz } = params;
  const isPace = bowlingType === 'fast' || bowlingType === 'medium';
  const maxOut = phase.maxOutsideCircle;
  const rx = boundaryRx;
  const rz = boundaryRz;

  let insideSlots: [number, number][];
  let outsideSlots: [number, number][];

  if (maxOut <= 2) {
    // Powerplay 1 (Max 2 outside 30-yard circle, 7 inside ring)
    if (isPace) {
      const hasSecondSlip = pitchCondition === 'green' || pitchCondition === 'dry';
      insideSlots = [
        [-1.55, -12.3], // 1st Slip
        hasSecondSlip ? [-3.1, -11.9] : [-13.5, -13.2], // 2nd Slip / Gully
        [-18.8, -6.2], // Point
        [-19.4, 2.2], // Cover
        [-10.8, 13.0], // Mid-off
        [10.8, 13.4], // Mid-on
        [18.6, -1.8], // Mid-wicket
      ];
      outsideSlots = [
        [0.54 * rx, -0.54 * rz], // Deep Fine Leg
        [0.68 * rx, -0.14 * rz], // Deep Square Leg
      ];
    } else {
      insideSlots = [
        [-1.4, -11.8], // Slip
        [-14.8, -10.5], // Backward Point
        [-19.2, -1.5], // Cover
        [-10.2, 13.6], // Mid-off
        [9.8, 13.8], // Mid-on
        [17.6, -1.2], // Mid-wicket
        [13.4, -14.8], // Short Fine Leg
      ];
      outsideSlots = [
        [0.3 * rx, 0.72 * rz], // Long-on
        [0.68 * rx, 0.14 * rz], // Deep Mid-wicket
      ];
    }
  } else if (maxOut <= 4) {
    // Middle Overs / ODI P2 / 2-over Death (Max 4 outside, 5 inside ring)
    if (isPace) {
      insideSlots = [
        [-14.2, -12.4], // Backward Point / Short Third
        [-18.8, -1.2], // Cover
        [-10.4, 13.4], // Mid-off
        [10.4, 13.6], // Mid-on
        [17.8, -7.8], // Square Leg
      ];
      outsideSlots = [
        [-0.62 * rx, -0.42 * rz], // Deep Third Man
        [-0.66 * rx, 0.22 * rz], // Deep Extra Cover
        [0.68 * rx, 0.18 * rz], // Deep Mid-wicket
        [0.52 * rx, -0.54 * rz], // Deep Fine Leg
      ];
    } else {
      insideSlots = [
        [-16.2, -8.8], // Point
        [-17.4, 1.8], // Extra Cover
        [-9.8, 13.8], // Mid-off
        [10.2, 13.8], // Mid-on
        [13.2, -14.2], // Short Fine Leg
      ];
      outsideSlots = [
        [-0.32 * rx, 0.72 * rz], // Long-off
        [0.32 * rx, 0.72 * rz], // Long-on
        [-0.68 * rx, 0.16 * rz], // Deep Cover
        [0.68 * rx, 0.16 * rz], // Deep Mid-wicket
      ];
    }
  } else {
    // Death Overs / ODI P3 / T20 Post-PP (Max 5 outside, 4 inside ring)
    insideSlots = [
      [-14.6, -11.4], // Short Third / Backward Point
      [-17.8, -1.0], // Cover
      [10.5, 13.2], // Mid-on
      [16.8, -9.6], // Short Fine / Square Leg
    ];
    outsideSlots = isPace
      ? [
          [-0.32 * rx, 0.72 * rz], // Long-off
          [0.32 * rx, 0.72 * rz], // Long-on
          [-0.7 * rx, 0.12 * rz], // Deep Cover
          [0.7 * rx, 0.12 * rz], // Deep Mid-wicket
          [0.54 * rx, -0.54 * rz], // Deep Fine Leg
        ]
      : [
          [-0.3 * rx, 0.74 * rz], // Long-off
          [0.3 * rx, 0.74 * rz], // Long-on
          [-0.7 * rx, -0.06 * rz], // Deep Point / Sweeper Cover
          [0.7 * rx, 0.08 * rz], // Deep Mid-wicket
          [0.56 * rx, -0.48 * rz], // Deep Backward Square
        ];
  }

  const coords: [number, number][] = [];
  for (const [ix, iz] of insideSlots) {
    coords.push(clampInsideThirtyYard(ix, iz));
  }
  for (const [ox, oz] of outsideSlots) {
    coords.push(clampOutsideCircleInsideBoundary(ox, oz, rx, rz));
  }

  // Enforce strict cap on fielders outside 30-yard circle
  let outsideCount = 0;
  for (let i = 0; i < coords.length; i++) {
    const [fx, fz] = coords[i];
    if (!isInsideThirtyYardCircle(fx, fz)) {
      if (outsideCount < maxOut) {
        outsideCount += 1;
      } else {
        coords[i] = clampInsideThirtyYard(fx * 0.55, fz * 0.55);
      }
    }
  }

  return { coords: coords.slice(0, 9), outsideCount };
}

export function createDefaultRadarState(config: MatchConfig = DEFAULT_MATCH_CONFIG): FieldRadarState {
  const stadium = getStadiumById(config.stadiumId);
  const rx = stadium.boundaryRx;
  const rz = stadium.boundaryRz;
  const phase = computePowerplayPhase(
    config.mode === 'practice' ? 99 : config.overs,
    0,
    config.mode === 'practice',
  );
  const { coords } = computeDynamicFieldPlacements({
    phase,
    bowlingType: 'fast',
    pitchCondition: config.pitchCondition,
    boundaryRx: rx,
    boundaryRz: rz,
  });

  return {
    fielders: coords.map(([x, z]) => ({ x: x / rx, z: z / rz })),
    keeper: { x: 0, z: -12.85 / rz },
    bowler: { x: -0.34 / rx, z: 21.5 / rz },
    striker: { x: 0.24 / rx, z: -8.84 / rz },
    nonStriker: { x: 0.85 / rx, z: 8.84 / rz },
    ball: { x: -0.34 / rx, z: 21.5 / rz, active: false },
    circleNormX: THIRTY_YARD_RADIUS_M / rx,
    circleNormZ: THIRTY_YARD_RADIUS_M / rz,
    northStumpNormZ: NORTH_STUMP_Z / rz,
    southStumpNormZ: SOUTH_STUMP_Z / rz,
  };
}

