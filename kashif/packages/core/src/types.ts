/** Dates are plain calendar days, 'YYYY-MM-DD'. No time zones, so a cheque never slips by a day. */
export type ISODate = string;
/** Money is whole fils (1 JOD = 1,000 fils), so sums stay exact. */
export type Fils = number;
export type Lang = 'en' | 'ar';
/** Demo records carry both languages. Anything the owner types is a plain string. */
export type Text = string | { en: string; ar: string };
export type Dir = 'in' | 'out';
export type Repeat = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Business {
  name: Text;
  type: Text;
  city: Text;
  /** Actual cash at the start of `balanceDate`, before anything that day. */
  balance: Fils;
  balanceDate: ISODate;
  safety: Fils;
  isDemo: boolean;
}

/** Editable assumptions. None of these is presented as verified legal advice. */
export interface Assumptions {
  sscRate: number;
  sscCeiling: Fils;
  salaryDay: number;
}

export interface Txn {
  id: string;
  dir: Dir;
  amount: Fils;
  date: ISODate;
  category: string;
  description: Text;
  repeat: Repeat;
  until?: ISODate;
  /** Only one-off items can be marked done. */
  status: 'expected' | 'done';
  settledOn?: ISODate;
  /** The owner says this cost could be postponed if cash gets tight. */
  canWait?: boolean;
  importId?: string;
}

export type ChequeStatus = 'pending' | 'cleared' | 'bounced' | 'cancelled';
export interface Cheque {
  id: string;
  dir: Dir;
  number: string;
  amount: Fils;
  party: Text;
  due: ISODate;
  status: ChequeStatus;
  settledOn?: ISODate;
  notes: Text;
  importId?: string;
}

export type PayMethod = 'cash' | 'transfer' | 'cheque';

export type Decision =
  | { kind: 'equipment'; name: Text; price: Fils; date: ISODate; method: PayMethod; parts: number }
  | { kind: 'hire'; salary: Fils; count: number; date: ISODate; sscRate: number; other: Fils; setup: Fils }
  | { kind: 'delay'; refId?: string; amount: Fils; date: ISODate; days: number; dir?: Dir }
  | { kind: 'bounce'; refId?: string; amount: Fils; date: ISODate; recoverOn?: ISODate; fee: Fils }
  | { kind: 'expense'; name: Text; amount: Fils; date: ISODate; repeat: Repeat; method: PayMethod }
  /** Used by suggested alternatives only. */
  | { kind: 'collect'; refId: string; on: ISODate }
  | { kind: 'pause'; ids: string[] };

export type DecisionKind = 'equipment' | 'hire' | 'delay' | 'bounce' | 'expense';

export interface Scenario {
  id: string;
  name: Text;
  decision: Decision;
  updatedAt: string;
}

export interface KashifData {
  version: 1;
  business: Business;
  assumptions: Assumptions;
  txns: Txn[];
  cheques: Cheque[];
  scenarios: Scenario[];
}

/** One dated movement of money. The forecast only ever adds these up. */
export interface Payment {
  date: ISODate;
  dir: Dir;
  /** Negative means a decision removed money that was expected. */
  amount: Fils;
  label: Text;
  source: 'txn' | 'cheque' | 'decision';
  refId?: string;
}

export interface DayPoint { date: ISODate; balance: Fils }
export interface MonthRow {
  key: string;
  open: Fils; in: Fils; out: Fils; close: Fils;
  low: Fils; lowDate: ISODate;
}
export type Risk = 'safe' | 'watch' | 'danger' | 'critical';
export interface Breach { date: ISODate; balance: Fils; short: Fils; causes: Payment[] }

export interface ForecastResult {
  start: ISODate; end: ISODate; safety: Fils;
  days: DayPoint[];
  months: MonthRow[];
  lowest: DayPoint;
  firstBreach: Breach | null;
  daysBelow: number;
  endBalance: Fils;
  risk: Risk;
  payments: Payment[];
}
