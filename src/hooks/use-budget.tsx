import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  BudgetContextType,
  BudgetData,
  ExpenseRecord,
  FixedExpenseItem,
  PersistedBudgetState,
  SavingsProfile,
  VariableCategory,
} from '@/types';

import {
  DEFAULT_BUDGET,
  DEFAULT_EXPENSE_HISTORY,
  DEFAULT_FIXED_EXPENSES,
  DEFAULT_VARIABLE_CATEGORIES,
} from '@/data';

import { computeSavings, DEFAULT_SAVINGS_PROFILE } from '@/constants/breakdown';
import { budgetStorageService } from '@/services/budget-storage.service';
import { isChargeActiveInMonth } from '@/utils/fixed-expenses';

// Re-export des types pour compatibilité descendante
export * from '@/types';
export { DEFAULT_BUDGET, DEFAULT_FIXED_EXPENSES, DEFAULT_VARIABLE_CATEGORIES };

interface AllocationInput {
  budget: BudgetData;
  totalFixed: number;
  totalVariable: number;
  profile: SavingsProfile;
}

function computeBudgetAllocation({
  budget,
  totalFixed,
  totalVariable,
  profile,
}: AllocationInput): { savingsAccount: number; checkingAccount: number } {
  const effectiveNecessary =
    budget.isCustomTargetNecessary && budget.targetNecessary !== undefined
      ? budget.targetNecessary
      : totalVariable;
  const resteAVivre = Math.round((budget.income - totalFixed) * 100) / 100;
  const savingsAccount = computeSavings(resteAVivre, effectiveNecessary, profile);
  const checkingAccount = Math.max(0, Math.round((resteAVivre - savingsAccount) * 100) / 100);
  return { savingsAccount, checkingAccount };
}

function withUpdatedBudget(input: AllocationInput): BudgetData {
  const allocation = computeBudgetAllocation(input);
  return {
    ...input.budget,
    fixedExpenses: input.totalFixed,
    savingsProfile: input.profile,
    ...allocation,
  };
}

const BudgetContext = createContext<BudgetContextType | undefined>(undefined);

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [budget, setBudget] = useState<BudgetData>(DEFAULT_BUDGET);
  const [fixedExpensesList, setFixedExpensesList] = useState<FixedExpenseItem[]>(DEFAULT_FIXED_EXPENSES);
  const [variableCategories, setVariableCategories] = useState<VariableCategory[]>(DEFAULT_VARIABLE_CATEGORIES);
  const [expenseHistory, setExpenseHistory] = useState<ExpenseRecord[]>(DEFAULT_EXPENSE_HISTORY);
  const [selectedSimulationMonth, setSelectedSimulationMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [isLoading, setIsLoading] = useState(true);

  // Initialize data from dedicated storage service (SOLID Layer 3)
  useEffect(() => {
    async function initData() {
      try {
        const state = await budgetStorageService.loadState();
        setBudget(state.budget);
        setFixedExpensesList(state.fixedExpensesList);
        setVariableCategories(state.variableCategories);
        setExpenseHistory(state.expenseHistory);
      } catch (err) {
        console.warn('[BudgetProvider] Failed to initialize budget state:', err);
      } finally {
        setIsLoading(false);
      }
    }
    initData();
  }, []);

  // Delegate persistence to serialized storage service
  const persist = useCallback(
    async (
      newBudget: BudgetData,
      newFixed: FixedExpenseItem[],
      newVariable: VariableCategory[],
      newHistory: ExpenseRecord[]
    ) => {
      await budgetStorageService.saveState({
        budget: newBudget,
        fixedExpensesList: newFixed,
        variableCategories: newVariable,
        expenseHistory: newHistory,
      });
    },
    []
  );

  // Métriques calculées dynamiques (filtrant automatiquement les charges inactives, différées ou soldées)
  const savingsProfile: SavingsProfile = budget.savingsProfile ?? DEFAULT_SAVINGS_PROFILE;
  const activeFixedExpenses = fixedExpensesList.filter((item) => isChargeActiveInMonth(item));
  const totalFixedExpenses =
    fixedExpensesList.length > 0
      ? Math.round(activeFixedExpenses.reduce((acc, item) => acc + item.amount, 0) * 100) / 100
      : (budget.fixedExpenses ?? 0);
  const totalPaidFixedExpenses = activeFixedExpenses
    .filter((item) => item.isPaid)
    .reduce((acc, item) => acc + item.amount, 0);
  const totalRemainingFixedExpenses = totalFixedExpenses - totalPaidFixedExpenses;

  const remainingAllowance = budget.income - totalFixedExpenses;
  const totalEstimatedVariable = variableCategories.reduce((acc, cat) => acc + cat.estimatedBudget, 0);
  const totalSpentVariable = variableCategories.reduce((acc, cat) => acc + cat.spent, 0);

  const { savingsAccount: derivedSavings, checkingAccount: derivedChecking } =
    computeBudgetAllocation({
      budget,
      totalFixed: totalFixedExpenses,
      totalVariable: totalEstimatedVariable,
      profile: savingsProfile,
    });

  const totalBalance = derivedChecking + derivedSavings;
  const projectedSavings = derivedSavings;
  const actualRemainingAllowance = remainingAllowance - totalSpentVariable;

  const fixedExpenseRatio = budget.income > 0 ? (totalFixedExpenses / budget.income) * 100 : 0;
  const variableExpenseRatio = budget.income > 0 ? (totalEstimatedVariable / budget.income) * 100 : 0;
  const savingsCapacityRatio = budget.income > 0 ? Math.max(0, (projectedSavings / budget.income) * 100) : 0;

  const saveBudget = useCallback(
    async (newBudget: BudgetData) => {
      setBudget(newBudget);
      await persist(newBudget, fixedExpensesList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, variableCategories, expenseHistory, persist]
  );

  const updateSavingsProfile = useCallback(
    async (profile: SavingsProfile) => {
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed: totalFixedExpenses,
        totalVariable: totalEstimatedVariable,
        profile,
      });
      setBudget(updatedBudget);
      await persist(updatedBudget, fixedExpensesList, variableCategories, expenseHistory);
    },
    [budget, totalFixedExpenses, totalEstimatedVariable, fixedExpensesList, variableCategories, expenseHistory, persist]
  );

  const updateItem = useCallback(
    async (key: keyof BudgetData, value: number) => {
      const updated = { ...budget, [key]: Math.max(0, value) };
      await saveBudget(updated);
    },
    [budget, saveBudget]
  );

  // Gestion des charges fixes (exclut automatiquement les crédits arrivés à échéance)
  const addFixedExpense = useCallback(
    async (item: Omit<FixedExpenseItem, 'id'>) => {
      const newItem: FixedExpenseItem = {
        ...item,
        id: budgetStorageService.generateId(),
      };
      const updatedList = [...fixedExpensesList, newItem];
      const activeList = updatedList.filter((i) => isChargeActiveInMonth(i));
      const totalFixed = Math.round(activeList.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed,
        totalVariable: totalEstimatedVariable,
        profile: savingsProfile,
      });

      setFixedExpensesList(updatedList);
      setBudget(updatedBudget);
      await persist(updatedBudget, updatedList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, budget, totalEstimatedVariable, savingsProfile, variableCategories, expenseHistory, persist]
  );

  const updateFixedExpense = useCallback(
    async (item: FixedExpenseItem) => {
      const updatedList = fixedExpensesList.map((i) => (i.id === item.id ? item : i));
      const activeList = updatedList.filter((i) => isChargeActiveInMonth(i));
      const totalFixed = Math.round(activeList.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed,
        totalVariable: totalEstimatedVariable,
        profile: savingsProfile,
      });

      setFixedExpensesList(updatedList);
      setBudget(updatedBudget);
      await persist(updatedBudget, updatedList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, budget, totalEstimatedVariable, savingsProfile, variableCategories, expenseHistory, persist]
  );

  const deleteFixedExpense = useCallback(
    async (id: string) => {
      const updatedList = fixedExpensesList.filter((i) => i.id !== id);
      const activeList = updatedList.filter((i) => isChargeActiveInMonth(i));
      const totalFixed = Math.round(activeList.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed,
        totalVariable: totalEstimatedVariable,
        profile: savingsProfile,
      });

      setFixedExpensesList(updatedList);
      setBudget(updatedBudget);
      await persist(updatedBudget, updatedList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, budget, totalEstimatedVariable, savingsProfile, variableCategories, expenseHistory, persist]
  );

  const toggleFixedExpensePaid = useCallback(
    async (id: string) => {
      const updatedList = fixedExpensesList.map((i) =>
        i.id === id ? { ...i, isPaid: !i.isPaid } : i
      );
      setFixedExpensesList(updatedList);
      await persist(budget, updatedList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, budget, variableCategories, expenseHistory, persist]
  );

  const advanceCreditMonth = useCallback(
    async (id: string) => {
      const updatedList = fixedExpensesList.map((i) => {
        if (i.id !== id || !i.isCredit) return i;
        const currentPaid = i.paidMonthsCount ?? 0;
        const totalDuration = i.durationMonths ?? 12;
        const newPaid = Math.min(totalDuration, currentPaid + 1);
        return {
          ...i,
          paidMonthsCount: newPaid,
          isPaid: true,
        };
      });
      const activeList = updatedList.filter((i) => isChargeActiveInMonth(i));
      const totalFixed = Math.round(activeList.reduce((sum, i) => sum + i.amount, 0) * 100) / 100;
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed,
        totalVariable: totalEstimatedVariable,
        profile: savingsProfile,
      });

      setFixedExpensesList(updatedList);
      setBudget(updatedBudget);
      await persist(updatedBudget, updatedList, variableCategories, expenseHistory);
    },
    [fixedExpensesList, budget, totalEstimatedVariable, savingsProfile, variableCategories, expenseHistory, persist]
  );

  // Gestion des charges variables
  const addVariableCategory = useCallback(
    async (category: Omit<VariableCategory, 'id'>) => {
      const duration = Math.max(0.01, category.durationMonths || 1);
      const total = category.totalAmount !== undefined ? category.totalAmount : category.estimatedBudget;
      const monthly = Math.round((total / duration) * 100) / 100;

      const newCat: VariableCategory = {
        ...category,
        totalAmount: total,
        durationMonths: duration,
        estimatedBudget: monthly,
        id: budgetStorageService.generateId(),
      };
      const updated = [...variableCategories, newCat];
      const nextTotalVariable = updated.reduce((acc, cat) => acc + cat.estimatedBudget, 0);
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed: totalFixedExpenses,
        totalVariable: nextTotalVariable,
        profile: savingsProfile,
      });

      setVariableCategories(updated);
      setBudget(updatedBudget);
      await persist(updatedBudget, fixedExpensesList, updated, expenseHistory);
    },
    [variableCategories, budget, totalFixedExpenses, savingsProfile, fixedExpensesList, expenseHistory, persist]
  );

  const updateVariableCategory = useCallback(
    async (category: VariableCategory) => {
      const duration = Math.max(0.01, category.durationMonths || 1);
      const total = category.totalAmount !== undefined ? category.totalAmount : category.estimatedBudget;
      const monthly = Math.round((total / duration) * 100) / 100;

      const updatedCat: VariableCategory = {
        ...category,
        totalAmount: total,
        durationMonths: duration,
        estimatedBudget: monthly,
      };

      const updated = variableCategories.map((c) => (c.id === category.id ? updatedCat : c));
      const nextTotalVariable = updated.reduce((acc, cat) => acc + cat.estimatedBudget, 0);
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed: totalFixedExpenses,
        totalVariable: nextTotalVariable,
        profile: savingsProfile,
      });

      setVariableCategories(updated);
      setBudget(updatedBudget);
      await persist(updatedBudget, fixedExpensesList, updated, expenseHistory);
    },
    [variableCategories, budget, totalFixedExpenses, savingsProfile, fixedExpensesList, expenseHistory, persist]
  );

  const deleteVariableCategory = useCallback(
    async (id: string) => {
      const updated = variableCategories.filter((c) => c.id !== id);
      const nextTotalVariable = updated.reduce((acc, cat) => acc + cat.estimatedBudget, 0);
      const updatedBudget = withUpdatedBudget({
        budget,
        totalFixed: totalFixedExpenses,
        totalVariable: nextTotalVariable,
        profile: savingsProfile,
      });

      setVariableCategories(updated);
      setBudget(updatedBudget);
      await persist(updatedBudget, fixedExpensesList, updated, expenseHistory);
    },
    [variableCategories, budget, totalFixedExpenses, savingsProfile, fixedExpensesList, expenseHistory, persist]
  );

  const addExpenseToCategory = useCallback(
    async (categoryId: string, amount: number, label: string) => {
      if (isNaN(amount) || amount <= 0) return;
      const newRecord: ExpenseRecord = {
        id: budgetStorageService.generateId(),
        categoryId,
        label: label.trim(),
        amount,
        date: new Date().toISOString(),
      };
      const updatedHistory = [newRecord, ...expenseHistory];
      const updatedCategories = variableCategories.map((c) =>
        c.id === categoryId ? { ...c, spent: c.spent + amount } : c
      );

      setExpenseHistory(updatedHistory);
      setVariableCategories(updatedCategories);
      await persist(budget, fixedExpensesList, updatedCategories, updatedHistory);
    },
    [expenseHistory, variableCategories, budget, fixedExpensesList, persist]
  );

  const resetMonthStatus = useCallback(async () => {
    const resetFixed = fixedExpensesList.map((i) => ({ ...i, isPaid: false }));
    const resetVar = variableCategories.map((c) => ({ ...c, spent: 0 }));
    setFixedExpensesList(resetFixed);
    setVariableCategories(resetVar);
    await persist(budget, resetFixed, resetVar, []);
  }, [fixedExpensesList, variableCategories, budget, persist]);

  const restoreState = useCallback(async (newState: PersistedBudgetState) => {
    await budgetStorageService.saveState(newState);
    setBudget(newState.budget);
    setFixedExpensesList(newState.fixedExpensesList);
    setVariableCategories(newState.variableCategories);
    setExpenseHistory(newState.expenseHistory);
  }, []);

  const contextValue = useMemo<BudgetContextType>(
    () => ({
      budget: {
        ...budget,
        fixedExpenses: totalFixedExpenses,
        savingsProfile,
        savingsAccount: derivedSavings,
        checkingAccount: derivedChecking,
      },
      fixedExpensesList,
      variableCategories,
      expenseHistory,
      isLoading,
      totalBalance,
      totalFixedExpenses,
      totalPaidFixedExpenses,
      totalRemainingFixedExpenses,
      remainingAllowance,
      totalEstimatedVariable,
      totalSpentVariable,
      projectedSavings,
      actualRemainingAllowance,
      fixedExpenseRatio,
      variableExpenseRatio,
      savingsCapacityRatio,
      savingsProfile,
      saveBudget,
      updateSavingsProfile,
      updateItem,
      addFixedExpense,
      updateFixedExpense,
      deleteFixedExpense,
      toggleFixedExpensePaid,
      advanceCreditMonth,
      addVariableCategory,
      updateVariableCategory,
      deleteVariableCategory,
      addExpenseToCategory,
      resetMonthStatus,
      restoreState,
      selectedSimulationMonth,
      setSelectedSimulationMonth,
    }),
    [
      budget,
      totalFixedExpenses,
      savingsProfile,
      derivedSavings,
      derivedChecking,
      fixedExpensesList,
      variableCategories,
      expenseHistory,
      isLoading,
      totalBalance,
      totalPaidFixedExpenses,
      totalRemainingFixedExpenses,
      remainingAllowance,
      totalEstimatedVariable,
      totalSpentVariable,
      projectedSavings,
      actualRemainingAllowance,
      fixedExpenseRatio,
      variableExpenseRatio,
      savingsCapacityRatio,
      saveBudget,
      updateSavingsProfile,
      updateItem,
      addFixedExpense,
      updateFixedExpense,
      deleteFixedExpense,
      toggleFixedExpensePaid,
      advanceCreditMonth,
      addVariableCategory,
      updateVariableCategory,
      deleteVariableCategory,
      addExpenseToCategory,
      resetMonthStatus,
      restoreState,
      selectedSimulationMonth,
      setSelectedSimulationMonth,
    ]
  );

  return (
    <BudgetContext.Provider value={contextValue}>
      {children}
    </BudgetContext.Provider>
  );
}

export function useBudget() {
  const context = useContext(BudgetContext);
  if (!context) {
    throw new Error('useBudget must be used within a BudgetProvider');
  }
  return context;
}
