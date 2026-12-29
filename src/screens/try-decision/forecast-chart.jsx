import { useLayoutEffect, useRef, useState } from 'react';
import { useLanguage, useWords } from '../../language/language-context.jsx';
import { chartSpace, layOutChart } from './chart-geometry.js';
import {
  dayLabel,
  dinarsRoundedDown,
  dinarsRoundedUp,
  fillWords,
  monthName,
} from './forecast-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

// Drawn at its real width. Scaling the drawing would shrink its words on a phone.
function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

export function ForecastChart({ result, baseline, safetyLimit }) {
  const { language } = useLanguage();
  const words = useWords(tryDecisionWords);
  const [ref, width] = useWidth();

  return (
    <div className="forecast-chart" ref={ref} style={{ blockSize: chartSpace.height }}>
      {width > 0 && (
        <svg viewBox={`0 0 ${width} ${chartSpace.height}`} width={width} height={chartSpace.height} role="img" aria-label={words.chartName}>
          <ChartDrawing
            layout={layOutChart({
              dailyBalances: result.dailyBalances,
              baselineBalances: baseline?.dailyBalances,
              lowestDay: result.lowestDay,
              safetyLimit,
              width,
              isRightToLeft: language === 'ar',
            })}
            width={width}
            language={language}
            limitLabel={fillWords(words.safetyLimit, {
              money: fillWords(words.money, { amount: dinarsRoundedUp(safetyLimit) }),
            })}
            lowestLabel={fillWords(words.lowestDay, {
              date: dayLabel(result.lowestDay.date, language),
              money: fillWords(words.money, {
                amount: dinarsRoundedDown(result.lowestDay.balance),
              }),
            })}
          />
        </svg>
      )}
    </div>
  );
}

function ChartDrawing({ layout, width, language, limitLabel, lowestLabel }) {
  const { lineParts, baselinePath, lowest, limit, zero, months } = layout;
  const monthLinesEnd = chartSpace.height - chartSpace.monthNames;

  return (
    <>
      {months.map(({ month, startX, hasName }) => (
        <g key={month}>
          <line className="chart-rule" x1={startX} x2={startX} y1={0} y2={monthLinesEnd} />
          {hasName && (
            <text className="chart-month" x={startX} y={chartSpace.height - 8} textAnchor="start">
              {monthName(month, language)}
            </text>
          )}
        </g>
      ))}

      <line className="chart-rule" x1={0} x2={width} y1={zero.y} y2={zero.y} />
      {zero.hasLabel && (
        <text className="chart-month" x={zero.x} y={zero.y + 18} textAnchor="end">
          0
        </text>
      )}
      <line className="chart-limit" x1={0} x2={width} y1={limit.y} y2={limit.y} />

      {baselinePath && <path className="chart-baseline" d={baselinePath} />}

      {lineParts.map(({ isBelow, path }) => (
        <path key={path} className={isBelow ? 'chart-line is-below' : 'chart-line'} d={path} />
      ))}

      <circle
        className={lowest.isBelow ? 'chart-dot is-below' : 'chart-dot'}
        cx={lowest.x}
        cy={lowest.y}
        r={5}
      />

      <text
        className="chart-label"
        x={limit.label.x}
        y={limit.label.y}
        textAnchor={limit.label.anchor}
      >
        {limitLabel}
      </text>
      <text
        className="chart-label is-strong"
        x={lowest.x}
        y={lowest.labelY}
        textAnchor={lowest.anchor}
      >
        {lowestLabel}
      </text>
    </>
  );
}

