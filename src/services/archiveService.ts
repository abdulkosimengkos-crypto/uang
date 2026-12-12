import { getCurrentYearMonth } from '../constants/defaults';
import { AssignmentSlot, LifeManagementData, Transaction } from '../types';

export interface ArchiveCandidateSummary {
  oldTransactions: Transaction[];
  completedOldAssignments: AssignmentSlot[];
  currentMonth: string;
}

export function findArchivableItems(
  data: LifeManagementData,
  currentMonth = getCurrentYearMonth()
): ArchiveCandidateSummary {
  const oldTransactions = data.finance.transactions.filter((tx) => {
    const txMonth = tx.dateTime.slice(0, 7);
    return txMonth.length === 7 && txMonth < currentMonth;
  });

  const completedOldAssignments = data.academic.assignments.filter((asg) => {
    return asg.completed && asg.createdMonth < currentMonth;
  });

  return {
    oldTransactions,
    completedOldAssignments,
    currentMonth,
  };
}

export function executeMonthlyArchive(
  data: LifeManagementData,
  includeAllCompletedAssignments = false,
  currentMonth = getCurrentYearMonth()
): {
  updatedData: LifeManagementData;
  archivedTxCount: number;
  archivedAsgCount: number;
} {
  const nowIso = new Date().toISOString();

  const txToArchive: Transaction[] = [];
  const remainingTx: Transaction[] = [];

  for (const tx of data.finance.transactions) {
    const txMonth = tx.dateTime.slice(0, 7);
    if (txMonth.length === 7 && txMonth < currentMonth) {
      txToArchive.push({
        ...tx,
        archivedAt: nowIso,
        archiveMonth: txMonth,
      });
    } else {
      remainingTx.push(tx);
    }
  }

  const asgToArchive: AssignmentSlot[] = [];
  const remainingAsg: AssignmentSlot[] = [];

  for (const asg of data.academic.assignments) {
    const isOldCompleted = asg.completed && asg.createdMonth < currentMonth;
    const shouldArchive = includeAllCompletedAssignments ? asg.completed : isOldCompleted;
    if (shouldArchive) {
      asgToArchive.push({
        ...asg,
        archivedAt: nowIso,
        archiveMonth: asg.createdMonth || currentMonth,
      });
    } else {
      remainingAsg.push(asg);
    }
  }

  const updatedData: LifeManagementData = {
    ...data,
    finance: {
      ...data.finance,
      transactions: remainingTx,
    },
    academic: {
      ...data.academic,
      assignments: remainingAsg,
    },
    archive: {
      archivedTransactions: [...txToArchive, ...data.archive.archivedTransactions],
      archivedAssignments: [...asgToArchive, ...data.archive.archivedAssignments],
      lastAutoArchiveMonth: currentMonth,
    },
  };

  return {
    updatedData,
    archivedTxCount: txToArchive.length,
    archivedAsgCount: asgToArchive.length,
  };
}
