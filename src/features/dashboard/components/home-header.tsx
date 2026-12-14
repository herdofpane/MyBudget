import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { colors } from '@/theme/colors';

interface HomeHeaderProps {
  isPrivate?: boolean;
  selectedMonthFormatted?: string;
  selectedMonthOffset?: number;
  isSimulating?: boolean;
  differenceResteAVivre?: number;
  onNextMonth?: () => void;
  onPrevMonth?: () => void;
  onResetMonth?: () => void;
  onTogglePrivate?: () => void;
  onOpenInfo: () => void;
  onOpenBackup?: () => void;
}

export function HomeHeader({
  selectedMonthFormatted,
  selectedMonthOffset = 0,
  isSimulating = false,
  differenceResteAVivre,
  onNextMonth,
  onPrevMonth,
  onResetMonth,
  onOpenInfo,
  onOpenBackup,
}: HomeHeaderProps) {
  const currentMonthYear = new Date()
    .toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
    .toUpperCase();

  const displayMonth = selectedMonthFormatted
    ? selectedMonthFormatted.toUpperCase()
    : currentMonthYear;

  return (
    <View className="bg-primary px-4 sm:px-6 pt-1.5 pb-2.5 rounded-b-2xl shadow-sm w-full">
      <View className="w-full max-w-[800px] self-center gap-1.5">
        {/* 1. TOP BAR : BRANDING & ACTIONS (APPLE HIG NAVIGATION BAR) */}
        <View className="flex-row justify-between items-center min-h-[34px]">
          {/* Logo & App Title */}
          <View className="flex-row items-center gap-2 min-w-0 flex-1 pr-2">
          <View className="w-8 h-8 rounded-xl bg-white/10 border border-white/15 items-center justify-center shadow-xs">
            <Ionicons name="wallet-outline" size={16} color={colors.accent} />
          </View>
          <View>
            <Text className="text-base sm:text-lg font-black text-white tracking-tight leading-none">
              <Text className="text-accent">Fin</Text>Track
            </Text>
            <Text className="text-[9px] font-semibold text-slate-400 tracking-wider uppercase mt-0.5">
              Budget & Épargne
            </Text>
          </View>
        </View>

        {/* Action Controls (Apple Circular Action Buttons, 44pt touch target via hitSlop) */}
        <View className="flex-row items-center gap-2">
          {onOpenBackup && (
            <TouchableOpacity
              activeOpacity={0.6}
              onPress={onOpenBackup}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              className="w-8 h-8 rounded-full bg-white/10 border border-white/15 items-center justify-center active:bg-white/20"
              accessibilityLabel="Sauvegarde et données">
              <Ionicons name="cloud-upload-outline" size={15} color="#ffffff" />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            activeOpacity={0.6}
            onPress={onOpenInfo}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            className="w-8 h-8 rounded-full bg-white/10 border border-white/15 items-center justify-center active:bg-white/20"
            accessibilityLabel="Informations et aide">
            <Ionicons name="information-circle-outline" size={17} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. APPLE-STYLE SEGMENTED MONTH CONTROLLER / STEPPER */}
      <View className="bg-white/10 rounded-xl p-0.5 border border-white/15 flex-row items-center justify-between">
        {/* Previous Month Button (44pt accessible hit zone) */}
        <TouchableOpacity
          onPress={onPrevMonth}
          disabled={selectedMonthOffset === 0}
          activeOpacity={0.6}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Mois précédent"
          className={`w-7 h-7 rounded-lg items-center justify-center ${
            selectedMonthOffset === 0 ? 'opacity-20' : 'bg-white/15 active:bg-white/25'
          }`}>
          <Ionicons name="chevron-back" size={15} color="#ffffff" />
        </TouchableOpacity>

        {/* Month Label & Dynamic Status Pills */}
        <View className="flex-1 min-w-0 px-1 flex-row items-center gap-1.5 flex-wrap justify-center">
          <Text className="text-xs font-black text-white tracking-wider">
            {displayMonth}
          </Text>

          {isSimulating && (
            <View className="bg-indigo-500/40 border border-indigo-300/40 px-1.5 py-0.5 rounded-full">
              <Text className="text-[9px] font-black text-indigo-100 uppercase tracking-wider">
                M+{selectedMonthOffset}
              </Text>
            </View>
          )}

          {isSimulating && differenceResteAVivre !== undefined && differenceResteAVivre !== 0 && (
            <View
              className={`px-1.5 py-0.5 rounded-full border ${
                differenceResteAVivre > 0
                  ? 'bg-emerald-500/30 border-emerald-400/40'
                  : 'bg-rose-500/30 border-rose-400/40'
              }`}>
              <Text
                className={`text-[9px] font-black ${
                  differenceResteAVivre > 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}>
                {differenceResteAVivre > 0
                  ? `+${Math.round(differenceResteAVivre)} €`
                  : `${Math.round(differenceResteAVivre)} €`}
              </Text>
            </View>
          )}

          {isSimulating && onResetMonth && (
            <TouchableOpacity
              onPress={onResetMonth}
              activeOpacity={0.6}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Revenir au mois en cours"
              className="bg-accent/25 px-2 py-0.5 rounded-full border border-accent/40 active:bg-accent/40">
              <Text className="text-[9px] font-black text-accent uppercase tracking-wider">
                Ce mois
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Next Month Button (44pt accessible hit zone) */}
        <TouchableOpacity
          onPress={onNextMonth}
          disabled={selectedMonthOffset >= 12}
          activeOpacity={0.6}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="button"
          accessibilityLabel="Mois suivant"
          className={`w-7 h-7 rounded-lg items-center justify-center ${
            selectedMonthOffset >= 12 ? 'opacity-20' : 'bg-white/15 active:bg-white/25'
          }`}>
          <Ionicons name="chevron-forward" size={15} color="#ffffff" />
        </TouchableOpacity>
      </View>
      </View>
    </View>
  );
}
