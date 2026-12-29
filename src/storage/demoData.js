// All money is stored in WHOLE FILS (1 JOD = 1000 fils). Never use decimals.
export const DEMO_BUSINESS = {
  name: {
    en: "Al-Amal Bakery",
    ar: "مخبز الأمل",
  },
  currency: "JOD",
  startingBalanceFils: 4200000, // 4,200 JOD
  startDate: "2026-01-01",
  endDate: "2026-06-30",

  // Fixed monthly expenses
  expenses: [
    {
      id: "exp-1",
      label: { en: "Rent", ar: "الإيجار" },
      amountFils: 800000,
      dayOfMonth: 1,
    },
    {
      id: "exp-2",
      label: { en: "Salaries", ar: "الرواتب" },
      amountFils: 1500000,
      dayOfMonth: 1,
    },
    {
      id: "exp-3",
      label: { en: "Utilities", ar: "الكهرباء والمياه" },
      amountFils: 250000,
      dayOfMonth: 15,
    },
  ],

  // Incoming checks (crucial for Weak-Link Check in Ticket 10)
  incomingChecks: [
    {
      id: "chk-jan",
      label: {
        en: "January Supermarket Check",
        ar: "شيك السوبرماركت (كانون الثاني)",
      },
      amountFils: 2200000, // 2,200 JOD
      dueDate: "2026-01-25",
      bounced: false,
    },
    {
      id: "chk-feb",
      label: { en: "Hotel Catering Check", ar: "شيك توريد الفندق" },
      amountFils: 1400000,
      dueDate: "2026-02-20",
      bounced: false,
    },
  ],
};
