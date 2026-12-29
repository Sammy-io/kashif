// All money is stored in WHOLE FILS (1 JOD = 1000 fils). Never use decimals.
// Matches kashif/docs/data-model.md "Amman bakery demo" (Jan–Jun 2027).
export const DEMO_BUSINESS = {
  name: {
    en: "Amman Bakery",
    ar: "مخبز عمّان",
  },
  currency: "JOD",
  startDate: "2027-01-01",
  endDate: "2027-06-30",
  startingBalanceFils: 10000000, // 10,000 JOD
  safetyLimitFils: 2000000, // 2,000 JOD

  // Money coming in every calendar day (including Fridays)
  dailySalesFils: 150000, // 150 JOD / day

  // Fixed monthly expenses
  expenses: [
    {
      id: "exp-rent",
      label: { en: "Rent", ar: "الإيجار" },
      amountFils: 900000,
      dayOfMonth: 1,
    },
    {
      id: "exp-salaries",
      label: {
        en: "Salaries (Social Security included)",
        ar: "الرواتب (شاملة الضمان الاجتماعي)",
      },
      amountFils: 1700000,
      dayOfMonth: 5,
    },
    {
      id: "exp-utilities",
      label: { en: "Electricity and gas", ar: "الكهرباء والغاز" },
      amountFils: 650000,
      dayOfMonth: 10,
    },
  ],

  // Incoming supermarket checks (25th, Jan–Jun 2027)
  incomingChecks: [
    {
      id: "chk-in-jan",
      label: {
        en: "Supermarket check (Jan)",
        ar: "شيك السوبرماركت (كانون الثاني)",
      },
      amountFils: 3000000,
      dueDate: "2027-01-25",
      bounced: false,
    },
    {
      id: "chk-in-feb",
      label: { en: "Supermarket check (Feb)", ar: "شيك السوبرماركت (شباط)" },
      amountFils: 3000000,
      dueDate: "2027-02-25",
      bounced: false,
    },
    {
      id: "chk-in-mar",
      label: { en: "Supermarket check (Mar)", ar: "شيك السوبرماركت (آذار)" },
      amountFils: 3000000,
      dueDate: "2027-03-25",
      bounced: false,
    },
    {
      id: "chk-in-apr",
      label: { en: "Supermarket check (Apr)", ar: "شيك السوبرماركت (نيسان)" },
      amountFils: 3000000,
      dueDate: "2027-04-25",
      bounced: false,
    },
    {
      id: "chk-in-may",
      label: { en: "Supermarket check (May)", ar: "شيك السوبرماركت (أيار)" },
      amountFils: 3000000,
      dueDate: "2027-05-25",
      bounced: false,
    },
    {
      id: "chk-in-jun",
      label: { en: "Supermarket check (Jun)", ar: "شيك السوبرماركت (حزيران)" },
      amountFils: 3000000,
      dueDate: "2027-06-25",
      bounced: false,
    },
  ],

  // Outgoing flour supplier checks (15th, Jan–Jun 2027)
  outgoingChecks: [
    {
      id: "chk-out-jan",
      label: {
        en: "Flour supplier check (Jan)",
        ar: "شيك مورد الطحين (كانون الثاني)",
      },
      amountFils: 3600000,
      dueDate: "2027-01-15",
    },
    {
      id: "chk-out-feb",
      label: { en: "Flour supplier check (Feb)", ar: "شيك مورد الطحين (شباط)" },
      amountFils: 3600000,
      dueDate: "2027-02-15",
    },
    {
      id: "chk-out-mar",
      label: { en: "Flour supplier check (Mar)", ar: "شيك مورد الطحين (آذار)" },
      amountFils: 3600000,
      dueDate: "2027-03-15",
    },
    {
      id: "chk-out-apr",
      label: {
        en: "Flour supplier check (Apr)",
        ar: "شيك مورد الطحين (نيسان)",
      },
      amountFils: 3600000,
      dueDate: "2027-04-15",
    },
    {
      id: "chk-out-may",
      label: { en: "Flour supplier check (May)", ar: "شيك مورد الطحين (أيار)" },
      amountFils: 3600000,
      dueDate: "2027-05-15",
    },
    {
      id: "chk-out-jun",
      label: {
        en: "Flour supplier check (Jun)",
        ar: "شيك مورد الطحين (حزيران)",
      },
      amountFils: 3600000,
      dueDate: "2027-06-15",
    },
  ],

  // What-If decisions to test
  decisions: {
    ovenPurchase: {
      enabled: false,
      label: { en: "Oven purchase", ar: "شراء فرن" },
      amountFils: 4500000, // 4,500 JOD
      month: "2027-01",
      splitInThree: false,
    },
    newWorker: {
      enabled: false,
      label: { en: "New worker", ar: "موظف جديد" },
      salaryFils: 350000, // 350 JOD base
      totalMonthlyCostFils: 399875, // 350 * 1.1425 (employer Social Security)
      startMonth: "2027-01",
      dayOfMonth: 5,
    },
  },
};
