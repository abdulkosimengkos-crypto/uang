import { FormEvent, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calculator,
  Check,
  Delete,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Save,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { exportRowsToCsv } from '../services/exportData';
import {
  ExpenseCategory,
  FinanceState,
  MoneyStorage,
  Transaction,
  TransactionFlow,
} from '../types';
import { DonutChart, SimpleBarChart, TrendAreaChart } from './Charts';

interface FinanceModuleProps {
  finance: FinanceState;
  showBalances: boolean;
  onToggleBalances: () => void;
  onSaveFinance: (next: FinanceState) => Promise<void>;
  saving: boolean;
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function getLocalDateTimeInput(): string {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 16);
}

/** Safe arithmetic parser (no eval) for the Financial Calculator */
function evaluateCalculatorExpr(rawExpr: string): number | null {
  const normalized = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '');
  if (!normalized || !/^[0-9+\-*/().]+$/.test(normalized)) return null;

  let pos = 0;

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;
    while (
      pos < normalized.length &&
      (normalized[pos] === '+' || normalized[pos] === '-')
    ) {
      const op = normalized[pos++];
      const right = parseTerm();
      if (right === null) return null;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parseFactor();
    if (left === null) return null;
    while (
      pos < normalized.length &&
      (normalized[pos] === '*' || normalized[pos] === '/')
    ) {
      const op = normalized[pos++];
      const right = parseFactor();
      if (right === null) return null;
      if (op === '/') {
        if (right === 0) return null;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseFactor(): number | null {
    if (pos >= normalized.length) return null;
    if (normalized[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (normalized[pos] === '-') {
      pos++;
      const val = parseFactor();
      return val === null ? null : -val;
    }
    if (normalized[pos] === '(') {
      pos++;
      const inner = parseExpression();
      if (inner === null || normalized[pos] !== ')') return null;
      pos++;
      return inner;
    }
    const start = pos;
    let dots = 0;
    while (
      pos < normalized.length &&
      ((normalized[pos] >= '0' && normalized[pos] <= '9') || normalized[pos] === '.')
    ) {
      if (normalized[pos] === '.') dots++;
      if (dots > 1) return null;
      pos++;
    }
    if (start === pos) return null;
    const num = Number(normalized.slice(start, pos));
    return Number.isFinite(num) ? num : null;
  }

  const res = parseExpression();
  if (res === null || pos !== normalized.length || !Number.isFinite(res)) {
    return null;
  }
  return res;
}

export function FinanceModule({
  finance,
  showBalances,
  onToggleBalances,
  onSaveFinance,
  saving,
}: FinanceModuleProps) {
  const [flow, setFlow] = useState<TransactionFlow>('expense');
  const [dateTime, setDateTime] = useState<string>(getLocalDateTimeInput);
  const [amount, setAmount] = useState<string>('');
  const [category, setCategory] = useState<ExpenseCategory>('needs');
  const [incomeSource, setIncomeSource] = useState<string>(
    finance.incomeSources[0] || ''
  );
  const [storageId, setStorageId] = useState<string>(
    finance.storages[0]?.id || 'cash'
  );
  const [referenceCode, setReferenceCode] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterFlow, setFilterFlow] = useState<'all' | 'income' | 'expense'>('all');

  // Inline editable settings for custom "Other Transactions" label, sources, and storages
  const [editingOtherLabel, setEditingOtherLabel] = useState(false);
  const [otherLabelDraft, setOtherLabelDraft] = useState(
    finance.customOtherCategoryName
  );
  const [newSourceName, setNewSourceName] = useState('');
  const [newStorageName, setNewStorageName] = useState('');
  const [newStorageType, setNewStorageType] = useState<'cash' | 'bank' | 'ewallet' | 'other'>('ewallet');
  const [newStorageBalance, setNewStorageBalance] = useState('0');
  const [editingStorageId, setEditingStorageId] = useState<string | null>(null);
  const [editStorageName, setEditStorageName] = useState('');
  const [editStorageType, setEditStorageType] = useState<MoneyStorage['type']>('cash');
  const [editStorageBalance, setEditStorageBalance] = useState('0');
  const [formFeedback, setFormFeedback] = useState<string | null>(null);

  // Built-in Financial Calculator state
  const [calcExpression, setCalcExpression] = useState<string>('');
  const [calcError, setCalcError] = useState<string | null>(null);

  const displayAmount = (val: number): string =>
    showBalances ? formatIdr(val) : 'Rp •••••••';

  const storageBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of finance.storages) {
      map.set(s.id, Math.round(s.initialBalance));
    }
    for (const tx of finance.transactions) {
      const prev = map.get(tx.storageId) ?? 0;
      const amt = Math.round(tx.amount);
      map.set(
        tx.storageId,
        tx.flow === 'income' ? prev + amt : prev - amt
      );
    }
    return map;
  }, [finance.storages, finance.transactions]);

  const metrics = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let needsTotal = 0;
    let obligationsTotal = 0;
    let othersTotal = 0;

    for (const tx of finance.transactions) {
      const amt = Math.round(tx.amount);
      if (tx.flow === 'income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
        if (tx.category === 'needs') needsTotal += amt;
        else if (tx.category === 'obligations') obligationsTotal += amt;
        else othersTotal += amt;
      }
    }

    const totalStorageBalance = finance.storages.reduce(
      (sum, s) => sum + (storageBalances.get(s.id) ?? Math.round(s.initialBalance)),
      0
    );

    const netPeriodSavings = totalIncome - totalExpense;

    return {
      totalIncome,
      totalExpense,
      needsTotal,
      obligationsTotal,
      othersTotal,
      netPeriodSavings,
      totalStorageBalance,
    };
  }, [finance.transactions, finance.storages, storageBalances]);

  const savingsTrend = useMemo(() => {
    const sorted = [...finance.transactions].sort((a, b) =>
      a.dateTime.localeCompare(b.dateTime)
    );
    const initialTotal = finance.storages.reduce(
      (sum, s) => sum + s.initialBalance,
      0
    );
    let running = initialTotal;
    const pts = sorted.map((tx) => {
      running += tx.flow === 'income' ? tx.amount : -tx.amount;
      return {
        label: tx.dateTime.slice(0, 10),
        value: running,
        formattedValue: showBalances ? formatIdr(running) : 'Rp •••••••',
      };
    });
    return pts;
  }, [finance.transactions, finance.storages, showBalances]);

  const filteredTransactions = useMemo(() => {
    return [...finance.transactions]
      .filter((tx) => {
        if (filterFlow !== 'all' && tx.flow !== filterFlow) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.referenceCode.toLowerCase().includes(q) ||
          (tx.incomeSource || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.dateTime.localeCompare(a.dateTime));
  }, [finance.transactions, filterFlow, searchQuery]);

  const handleAddTransaction = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormFeedback(
        'Masukkan nominal yang valid lebih dari 0 / Enter a valid amount greater than 0'
      );
      return;
    }
    if (!Number.isInteger(numericAmount)) {
      setFormFeedback(
        'Masukkan nominal Rupiah yang pas (bilangan bulat tanpa koma/desimal) agar saldo penyimpanan tidak gantung 1 perak.'
      );
      return;
    }

    const exactAmount = Math.trunc(numericAmount);
    const newTx: Transaction = {
      id: `tx-${Date.now()}`,
      dateTime: dateTime || getLocalDateTimeInput(),
      flow,
      amount: exactAmount,
      category: flow === 'income' ? 'income' : category,
      customCategoryLabel:
        flow === 'expense' && category === 'others'
          ? finance.customOtherCategoryName
          : undefined,
      incomeSource: flow === 'income' ? incomeSource : undefined,
      storageId,
      referenceCode:
        referenceCode.trim() || `REF-${String(Date.now()).slice(-6)}`,
      description:
        description.trim() ||
        (flow === 'income'
          ? 'Pemasukan dana / Cash inflow'
          : 'Pengeluaran operasional / Operational expense'),
    };

    await onSaveFinance({
      ...finance,
      transactions: [newTx, ...finance.transactions],
    });

    setAmount('');
    setReferenceCode('');
    setDescription('');
    setFormFeedback(
      'Transaksi berhasil disimpan dengan nominal pas / Transaction saved successfully'
    );
    setTimeout(() => setFormFeedback(null), 3000);
  };

  const handleDeleteTransaction = async (id: string) => {
    await onSaveFinance({
      ...finance,
      transactions: finance.transactions.filter((t) => t.id !== id),
    });
  };

  const handleSaveCustomCategoryName = async () => {
    const clean = otherLabelDraft.trim();
    if (!clean) return;
    await onSaveFinance({
      ...finance,
      customOtherCategoryName: clean,
    });
    setEditingOtherLabel(false);
  };

  const handleAddIncomeSource = async () => {
    const clean = newSourceName.trim();
    if (!clean || finance.incomeSources.includes(clean)) return;
    const updated = [...finance.incomeSources, clean];
    await onSaveFinance({
      ...finance,
      incomeSources: updated,
    });
    setIncomeSource(clean);
    setNewSourceName('');
  };

  const handleRemoveIncomeSource = async (src: string) => {
    if (finance.incomeSources.length <= 1) return;
    const updated = finance.incomeSources.filter((s) => s !== src);
    await onSaveFinance({
      ...finance,
      incomeSources: updated,
    });
    if (incomeSource === src) setIncomeSource(updated[0]);
  };

  const handleAddStorage = async () => {
    const clean = newStorageName.trim();
    if (!clean) return;
    const id = `str-${Date.now()}`;
    const parsedBal = Number(newStorageBalance);
    const initBal = Number.isFinite(parsedBal) ? Math.round(parsedBal) : 0;
    await onSaveFinance({
      ...finance,
      storages: [
        ...finance.storages,
        { id, name: clean, type: newStorageType, initialBalance: initBal },
      ],
    });
    setStorageId(id);
    setNewStorageName('');
    setNewStorageBalance('0');
  };

  const startEditStorage = (s: MoneyStorage) => {
    const currentBal = storageBalances.get(s.id) ?? Math.round(s.initialBalance);
    setEditingStorageId(s.id);
    setEditStorageName(s.name);
    setEditStorageType(s.type);
    setEditStorageBalance(String(currentBal));
  };

  const handleSaveEditStorage = async (s: MoneyStorage) => {
    const cleanName = editStorageName.trim();
    if (!cleanName) return;
    const parsedTarget = Number(editStorageBalance);
    if (!Number.isFinite(parsedTarget)) return;

    const exactTarget = Math.round(parsedTarget);
    const currentBal = storageBalances.get(s.id) ?? Math.round(s.initialBalance);
    const txDelta = currentBal - Math.round(s.initialBalance);
    const nextInitialBalance = exactTarget - txDelta;

    await onSaveFinance({
      ...finance,
      storages: finance.storages.map((item) =>
        item.id === s.id
          ? {
              ...item,
              name: cleanName,
              type: editStorageType,
              initialBalance: nextInitialBalance,
            }
          : item
      ),
    });
    setEditingStorageId(null);
    setFormFeedback(
      `Saldo & nama "${cleanName}" diperbarui menjadi ${formatIdr(exactTarget)}`
    );
    setTimeout(() => setFormFeedback(null), 3500);
  };

  const calcPreview = useMemo(() => {
    if (!calcExpression.trim()) return null;
    return evaluateCalculatorExpr(calcExpression);
  }, [calcExpression]);

  const handleCalcAppend = (token: string) => {
    setCalcError(null);
    setCalcExpression((prev) => `${prev}${token}`);
  };

  const handleCalcEquals = () => {
    const val = evaluateCalculatorExpr(calcExpression);
    if (val === null) {
      setCalcError('Ekspresi tidak valid atau pembagian dengan nol');
      return;
    }
    setCalcError(null);
    const rounded = Number.isInteger(val) ? String(val) : String(Math.round(val));
    setCalcExpression(rounded);
  };

  const handleUseCalcToAmount = () => {
    const val = evaluateCalculatorExpr(calcExpression);
    if (val === null || val <= 0) {
      setCalcError('Hitung angka positif (> 0) terlebih dahulu untuk dimasukkan ke nominal.');
      return;
    }
    const exactInt = Math.max(1, Math.round(val));
    setAmount(String(exactInt));
    setFormFeedback(
      `Hasil kalkulator (${formatIdr(exactInt)}) dimasukkan ke kolom Nominal Transaksi`
    );
    setTimeout(() => setFormFeedback(null), 3000);
  };

  const handleExportFinanceCsv = () => {
    const storageMap = new Map(finance.storages.map((s) => [s.id, s.name]));
    exportRowsToCsv(
      'Laporan_Keuangan_Manajemen_Kehidupan.csv',
      [
        'Tanggal & Waktu / Date & Time',
        'Arus / Flow',
        'Kategori / Category',
        'Nominal / Amount',
        'Sumber Dana / Income Source',
        'Penyimpanan / Storage',
        'Kode Referensi / Ref Code',
        'Keterangan / Description',
      ],
      filteredTransactions.map((tx) => [
        tx.dateTime,
        tx.flow === 'income' ? 'Pemasukan / Income' : 'Pengeluaran / Expense',
        tx.flow === 'income'
          ? 'Pemasukan / Income'
          : tx.category === 'needs'
            ? 'Kebutuhan / Needs'
            : tx.category === 'obligations'
              ? 'Kewajiban / Obligations'
              : tx.customCategoryLabel || finance.customOtherCategoryName,
        tx.amount,
        tx.incomeSource || '-',
        storageMap.get(tx.storageId) || tx.storageId,
        tx.referenceCode,
        tx.description,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Balance Visibility Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3">
        <div>
          <p className="text-xs font-bold text-slate-900">
            Privasi Saldo Keuangan / Balance Visibility
          </p>
          <p className="text-[11px] text-slate-500">
            {showBalances
              ? 'Nominal saldo sedang ditampilkan / Balances are currently visible'
              : 'Nominal saldo sedang disembunyikan / Balances are currently hidden'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleBalances}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
          aria-pressed={!showBalances}
        >
          {showBalances ? (
            <>
              <EyeOff className="h-4 w-4 text-violet-600" />
              <span>Sembunyikan Saldo / Hide Balances</span>
            </>
          ) : (
            <>
              <Eye className="h-4 w-4 text-blue-600" />
              <span>Tampilkan Saldo / Show Balances</span>
            </>
          )}
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Pemasukan Keuangan / Cash In
            </span>
            <ArrowDownLeft className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-600">
            {displayAmount(metrics.totalIncome)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total aliran dana masuk / Total inflows
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Pengeluaran Keuangan / Cash Out
            </span>
            <ArrowUpRight className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-orange-600">
            {displayAmount(metrics.totalExpense)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Total aliran dana keluar / Total outflows
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Arus Bersih Periode / Net Cashflow
            </span>
            <Save className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-violet-700">
            {displayAmount(metrics.netPeriodSavings)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Selisih masuk dikurangi keluar / Income minus expense
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Saldo Tabungan Total / Savings Balance
            </span>
            <Wallet className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {displayAmount(metrics.totalStorageBalance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Gabungan seluruh penyimpanan / Across all storages
          </p>
        </div>
      </div>

      {/* Input Form & Storage/Source Manager */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Operational Transaction Form (NO photo upload) */}
        <form
          onSubmit={handleAddTransaction}
          className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Catat Transaksi Operasional / Record Transaction
              </h2>
              <p className="text-xs text-slate-500">
                Gunakan Kode Referensi Pembayaran tanpa unggah foto struk / Reference code input (no photo upload)
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setFlow('income')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  flow === 'income'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pemasukan / Cash In
              </button>
              <button
                type="button"
                onClick={() => setFlow('expense')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  flow === 'expense'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pengeluaran / Cash Out
              </button>
            </div>
          </div>

          {formFeedback && (
            <div className="rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs font-medium text-violet-900">
              {formFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tanggal & Waktu / Date & Time
              </label>
              <input
                type="datetime-local"
                value={dateTime}
                onChange={(e) => setDateTime(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nominal Pas (IDR) / Exact Amount
              </label>
              <input
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Contoh: 15251 (pas hingga 1 perak)"
                required
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-violet-600 focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-slate-500">
                Mendukung angka pas hingga satuan 1 Rupiah agar saldo dompet tidak gantung.
              </p>
            </div>

            {flow === 'expense' ? (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Jenis Transaksi / Category
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOtherLabelDraft(finance.customOtherCategoryName);
                      setEditingOtherLabel((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 hover:text-violet-800"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Ubah Kategori Lainnya</span>
                  </button>
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                >
                  <option value="needs">
                    Kebutuhan / Needs (Makan, Bensin, Kuota, Kos)
                  </option>
                  <option value="obligations">
                    Kewajiban / Obligations (Kuliah, Tagihan, Sedekah)
                  </option>
                  <option value="others">
                    Transaksi Lainnya: {finance.customOtherCategoryName}
                  </option>
                </select>
                {editingOtherLabel && (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      value={otherLabelDraft}
                      onChange={(e) => setOtherLabelDraft(e.target.value)}
                      placeholder="Nama kategori fleksibel..."
                      className="flex-1 rounded-lg border border-violet-300 px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCustomCategoryName}
                      className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 whitespace-nowrap"
                    >
                      Simpan / Save
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Sumber Dana / Income Source
                </label>
                <select
                  value={incomeSource}
                  onChange={(e) => setIncomeSource(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
                >
                  {finance.incomeSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Tempat Simpan Uang / Money Storage
              </label>
              <select
                value={storageId}
                onChange={(e) => setStorageId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              >
                {finance.storages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({displayAmount(storageBalances.get(s.id) ?? s.initialBalance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Nomor / Kode Referensi Pembayaran / Payment Ref Code
              </label>
              <input
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="Contoh: TRX-2026-089 / QRIS-104"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Keterangan Transaksi / Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Contoh: Beli bensin & makan siang"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data / Save Data'}</span>
            </button>
          </div>
        </form>

        {/* Storage Wallets & Income Sources Configuration */}
        <div className="xl:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Tempat Penyimpanan Uang / Money Storages
              </h3>
              <p className="text-xs text-slate-500">
                Ubah angka saldo atau nama tiap dompet secara langsung, atau tambah penyimpanan baru
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {finance.storages.map((s) => {
                const currentBal = storageBalances.get(s.id) ?? Math.round(s.initialBalance);
                const isEditing = editingStorageId === s.id;
                return (
                  <div key={s.id} className="py-2.5 text-sm space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800 truncate">{s.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold tabular-nums text-slate-900">
                          {displayAmount(currentBal)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            isEditing ? setEditingStorageId(null) : startEditStorage(s)
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-50"
                          title="Ubah Angka Saldo / Nama Dompet"
                        >
                          {isEditing ? (
                            <>
                              <X className="h-3 w-3" />
                              <span>Batal</span>
                            </>
                          ) : (
                            <>
                              <Edit3 className="h-3 w-3" />
                              <span>Ubah</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-3 space-y-2 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Nama Dompet / Rekening
                            </label>
                            <input
                              type="text"
                              value={editStorageName}
                              onChange={(e) => setEditStorageName(e.target.value)}
                              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600">
                              Saldo Saat Ini (Rp pas)
                            </label>
                            <input
                              type="number"
                              step="1"
                              inputMode="numeric"
                              value={editStorageBalance}
                              onChange={(e) => setEditStorageBalance(e.target.value)}
                              className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <select
                            value={editStorageType}
                            onChange={(e) =>
                              setEditStorageType(e.target.value as MoneyStorage['type'])
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                          >
                            <option value="cash">Tunai</option>
                            <option value="bank">Bank</option>
                            <option value="ewallet">E-Wallet</option>
                            <option value="other">Lain</option>
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSaveEditStorage(s)}
                            className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Simpan Perubahan</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
              <input
                type="text"
                value={newStorageName}
                onChange={(e) => setNewStorageName(e.target.value)}
                placeholder="Nama dompet baru"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="number"
                step="1"
                inputMode="numeric"
                value={newStorageBalance}
                onChange={(e) => setNewStorageBalance(e.target.value)}
                placeholder="Saldo awal (Rp)"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
              />
              <div className="flex gap-1.5">
                <select
                  value={newStorageType}
                  onChange={(e) =>
                    setNewStorageType(
                      e.target.value as 'cash' | 'bank' | 'ewallet' | 'other'
                    )
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                >
                  <option value="cash">Tunai</option>
                  <option value="bank">Bank</option>
                  <option value="ewallet">E-Wallet</option>
                  <option value="other">Lain</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddStorage}
                  className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  title="Tambah Penyimpanan / Add Storage"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Built-in Financial Calculator */}
          <div className="rounded-xl border border-blue-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-blue-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Kalkulator Keuangan / Financial Calculator
                </h3>
              </div>
              <button
                type="button"
                onClick={handleUseCalcToAmount}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Check className="h-3 w-3" />
                <span>Pakai ke Nominal</span>
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <input
                type="text"
                value={calcExpression}
                onChange={(e) => {
                  setCalcError(null);
                  setCalcExpression(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCalcEquals();
                  }
                }}
                placeholder="0"
                aria-label="Ekspresi kalkulator"
                className="w-full bg-transparent text-right font-mono text-base font-bold text-slate-900 focus:outline-none"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span>Hasil pas:</span>
                <span className="font-bold text-blue-700">
                  {calcPreview !== null ? formatIdr(calcPreview) : 'Rp 0'}
                </span>
              </div>
            </div>

            {calcError && (
              <p className="text-[11px] font-semibold text-orange-700">{calcError}</p>
            )}

            <div className="grid grid-cols-4 gap-1.5 text-xs font-mono font-bold">
              <button
                type="button"
                onClick={() => {
                  setCalcExpression('');
                  setCalcError(null);
                }}
                className="rounded-lg border border-orange-200 bg-orange-50 py-2 text-orange-700 hover:bg-orange-100"
              >
                C
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalcError(null);
                  setCalcExpression((prev) => prev.slice(0, -1));
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 py-2 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center"
                title="Hapus satu karakter"
              >
                <Delete className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleCalcAppend('(')}
                className="rounded-lg border border-slate-200 bg-slate-50 py-2 text-slate-700 hover:bg-slate-100"
              >
                (
              </button>
              <button
                type="button"
                onClick={() => handleCalcAppend(')')}
                className="rounded-lg border border-slate-200 bg-slate-50 py-2 text-slate-700 hover:bg-slate-100"
              >
                )
              </button>

              {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-'].map(
                (key) => {
                  const isOp = ['÷', '×', '-'].includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCalcAppend(key)}
                      className={`rounded-lg border py-2 ${
                        isOp
                          ? 'border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100'
                          : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {key}
                    </button>
                  );
                }
              )}

              <button
                type="button"
                onClick={() => handleCalcAppend('0')}
                className="rounded-lg border border-slate-200 bg-white py-2 text-slate-900 hover:bg-slate-50"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => handleCalcAppend('000')}
                className="rounded-lg border border-slate-200 bg-white py-2 text-slate-900 hover:bg-slate-50"
              >
                000
              </button>
              <button
                type="button"
                onClick={() => handleCalcAppend('+')}
                className="rounded-lg border border-violet-200 bg-violet-50 py-2 text-violet-700 hover:bg-violet-100"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleCalcEquals}
                className="rounded-lg bg-blue-600 py-2 text-white hover:bg-blue-700"
              >
                =
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Daftar Sumber Dana / Income Sources
              </h3>
              <p className="text-xs text-slate-500">
                Tambah atau kelola sumber pemasukan Anda / Add or manage income streams
              </p>
            </div>
            <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
              {finance.incomeSources.map((src) => (
                <div key={src} className="flex items-center justify-between py-1.5 text-xs">
                  <span className="text-slate-700 font-medium">{src}</span>
                  {finance.incomeSources.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveIncomeSource(src)}
                      className="text-slate-400 hover:text-orange-600 p-1"
                      aria-label={`Hapus ${src}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              <input
                type="text"
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                placeholder="Tambah sumber dana baru..."
                className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddIncomeSource}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah / Add</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Interactive Financial Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SimpleBarChart
          title="Pemasukan vs Pengeluaran / Income vs Expense"
          subtitle="Perbandingan arus kas periode aktif / Cash flow comparison"
          data={[
            {
              label: 'Pemasukan / Income',
              value: metrics.totalIncome,
              color: '#2563eb',
              formattedValue: displayAmount(metrics.totalIncome),
            },
            {
              label: 'Pengeluaran / Expense',
              value: metrics.totalExpense,
              color: '#f97316',
              formattedValue: displayAmount(metrics.totalExpense),
            },
            {
              label: 'Bersih / Net',
              value: Math.max(0, metrics.netPeriodSavings),
              color: '#7c3aed',
              formattedValue: displayAmount(metrics.netPeriodSavings),
            },
          ]}
        />

        <DonutChart
          title="Rincian Pengeluaran / Expense Breakdown"
          subtitle="Kebutuhan vs Kewajiban vs Transaksi Lainnya"
          centerLabel="Total Keluar"
          centerValue={displayAmount(metrics.totalExpense)}
          slices={[
            {
              label: 'Kebutuhan / Needs',
              value: metrics.needsTotal,
              color: '#2563eb',
              formattedValue: displayAmount(metrics.needsTotal),
            },
            {
              label: 'Kewajiban / Obligations',
              value: metrics.obligationsTotal,
              color: '#7c3aed',
              formattedValue: displayAmount(metrics.obligationsTotal),
            },
            {
              label: `Lainnya / Others`,
              value: metrics.othersTotal,
              color: '#f97316',
              formattedValue: displayAmount(metrics.othersTotal),
            },
          ]}
        />

        <SimpleBarChart
          title="Distribusi Penyimpanan / Storage Distribution"
          subtitle="Saldo terkini di setiap dompet & rekening / Balance per wallet"
          data={finance.storages.map((s, idx) => {
            const val = storageBalances.get(s.id) ?? s.initialBalance;
            const colors = ['#7c3aed', '#2563eb', '#f97316'];
            return {
              label: s.name,
              value: Math.max(0, val),
              color: colors[idx % colors.length],
              formattedValue: displayAmount(val),
            };
          })}
        />

        <TrendAreaChart
          title="Pertumbuhan Tabungan / Savings Growth"
          subtitle="Pergerakan akumulasi saldo dari setiap transaksi / Cumulative balance"
          points={savingsTrend}
          color="#7c3aed"
        />
      </div>

      {/* Transaction Ledger Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Riwayat Transaksi Keuangan / Financial Ledger
            </h3>
            <p className="text-xs text-slate-500">
              {filteredTransactions.length} transaksi aktif / active transactions
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode ref / keterangan..."
                className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['all', 'income', 'expense'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterFlow(f)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterFlow === f
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'all'
                    ? 'Semua / All'
                    : f === 'income'
                      ? 'Masuk / In'
                      : 'Keluar / Out'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportFinanceCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh CSV / Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 font-semibold">Tanggal / Date</th>
                <th className="px-4 py-3 font-semibold">Kode Ref / Ref Code</th>
                <th className="px-4 py-3 font-semibold">Kategori / Category</th>
                <th className="px-4 py-3 font-semibold">Penyimpanan / Storage</th>
                <th className="px-4 py-3 font-semibold">Keterangan / Notes</th>
                <th className="px-4 py-3 font-semibold text-right">Nominal / Amount</th>
                <th className="px-4 py-3 font-semibold text-right">Aksi / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada transaksi yang cocok / No matching transactions found.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => {
                  const storageName =
                    finance.storages.find((s) => s.id === tx.storageId)?.name ||
                    tx.storageId;
                  const categoryLabel =
                    tx.flow === 'income'
                      ? tx.incomeSource || 'Pemasukan / Income'
                      : tx.category === 'needs'
                        ? 'Kebutuhan / Needs'
                        : tx.category === 'obligations'
                          ? 'Kewajiban / Obligations'
                          : tx.customCategoryLabel ||
                            finance.customOtherCategoryName;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {tx.dateTime.replace('T', ' ')}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-800 whitespace-nowrap">
                        {tx.referenceCode}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{categoryLabel}</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {storageName}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-xs truncate">
                        {tx.description}
                      </td>
                      <td
                        className={`px-4 py-3 font-mono font-bold tabular-nums text-right whitespace-nowrap ${
                          tx.flow === 'income'
                            ? 'text-blue-600'
                            : 'text-orange-600'
                        }`}
                      >
                        {showBalances
                          ? `${tx.flow === 'income' ? '+' : '-'} ${formatIdr(tx.amount)}`
                          : 'Rp •••••••'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(tx.id)}
                          className="rounded p-1 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                          aria-label="Hapus transaksi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
