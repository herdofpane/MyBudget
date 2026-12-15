import {
  computeCheckingSplit,
  computeSavings,
  DEFAULT_SAVINGS_PROFILE,
  SAVINGS_PROFILES,
} from '@/constants/breakdown';
import { BudgetData, FixedExpenseItem, VariableCategory } from '@/types';
import { isChargeActiveInMonth } from '@/utils/fixed-expenses';

/**
 * Escapes and sanitizes a CSV field for RFC-4180 compliance.
 */
function sanitizeCsvCell(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '""';
  const str = String(value).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Generates an RFC-4180 compliant CSV string containing the entire budget breakdown.
 */
export function generateBudgetCsv(
  budget: BudgetData,
  fixedExpenses: FixedExpenseItem[],
  variableCategories: VariableCategory[]
): string {
  const lines: string[] = [];

  const activeFixedTotal =
    Math.round(
      fixedExpenses
        .filter((item) => isChargeActiveInMonth(item))
        .reduce((sum, item) => sum + item.amount, 0) * 100
    ) / 100;
  const variableTotal =
    Math.round(
      variableCategories.reduce((sum, cat) => sum + (cat.estimatedBudget || 0), 0) * 100
    ) / 100;
  const effectiveNecessary =
    budget.isCustomTargetNecessary && budget.targetNecessary !== undefined
      ? budget.targetNecessary
      : variableTotal;
  const profile = budget.savingsProfile ?? DEFAULT_SAVINGS_PROFILE;
  const profileLabel = (SAVINGS_PROFILES[profile] ?? SAVINGS_PROFILES.balanced).label;
  const resteAVivre = Math.round((budget.income - activeFixedTotal) * 100) / 100;
  const epargne = computeSavings(resteAVivre, effectiveNecessary, profile);
  const courant = Math.max(0, Math.round((resteAVivre - epargne) * 100) / 100);
  const checkingSplit = computeCheckingSplit(courant, effectiveNecessary);

  // 1. Budget Header & Summary
  lines.push('--- SYNTHESE DU BUDGET ---');
  lines.push('Parametre,Montant');
  lines.push(`${sanitizeCsvCell('Revenu Net Mensuel')},${sanitizeCsvCell(budget.income)}`);
  lines.push(`${sanitizeCsvCell('Objectif Necessaire')},${sanitizeCsvCell(effectiveNecessary)}`);
  lines.push(`${sanitizeCsvCell('Profil Epargne')},${sanitizeCsvCell(profileLabel)}`);
  lines.push(`${sanitizeCsvCell('Compte Courant Conseille')},${sanitizeCsvCell(courant)}`);
  lines.push(`${sanitizeCsvCell('Part Charges Variables (Courant)')},${sanitizeCsvCell(checkingSplit.variableExpenses)}`);
  lines.push(`${sanitizeCsvCell('Part Loisirs (Courant)')},${sanitizeCsvCell(checkingSplit.leisure)}`);
  lines.push(`${sanitizeCsvCell('Epargne Conseillee')},${sanitizeCsvCell(epargne)}`);
  lines.push('');

  // 2. Fixed Expenses Table
  lines.push('--- CHARGES FIXES & EMPRUNTS ---');
  lines.push('Nom,Montant Mensuel,Categorie,Type,Mois Debut,Duree Totale (Mois)');
  for (const item of fixedExpenses) {
    lines.push([
      sanitizeCsvCell((item as any).label || (item as any).name || ''),
      sanitizeCsvCell(item.amount),
      sanitizeCsvCell(item.category),
      sanitizeCsvCell(item.isCredit ? 'Credit' : 'Charge Recurrente'),
      sanitizeCsvCell(item.startMonth || item.targetMonth || 'Permanent'),
      sanitizeCsvCell(item.durationMonths || 'Permanent'),
    ].join(','));
  }
  lines.push('');

  // 3. Variable Categories Table
  lines.push('--- CHARGES VARIABLES & LISSAGE ---');
  lines.push('Categorie,Montant Mensuel Lisse,Duree Lissage (Mois)');
  for (const cat of variableCategories) {
    lines.push([
      sanitizeCsvCell((cat as any).label || (cat as any).name || ''),
      sanitizeCsvCell((cat as any).estimatedBudget || (cat as any).estimatedMonthly || 0),
      sanitizeCsvCell(cat.durationMonths || (cat as any).smoothingMonths || 1),
    ].join(','));
  }

  return lines.join('\r\n');
}

/**
 * Triggers a browser/device download of a text-based file (JSON or CSV).
 */
export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  if (typeof document === 'undefined') return;

  const blob = new Blob([content], { type: `${mimeType};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
