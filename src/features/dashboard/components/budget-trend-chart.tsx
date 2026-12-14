import React, { useMemo, useState, useCallback } from 'react';
import { View, TouchableOpacity, useWindowDimensions, LayoutChangeEvent } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@/components/ui/text';
import { useBudget } from '@/hooks/use-budget';
import { formatEuro } from '@/constants/formatters';
import { isChargeActiveInMonth, addMonthsToMonthStr, getCurrentMonthStr } from '@/utils/fixed-expenses';
import { computeSavings, DEFAULT_SAVINGS_PROFILE } from '@/constants/breakdown';

const SHORT_MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jui', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export function BudgetTrendChart(): React.JSX.Element {
  const { budget, fixedExpensesList, totalEstimatedVariable } = useBudget();
  const { width: windowWidth } = useWindowDimensions();
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [containerWidth, setContainerWidth] = useState<number>(0);

  const handleChartLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0) setContainerWidth(nextWidth);
  }, []);

  // Compute 12-month projections
  const points = useMemo(() => {
    const currentBase = getCurrentMonthStr();
    const result: {
      monthStr: string;
      label: string;
      fullMonthLabel: string;
      resteAVivre: number;
      epargne: number;
    }[] = [];

    for (let offset = 0; offset <= 11; offset++) {
      const monthStr = addMonthsToMonthStr(currentBase, offset);
      const activeFixedSum = fixedExpensesList
        .filter((item) => isChargeActiveInMonth(item, monthStr, currentBase))
        .reduce((sum, item) => sum + item.amount, 0);

      const income = budget.income;
      const reste = Math.max(0, income - activeFixedSum);
      const targetNec = budget.isCustomTargetNecessary && budget.targetNecessary !== undefined
        ? budget.targetNecessary
        : totalEstimatedVariable;
      const savingsProfile = budget.savingsProfile ?? DEFAULT_SAVINGS_PROFILE;
      const epargne = computeSavings(reste, targetNec, savingsProfile);

      const monthIndex = parseInt(monthStr.slice(5, 7), 10) - 1;
      const shortLabel = SHORT_MONTHS[monthIndex] ?? monthStr.slice(5, 7);
      const dateObj = new Date(Date.UTC(parseInt(monthStr.slice(0, 4), 10), monthIndex, 1));
      const fullMonthLabel = dateObj.toLocaleDateString('fr-FR', { month: 'long' });

      result.push({
        monthStr,
        label: shortLabel,
        fullMonthLabel,
        resteAVivre: Math.round(reste),
        epargne: Math.round(epargne),
      });
    }
    return result;
  }, [budget, fixedExpensesList, totalEstimatedVariable]);

  // SVG Geometry (compact height for 1-screen fit, responsive to container width)
  const chartWidth = Math.max(
    200,
    containerWidth > 0 ? containerWidth : Math.min(windowWidth - 56, 740)
  );
  const chartHeight = 44;
  const paddingX = 12;
  const paddingY = 6;

  const minVal = Math.min(...points.map((p) => p.resteAVivre), 0);
  const maxVal = Math.max(...points.map((p) => p.resteAVivre), 100);
  const range = maxVal - minVal || 1;

  const coords = useMemo(() => {
    const stepX = (chartWidth - paddingX * 2) / (points.length - 1);
    return points.map((p, idx) => {
      const x = paddingX + idx * stepX;
      const y = chartHeight - paddingY - ((p.resteAVivre - minVal) / range) * (chartHeight - paddingY * 2);
      return { x, y, ...p };
    });
  }, [points, chartWidth, minVal, range]);

  // Construct SVG Path
  const { linePath, areaPath } = useMemo(() => {
    if (coords.length === 0) return { linePath: '', areaPath: '' };
    let line = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const cur = coords[i];
      const cpX1 = prev.x + (cur.x - prev.x) / 2;
      const cpY1 = prev.y;
      const cpX2 = prev.x + (cur.x - prev.x) / 2;
      const cpY2 = cur.y;
      line += ` C ${cpX1} ${cpY1}, ${cpX2} ${cpY2}, ${cur.x} ${cur.y}`;
    }
    const last = coords[coords.length - 1];
    const area = `${line} L ${last.x} ${chartHeight} L ${coords[0].x} ${chartHeight} Z`;
    return { linePath: line, areaPath: area };
  }, [coords]);

  const activePoint = coords[selectedIdx] || coords[0];

  return (
    <View className="bg-card border border-border/80 rounded-2xl px-3 py-1.5 sm:px-3.5 sm:py-2 shadow-xs">
      {/* Header */}
      <View className="flex-row items-center justify-between flex-wrap gap-1.5 mb-0.5 min-w-0">
        <View className="flex-row items-center gap-2 min-w-0 flex-1">
          <View className="w-7 h-7 rounded-lg bg-accent/10 items-center justify-center shrink-0">
            <Ionicons name="trending-up" size={14} color="#22c55e" />
          </View>
          <View className="min-w-0 flex-1">
            <Text className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider" numberOfLines={1}>
              Projection 12 Mois
            </Text>
            <Text className="text-xs font-black text-foreground" numberOfLines={1}>
              Trajectoire Reste à Vivre
            </Text>
          </View>
        </View>

        {/* Selected badge */}
        <View className="bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full shrink-0">
          <Text className="text-[11px] font-bold text-primary" numberOfLines={1}>
            {activePoint.fullMonthLabel.toUpperCase()} : {formatEuro(activePoint.resteAVivre)}
          </Text>
        </View>
      </View>

      {/* SVG Curve & Fluid Month Steppers */}
      <View onLayout={handleChartLayout} className="w-full items-center">
        <Svg width={chartWidth} height={chartHeight}>
          <Defs>
            <LinearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#22c55e" stopOpacity="0.35" />
              <Stop offset="100%" stopColor="#22c55e" stopOpacity="0.0" />
            </LinearGradient>
          </Defs>
          <Path d={areaPath} fill="url(#chartGradient)" />
          <Path d={linePath} fill="none" stroke="#22c55e" strokeWidth={2} />
          {coords.map((pt, idx) => (
            <Circle
              key={pt.monthStr}
              cx={pt.x}
              cy={pt.y}
              r={selectedIdx === idx ? 4.5 : 2}
              fill={selectedIdx === idx ? '#22c55e' : '#94a3b8'}
              stroke={selectedIdx === idx ? '#ffffff' : 'none'}
              strokeWidth={selectedIdx === idx ? 1.5 : 0}
            />
          ))}
        </Svg>

        <View className="w-full flex-row items-center justify-between pt-0.5 border-t border-border/40">
          {coords.map((pt, idx) => {
            const isSelected = selectedIdx === idx;
            const labelText = chartWidth < 340 ? pt.label.slice(0, 1) : pt.label;
            return (
              <TouchableOpacity
                key={pt.monthStr}
                onPress={() => setSelectedIdx(idx)}
                hitSlop={{ top: 6, bottom: 8, left: 2, right: 2 }}
                accessibilityRole="button"
                accessibilityLabel={`Projection ${pt.fullMonthLabel}`}
                className="flex-1 min-h-[32px] items-center justify-center"
              >
                <View
                  className={`px-1 py-0.5 rounded-full items-center justify-center ${
                    isSelected ? 'bg-primary' : 'bg-transparent'
                  }`}
                >
                  <Text
                    className={`text-[9px] font-bold ${
                      isSelected ? 'text-primary-foreground' : 'text-muted-foreground'
                    }`}
                    numberOfLines={1}
                  >
                    {labelText}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}
