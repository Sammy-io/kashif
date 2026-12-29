// Words in {braces} are filled in by fillWords in forecast-labels.js.
export const tryDecisionWords = {
  heading: { en: 'Try a decision', ar: 'جرّب قرارك' },

  answerSafe: {
    en: 'You stay above your safety limit. Your lowest day is {date}, with {money}.',
    ar: 'بتضل فوق حد الأمان. أقل يوم عندك هو {date}، ومعك فيه {money}.',
  },
  answerNotSafe: {
    en: 'Careful. On {date} you would have {money}, {missing} below your safety limit.',
    ar: 'انتبه. يوم {date} رح يكون معك {money}، أقل من حد الأمان بـ {missing} دينار.',
  },

  money: { en: '{amount} JOD', ar: '{amount} دينار' },
  lowestDay: { en: '{date}, {money}', ar: '{date}، {money}' },
  safetyLimit: { en: 'Safety limit {money}', ar: 'حد الأمان {money}' },
  chartName: {
    en: 'Your cash at the end of each day for 6 months',
    ar: 'الفلوس اللي معك آخر كل يوم لست شهور',
  },

  monthsHeading: { en: 'Lowest amount in each month', ar: 'أقل مبلغ بكل شهر' },
  safe: { en: 'safe', ar: 'آمن' },
  belowLimit: { en: 'below limit', ar: 'تحت الحد' },

  noNumbers: {
    en: 'Add your money first, or load the demo.',
    ar: 'حط فلوسك أول، أو حمّل المثال.',
  },
  missingNumbers: {
    en: 'Enter your cash and safety limit first.',
    ar: 'اكتب الفلوس اللي معك وحد الأمان أول.',
  },
  unreadable: {
    en: 'We could not read your saved numbers. Add your money again, or load the demo.',
    ar: 'ما قدرنا نقرأ أرقامك المحفوظة. حط فلوسك من جديد، أو حمّل المثال.',
  },
  failed: {
    en: 'We could not work this out. Your numbers are safe.',
    ar: 'ما قدرنا نحسبها. أرقامك محفوظة.',
  },
  addMoney: { en: 'Add your money', ar: 'حط فلوسك' },
  loadDemo: { en: 'Load the demo', ar: 'حمّل المثال' },
  backToMoney: { en: 'Back to My money', ar: 'ارجع لفلوسي' },
};
