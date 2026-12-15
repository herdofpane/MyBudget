import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { colors, allocationColors } from '@/theme/colors';
import { formatEuro, formatEuroRound, formatPercent } from '@/constants/formatters';
import {
  computeCheckingSplit,
  DEFAULT_SAVINGS_PROFILE,
  SAVINGS_PROFILES,
} from '@/constants/breakdown';
import { SavingsProfile } from '@/types';

interface SimulationSummaryCardProps {
  isMonthly: boolean;
  currentIncome: number;
  parsedMonthlyFixed: number;
  monthlyResteAVivre: number;
  currentChecking: number;
  currentCheckingVariable?: number;
  currentCheckingLeisure?: number;
  currentEpargne: number;
  currentNecessary: number;
  currentBaseResteAVivre: number;
  savingsProfile?: SavingsProfile;
}

export function SimulationSummaryCard({
  isMonthly,
  currentIncome,
  parsedMonthlyFixed,
  monthlyResteAVivre,
  currentChecking,
  currentCheckingVariable,
  currentCheckingLeisure,
  currentEpargne,
  currentNecessary,
  currentBaseResteAVivre,
  savingsProfile = DEFAULT_SAVINGS_PROFILE,
}: SimulationSummaryCardProps) {
  const fallbackSplit = computeCheckingSplit(currentChecking, currentNecessary);
  const checkingVariable = currentCheckingVariable ?? fallbackSplit.variableExpenses;
  const checkingLeisure = currentCheckingLeisure ?? fallbackSplit.leisure;
  const profileConfig = SAVINGS_PROFILES[savingsProfile] ?? SAVINGS_PROFILES.balanced;
  const formulaLabel =
    currentNecessary <= 0
      ? `${Math.round(profileConfig.zeroNecessaryRate * 100)}% épargne (${profileConfig.label})`
      : savingsProfile === 'balanced'
      ? `√(${formatEuroRound(currentBaseResteAVivre)} × ${formatEuroRound(currentNecessary)})`
      : `${profileConfig.label} • R^${Math.round((1 - profileConfig.exponent) * 100)}% × N^${Math.round(profileConfig.exponent * 100)}%`;
  return (
    <Card className="bg-card rounded-2xl p-3 sm:p-3.5 border border-border shadow-xs gap-2">
      {/* EN-TÊTE DU BILAN */}
      <View className="flex-row items-center justify-between flex-wrap gap-1.5">
        <View className="flex-row items-center gap-1.5">
          <View className="w-6 h-6 rounded-lg bg-emerald-50 border border-emerald-200 items-center justify-center">
            <Ionicons name="bar-chart-outline" size={13} color={colors.accent} />
          </View>
          <Text className="text-xs sm:text-sm font-black text-foreground tracking-tight">
            {isMonthly ? 'Bilan Mensuel Calculé' : 'Bilan du Revenu Ponctuel'}
          </Text>
        </View>

        <View className="bg-slate-100 px-2 py-0.5 rounded-full">
          <Text className="text-[10px] text-muted-foreground font-semibold">
            {isMonthly
              ? `Reste : ${formatEuro(monthlyResteAVivre)}`
              : `Total : ${formatEuro(currentIncome)}`}
          </Text>
        </View>
      </View>

      {/* RÉSULTATS CLÉS (COMPTE COURANT | ÉPARGNE) */}
      <View className="flex-row gap-2">
        {/* Pilier 1 : Compte Courant */}
        <View className="flex-1 min-w-0 rounded-xl p-2.5 border border-emerald-200/90 bg-emerald-50/70 justify-between gap-1">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1">
              <Ionicons name="card-outline" size={11} color={colors.accentDark} />
              <Text className="text-[10px] font-bold text-accentDark">Courant</Text>
            </View>
            <Text className="text-[9px] text-emerald-900 font-bold">
              {currentIncome > 0 ? formatPercent((currentChecking / currentIncome) * 100) : '0%'}
            </Text>
          </View>
          <View>
            <Text
              className="text-base sm:text-lg font-black text-accentDark tracking-tight"
              numberOfLines={1}>
              {formatEuro(currentChecking)}
            </Text>
            <Text className="text-[10px] font-semibold text-emerald-800/80">
              ≈ {formatEuroRound(currentChecking)}
            </Text>
          </View>
          <View className="gap-0.5 pt-1 border-t border-emerald-200/70">
            <View className="flex-row items-center justify-between gap-1">
              <View className="flex-row items-center gap-1 flex-1 min-w-0">
                <View
                  style={{ backgroundColor: allocationColors.variable }}
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                />
                <Text className="text-[9px] text-emerald-800 font-medium" numberOfLines={1}>
                  Variables
                </Text>
              </View>
              <Text className="text-[9px] text-emerald-950 font-bold shrink-0" numberOfLines={1}>
                {formatEuro(checkingVariable)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-1">
              <View className="flex-row items-center gap-1 flex-1 min-w-0">
                <View
                  style={{ backgroundColor: allocationColors.leisure }}
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                />
                <Text className="text-[9px] text-emerald-800 font-medium" numberOfLines={1}>
                  Loisirs
                </Text>
              </View>
              <Text className="text-[9px] text-emerald-950 font-bold shrink-0" numberOfLines={1}>
                {formatEuro(checkingLeisure)}
              </Text>
            </View>
          </View>
        </View>

        {/* Pilier 2 : Épargne */}
        <View className="flex-1 min-w-0 rounded-xl p-2.5 border border-indigo-200/90 bg-indigo-50/70 justify-between gap-1">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-1">
              <Ionicons name="sparkles-outline" size={11} color={colors.lavender} />
              <Text className="text-[10px] font-bold text-lavender">Épargne</Text>
            </View>
            <Text className="text-[9px] text-indigo-900 font-bold">
              {currentIncome > 0 ? formatPercent((currentEpargne / currentIncome) * 100) : '0%'}
            </Text>
          </View>
          <View>
            <Text
              className={`text-base sm:text-lg font-black tracking-tight ${
                currentEpargne >= 0 ? 'text-lavender' : 'text-danger'
              }`}
              numberOfLines={1}>
              {currentEpargne >= 0 ? '+' : ''}{formatEuro(currentEpargne)}
            </Text>
            <Text className="text-[10px] font-semibold text-indigo-700/80">
              ≈ {currentEpargne >= 0 ? '+' : ''}{formatEuroRound(currentEpargne)}
            </Text>
          </View>
          <Text className="text-[9px] text-indigo-700 font-medium">Épargne conseillée</Text>
        </View>
      </View>

      {/* Pilier 3 : Seuil Nécessaire & Formule condensée */}
      <View className="flex-row items-center justify-between flex-wrap gap-1.5 rounded-xl px-2.5 py-1.5 border border-slate-200/80 bg-slate-50">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="cart-outline" size={13} color="#D97706" />
          <Text className="text-[11px] font-bold text-foreground">Total Nécessaire :</Text>
          <Text className="text-xs font-black text-foreground">
            {formatEuro(currentNecessary)}
          </Text>
        </View>
        <Text className="text-[10px] text-muted-foreground font-semibold">
          {formulaLabel}
        </Text>
      </View>
    </Card>
  );
}
