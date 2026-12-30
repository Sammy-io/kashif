import { Chart } from '../chart.jsx';
import { hasNumbers } from '../../storage/empty-business.js';
import { equipmentChanges, hiringChanges, incomingCheques, bounceChanges, useT, withChanges, FILS } from '../lib.js';
import { Arrow, Metrics, Pill, Rows } from '../ui.jsx';

// The three example decisions the dashboard keeps an eye on.
export function exampleCases(model) {
  const month = model.months[0];
  const price = 4500 * FILS;
  const cheque = incomingCheques(model)[0];
  return {
    price,
    upfront: withChanges(model, equipmentChanges(model, price, month, 1)),
    split: withChanges(model, equipmentChanges(model, price, month, 3)),
    hire: withChanges(model, hiringChanges(model, 450 * FILS, [month])),
    bounce: cheque ? withChanges(model, bounceChanges([cheque])) : null,
    cheque,
  };
}

export function Dashboard({ model }) {
  const t = useT();
  const { base, limit, opening } = model;
  const cases = exampleCases(model);
  const { upfront, split, price, hire, bounce, cheque } = cases;
  const low = base.lowestDay;
  const buffer = low.balance - limit;
  const upcoming = model.payments.filter((p) => p.direction === 'out').slice(0, 4);
  const verdict = (r) => (r.isSafe ? { value: t('Safe', 'آمن'), tone: 'safe' } : { value: t('Breaks limit', 'يتجاوز الحد'), tone: 'risk' });

  return (
    <div className="stack">
      <section>
        <Pill tone={base.isSafe ? 'safe' : 'risk'}>{t(`Forecast from ${t.date(model.dates[0])}`, `التوقع ابتداءً من ${t.date(model.dates[0])}`)}</Pill>
        <h1 className="display">{base.isSafe
          ? t('Your cash flow looks healthy.', 'وضعك النقدي مطمئن')
          : t('Your cash goes below your limit.', 'نقدك ينزل تحت حد الأمان')}</h1>
        <p className="quiet">{base.isSafe
          ? t(`Your projected balance stays above your ${t.jod(limit)} safety limit throughout the next six months.`, `من المتوقع أن يبقى رصيدك فوق حد الأمان البالغ ${t.jod(limit)} طوال الأشهر الستة القادمة.`)
          : t(`On ${t.day(low.date)} you are ${t.jod(base.shortfall)} short of your limit.`, `في ${t.day(low.date)} ينقصك ${t.jod(base.shortfall)} عن حد الأمان.`)}</p>
      </section>

      <Metrics big items={[
        [t('Opening balance', 'الرصيد الافتتاحي'), t.jod(opening), `${t.date(model.dates[0])} · ${t('cash and bank', 'نقد وبنك')}`],
        [t('Lowest projected', 'أدنى رصيد متوقع'), t.jod(low.balance), t.date(low.date)],
        base.isSafe
          ? [t('Projected cash buffer', 'الهامش النقدي المتوقع'), t.jod(buffer), t('Above your safety limit', 'فوق حد الأمان')]
          : [t('Short of your limit', 'النقص عن حد الأمان'), t.jod(base.shortfall), t('At the tightest point', 'عند أدنى نقطة'), 'risk'],
      ]} />

      <section>
        <div className="section-head">
          <h2>{t('Six-month cash flow · your forecast', 'التدفق النقدي لستة أشهر · توقعك الحالي')}</h2>
          <small className="quiet">{t('Dashed line: a possible purchase, not part of your forecast', 'الخط المتقطع: شراء محتمل وليس ضمن توقعك')}</small>
        </div>
        <Chart limit={limit} series={[
          { name: t('Your forecast', 'توقعك الحالي'), days: base.dailyBalances, tone: 'main' },
          { name: t(`If you pay ${t.num(price)} upfront`, `لو دفعت ${t.num(price)} مرة واحدة`), days: upfront.dailyBalances, tone: 'dashed' },
        ]} />
      </section>

      {!upfront.isSafe && (
        <aside className="insight-banner">
          <p>{t(`Hypothetical: paying ${t.jod(price)} upfront leaves you ${t.jod(upfront.shortfall)} short on ${upfront.daysBelow} days.`,
            `افتراض: دفع ${t.jod(price)} دفعة واحدة يُنقصك ${t.jod(upfront.shortfall)} لمدة ${upfront.daysBelow} أيام.`)}</p>
          <a href="#/decide/equipment?view=result">{t('See why', 'اعرف السبب')} <Arrow /></a>
          <a className="btn is-inverse" href="#/decide/equipment?view=plan">{t('See the instalment plan', 'شاهد خطة التقسيط')} <Arrow /></a>
        </aside>
      )}

      <div className="columns-3">
        <Rows title={t('Upcoming obligations', 'التزامات قريبة')} empty={t('Nothing is coming up.', 'لا توجد دفعات قادمة.')}
          items={upcoming.map((p, i) => ({ key: i, title: p.description, detail: t.day(p.date), value: t.jod(p.amount) }))} />
        <Rows title={t('If you buy the oven', 'إذا اشتريت الفرن')} link={[t('View all recommendations', 'عرض كل التوصيات'), '#/recommendations']}
          items={[
            { title: t(`Pay the oven in 3 × ${t.jod(price / 3)}`, `ادفع الفرن على 3 دفعات بـ ${t.num(price / 3)}`), detail: t(`Lowest ${t.jod(split.lowestDay.balance)}`, `أدنى رصيد ${t.num(split.lowestDay.balance)}`), href: '#/decide/equipment?view=plan' },
            { title: t(`Keep upfront spending under ${t.num(Math.max(0, buffer))}`, `أبقِ الصرف النقدي دون ${t.num(Math.max(0, buffer))}`), detail: t('Lowest balance minus your limit', 'أدنى رصيد مطروحاً منه حد الأمان'), href: '#/stress' },
            { title: t('Confirm the seller’s terms first', 'تأكد من شروط البائع أولاً'), detail: t('Instalments assume zero fees', 'التقسيط محسوب دون رسوم'), href: '#/compare' },
          ]} />
        <Rows title={model.example ? t('Recent decisions', 'قرارات جرّبتها') : t('Example decisions to try', 'قرارات مثال لتجربتها')} items={[
          { title: t('Buy a new oven', 'شراء فرن جديد'), detail: t(`${t.num(price)} upfront · low of ${t.num(upfront.lowestDay.balance)}`, `${t.num(price)} مرة واحدة · أدنى رصيد ${t.num(upfront.lowestDay.balance)}`), href: '#/decide/equipment?view=result', ...verdict(upfront) },
          { title: t('Hire a baker', 'توظيف خبّاز'), detail: t(`450 a month · low of ${t.num(hire.lowestDay.balance)}`, `450 شهرياً · أدنى رصيد ${t.num(hire.lowestDay.balance)}`), href: '#/decide/hiring', ...verdict(hire) },
          ...(cheque ? [{ title: t('Customer cheque bounces', 'ارتجاع شيك زبون'), detail: `${t.jod(cheque.amount)} · ${t('low of', 'أدنى رصيد')} ${t.num(bounce.lowestDay.balance)}`, href: '#/decide/cheque', ...verdict(bounce) }] : []),
        ]} />
      </div>
    </div>
  );
}

// A business with no numbers yet gets the next steps, never an invented balance.
export function GettingStarted({ business, onLoadDemo }) {
  const t = useT();
  return (
    <div className="stack">
      <section>
        <h1 className="display">{hasNumbers(business) ? t('A few numbers are still missing.', 'ما زالت بعض الأرقام ناقصة.') : t('Let’s set up your business.', 'لنجهّز مشروعك.')}</h1>
        <p className="quiet">{t('Kashif needs your cash today and your safety limit before it can forecast.', 'يحتاج كاشف إلى نقدك اليوم وحد الأمان قبل أن يتوقع.')}</p>
        <div className="actions">
          <a className="btn is-primary" href="#/onboarding">{t('Set up step by step', 'ابدأ خطوة بخطوة')} <Arrow /></a>
          {!hasNumbers(business) && <button type="button" className="btn" onClick={onLoadDemo}>{t('Load the Amman Bakery example', 'حمّل مثال مخبز عمّان')}</button>}
        </div>
      </section>
      <Rows title={t('Next steps', 'الخطوات التالية')} items={[
        { title: t('1. Add your cash and safety limit', '1. أضف نقدك وحد الأمان'), href: '#/my-money' },
        { title: t('2. Add money that repeats', '2. أضف المبالغ المتكررة'), href: '#/my-money' },
        { title: t('3. Add your cheques', '3. أضف شيكاتك'), href: '#/my-money' },
        { title: t('4. Try your first decision', '4. جرّب أول قرار'), href: '#/decide' },
      ]} />
    </div>
  );
}
