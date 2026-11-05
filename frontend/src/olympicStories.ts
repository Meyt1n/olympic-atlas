export type MedalCounts = [gold: number, silver: number, bronze: number]
export type MedalMetric = 'total' | 'gold' | 'silver' | 'bronze'

export interface JourneyPoint {
  medals: MedalCounts
  records: number | null
  recordNoc: string | null
}

export interface Journey {
  noc: string
  name: string
  special: boolean
  debut: number
  firstMedal: number | null
  editions: number
  firstMedalEdition: number | null
  points: (JourneyPoint | null)[]
}

export interface JourneyData {
  years: number[]
  cities: string[]
  aliases: Record<string, string>
  teams: Journey[]
  sources: {historical: string; paris: string}
}

export interface MapPoint {
  label: string
  coordinates: [longitude: number, latitude: number]
}

export interface AthleteStory {
  noc: string
  name: string
  latin: string
  result: string
  points: (MapPoint & {role: string; note: string})[]
  sources: {label: string; url: string}[]
}

export interface VenueStory {
  year: number
  sport: string
  label: string
  recordCity: string
  host: MapPoint
  venue: MapPoint
  note: string
  source: string
  records: number
  teams: number
}

export interface WeightEdition {
  year: number
  city: string
  men: string[]
  women: string[]
  source: string
}

export interface OlympicStories {
  weightlifting: WeightEdition[]
  cricket: {source: string; pastYear: number; futureYear: number; futureEvents: string[]; records: number; teams: number}
  athlete: AthleteStory
  venues: VenueStory[]
}

export const medalMetrics: {id: MedalMetric; label: string}[] = [
  {id: 'total', label: '总奖牌'},
  {id: 'gold', label: '金牌'},
  {id: 'silver', label: '银牌'},
  {id: 'bronze', label: '铜牌'},
]

export function medalTotal(point: JourneyPoint | null | undefined) {
  return point?.medals.reduce((sum, count) => sum + count, 0) ?? 0
}
