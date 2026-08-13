import type { CardConfig } from '@/lib/contract';

/**
 * Illustrative shops, authored so the landing can show real cards instead of grey placeholders.
 * None of these businesses exist — every surface that renders them says so. Replace before launch
 * if real shops ever agree to be named.
 *
 * `reward` is what a full card buys. On a real shop it is an offer on the board, not part of the
 * config — here it is beside it, because there is no board to read it from.
 */
export const TRADES: { trade: string; reward: string; config: CardConfig }[] = [
  {
    trade: 'Coffee',
    reward: 'Your ninth coffee is on us',
    config: { name: 'Nino Coffee', color: '#4A2C1D', icon: '☕', goal: 8 },
  },
  {
    trade: 'Bakery',
    reward: 'A dozen croissants, free',
    config: { name: 'Rosa Bakery', color: '#E08A0B', icon: '🥐', goal: 10 },
  },
  {
    trade: 'Barber',
    reward: 'Your seventh cut, on the house',
    config: { name: 'Ortiz Barbers', color: '#17181C', icon: '✂️', goal: 6 },
  },
  {
    trade: 'Bar',
    reward: 'A round of the house lager',
    config: { name: 'The Trinity Bar', color: '#0E6E72', icon: '🍺', goal: 12 },
  },
  {
    trade: 'Bookshop',
    reward: 'Any paperback on the front table',
    config: { name: 'Seaside Books', color: '#6B2D5B', icon: '📚', goal: 10 },
  },
  {
    trade: 'Ice cream',
    reward: 'A double scoop, yours',
    config: { name: "Lupe's Ice Cream", color: '#C0392B', icon: '🍦', goal: 10 },
  },
  {
    trade: 'Florist',
    reward: 'A bunch on your eighth visit',
    config: { name: 'Sky Flowers', color: '#5A6B32', icon: '🌸', goal: 7 },
  },
  {
    trade: 'Laundry',
    reward: 'One load washed, free',
    config: { name: 'South Street Laundry', color: '#16604A', icon: '🧺', goal: 9 },
  },
];
