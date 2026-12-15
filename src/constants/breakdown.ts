import { NecessaryBreakdown, FacultativeBreakdown, SavingsProfile } from '@/types';

export interface SavingsProfileConfig {
  readonly key: SavingsProfile;
  readonly label: string;
  readonly exponent: number;
  readonly zeroNecessaryRate: number;
  readonly description: string;
}

export const DEFAULT_SAVINGS_PROFILE: SavingsProfile = 'balanced';

export const SAVINGS_PROFILES: Record<SavingsProfile, SavingsProfileConfig> = {
  comfort: {
    key: 'comfort',
    label: 'Confort',
    exponent: 0.35,
    zeroNecessaryRate: 0.6,
    description: 'Plus de marge plaisir au quotidien',
  },
  balanced: {
    key: 'balanced',
    label: 'Équilibré',
    exponent: 0.5,
    zeroNecessaryRate: 0.75,
    description: 'Formule progressive √(R × N)',
  },
  ambitious: {
    key: 'ambitious',
    label: 'Ambitieux',
    exponent: 0.7,
    zeroNecessaryRate: 0.85,
    description: "Accélère l'épargne et le fonds d'urgence",
  },
};

// Poids en pourcentage pour le Nécessaire (Seuil de survie)
export const NECESSARY_CONFIG = [
  { key: 'groceries', label: 'Course (Alimentation/Entretien)', percent: 49, icon: 'cart-outline', color: '#059669' },
  { key: 'transport', label: 'Transports (Essence/Tickets)', percent: 37, icon: 'car-outline', color: '#2563eb' },
  { key: 'hygiene', label: 'Hygiène & Santé', percent: 14, icon: 'medkit-outline', color: '#0d9488' },
] as const;

// Poids en pourcentage pour le Facultatif (Budget Plaisir)
export const FACULTATIVE_CONFIG = [
  { key: 'leisure', label: 'Activité, Loisir & Culture', percent: 37, icon: 'film-outline', color: '#d9822b' },
  { key: 'restaurants', label: 'Resto, Cafés', percent: 26, icon: 'restaurant-outline', color: '#ea580c' },
  { key: 'clothing', label: 'Habillement', percent: 21, icon: 'shirt-outline', color: '#8557a5' },
  { key: 'misc', label: 'Divers & Imprévus', percent: 16, icon: 'sparkles-outline', color: '#64748b' },
] as const;

/**
 * Distributes a euro amount across percentage weights using the largest remainder method
 * so the sum of rounded allocations matches the rounded total strictly to the cent.
 */
function allocateByPercentages(totalAmount: number, percents: readonly number[]): number[] {
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || percents.length === 0) {
    return percents.map(() => 0);
  }
  const totalCents = Math.round(totalAmount * 100);
  const exactShares = percents.map((percent) => (totalCents * percent) / 100);
  const flooredCents = exactShares.map((share) => Math.floor(share));
  const remainderCents = totalCents - flooredCents.reduce((sum, val) => sum + val, 0);

  const rankedIndices = exactShares
    .map((share, index) => ({ index, remainder: share - flooredCents[index] }))
    .sort((a, b) => b.remainder - a.remainder);

  for (let i = 0; i < remainderCents; i++) {
    flooredCents[rankedIndices[i % rankedIndices.length].index] += 1;
  }

  return flooredCents.map((cents) => cents / 100);
}

// Calcul automatique de la ventilation du Nécessaire
export function computeNecessaryBreakdown(totalAmount: number): NecessaryBreakdown {
  const safeTotal = Number.isFinite(totalAmount) && totalAmount > 0
    ? Math.round(totalAmount * 100) / 100
    : 0;
  const [groceries, transport, hygiene] = allocateByPercentages(safeTotal, [49, 37, 14]);
  return {
    groceries,
    transport,
    hygiene,
    total: safeTotal,
  };
}

// Calcul automatique de la ventilation du Facultatif
export function computeFacultativeBreakdown(totalAmount: number): FacultativeBreakdown {
  const safeTotal = Number.isFinite(totalAmount) && totalAmount > 0
    ? Math.round(totalAmount * 100) / 100
    : 0;
  const [leisure, restaurants, clothing, misc] = allocateByPercentages(safeTotal, [37, 26, 21, 16]);
  return {
    leisure,
    restaurants,
    clothing,
    misc,
    total: safeTotal,
  };
}

/**
 * Computes progressive savings via weighted geometric mean:
 * Checking = R^(1 - p) * N^p, Savings = R - Checking.
 * When N <= 0 (e.g. one-time windfalls), applies the profile's zeroNecessaryRate.
 */
export function computeSavings(
  resteAVivre: number,
  totalNecessaire: number,
  profile: SavingsProfile = DEFAULT_SAVINGS_PROFILE
): number {
  if (!Number.isFinite(resteAVivre) || resteAVivre <= 0) return 0;
  const config = SAVINGS_PROFILES[profile] ?? SAVINGS_PROFILES.balanced;

  if (!Number.isFinite(totalNecessaire) || totalNecessaire <= 0) {
    return Math.round(resteAVivre * config.zeroNecessaryRate * 100) / 100;
  }
  if (resteAVivre <= totalNecessaire) return 0;

  const checkingRaw =
    Math.pow(resteAVivre, 1 - config.exponent) * Math.pow(totalNecessaire, config.exponent);
  return Math.max(0, Math.round((resteAVivre - checkingRaw) * 100) / 100);
}

export interface CheckingSplit {
  readonly variableExpenses: number;
  readonly leisure: number;
  readonly total: number;
}

/**
 * Dissociates the checking account amount into essential variable expenses
 * and discretionary leisure budget, preserving variableExpenses + leisure === total.
 */
export function computeCheckingSplit(
  checkingAmount: number,
  totalNecessaire: number
): CheckingSplit {
  const safeChecking =
    Number.isFinite(checkingAmount) && checkingAmount > 0
      ? Math.round(checkingAmount * 100) / 100
      : 0;
  const safeNecessary =
    Number.isFinite(totalNecessaire) && totalNecessaire > 0
      ? Math.round(totalNecessaire * 100) / 100
      : 0;
  const variableExpenses = Math.min(safeChecking, safeNecessary);
  const leisure = Math.max(0, Math.round((safeChecking - variableExpenses) * 100) / 100);

  return {
    variableExpenses,
    leisure,
    total: safeChecking,
  };
}
