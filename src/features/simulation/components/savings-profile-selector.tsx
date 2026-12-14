import React from 'react';
import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { SAVINGS_PROFILES } from '@/constants/breakdown';
import { SavingsProfile } from '@/types';
import { colors } from '@/theme/colors';

interface SavingsProfileSelectorProps {
  value: SavingsProfile;
  onChange: (profile: SavingsProfile) => void;
}

const PROFILE_ORDER: readonly SavingsProfile[] = ['comfort', 'balanced', 'ambitious'];

interface ProfileOptionPillProps {
  profileKey: SavingsProfile;
  isSelected: boolean;
  onSelect: (profile: SavingsProfile) => void;
}

function ProfileOptionPill({ profileKey, isSelected, onSelect }: ProfileOptionPillProps) {
  const config = SAVINGS_PROFILES[profileKey];
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onSelect(profileKey)}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${config.label} : ${config.description}`}
      className={`flex-1 min-h-[44px] rounded-lg items-center justify-center px-2 py-1.5 ${
        isSelected ? 'bg-primary shadow-2xs' : 'bg-transparent'
      }`}
    >
      <Text
        className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-700'}`}
        numberOfLines={1}
      >
        {config.label}
      </Text>
    </TouchableOpacity>
  );
}

export function SavingsProfileSelector({ value, onChange }: SavingsProfileSelectorProps) {
  const activeConfig = SAVINGS_PROFILES[value] ?? SAVINGS_PROFILES.balanced;

  return (
    <View className="gap-1.5 pt-0.5">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="speedometer-outline" size={13} color={colors.lavender} />
          <Text className="text-[11px] font-bold text-foreground">
            Profil d&apos;épargne
          </Text>
        </View>
        <Text className="text-[10px] font-medium text-muted-foreground" numberOfLines={1}>
          {activeConfig.description}
        </Text>
      </View>

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Profil de répartition de l'épargne"
        className="flex-row gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200/80"
      >
        {PROFILE_ORDER.map((key) => (
          <ProfileOptionPill
            key={key}
            profileKey={key}
            isSelected={value === key}
            onSelect={onChange}
          />
        ))}
      </View>
    </View>
  );
}
