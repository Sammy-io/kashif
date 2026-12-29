import { useState } from "react";
import { useWords, useLanguage } from "../../language/language-context.jsx";
import { myMoneyWords } from "./my-money-words.js";
import {
  loadBusiness,
  saveBusiness,
  resetToDemo,
  hasCustomData,
  addExpense,
  updateExpense,
  removeExpense,
  addIncomingCheck,
  updateIncomingCheck,
  removeIncomingCheck,
  addOutgoingCheck,
  updateOutgoingCheck,
  removeOutgoingCheck,
} from "../../storage/storage.js";

function filsToJod(fils) {
  return Math.round((fils || 0) / 1000);
}

function jodToFils(jod) {
  return Math.round(Number(jod || 0) * 1000);
}

function getLabel(label, lang) {
  if (!label) return "";
  return typeof label === "string" ? label : label[lang] || label.en || "";
}

export function MyMoney({ onNext }) {
  const words = useWords(myMoneyWords);
  const { lang } = useLanguage?.() || { lang: "en" };
  const [business, setBusiness] = useState(() => loadBusiness());

  // Expense form state
  const [expEditId, setExpEditId] = useState(null);
  const [expName, setExpName] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDay, setExpDay] = useState("1");

  // Incoming check form state
  const [inEditId, setInEditId] = useState(null);
  const [inName, setInName] = useState("");
  const [inAmount, setInAmount] = useState("");
  const [inDate, setInDate] = useState("2027-01-25");

  // Outgoing check form state
  const [outEditId, setOutEditId] = useState(null);
  const [outName, setOutName] = useState("");
  const [outAmount, setOutAmount] = useState("");
  const [outDate, setOutDate] = useState("2027-01-15");

  function handleLoadDemo() {
    if (hasCustomData(business) && !window.confirm(words.confirmReplace))
      return;
    setBusiness(resetToDemo());
  }

  function handleCoreChange(field, value) {
    setBusiness(saveBusiness({ ...business, [field]: jodToFils(value) }));
  }

  function handleSaveExpense(e) {
    e.preventDefault();
    if (!expName.trim() || !expAmount) return;
    const item = {
      label: { en: expName.trim(), ar: expName.trim() },
      amountFils: jodToFils(expAmount),
      dayOfMonth: Math.min(31, Math.max(1, Number(expDay) || 1)),
    };
    setBusiness(
      expEditId
        ? updateExpense(business, expEditId, item)
        : addExpense(business, { id: `exp-${Date.now()}`, ...item }),
    );
    setExpEditId(null);
    setExpName("");
    setExpAmount("");
    setExpDay("1");
  }

  function handleSaveIncoming(e) {
    e.preventDefault();
    if (!inName.trim() || !inAmount || !inDate) return;
    const item = {
      label: { en: inName.trim(), ar: inName.trim() },
      amountFils: jodToFils(inAmount),
      dueDate: inDate,
    };
    setBusiness(
      inEditId
        ? updateIncomingCheck(business, inEditId, item)
        : addIncomingCheck(business, {
            id: `chk-in-${Date.now()}`,
            bounced: false,
            ...item,
          }),
    );
    setInEditId(null);
    setInName("");
    setInAmount("");
    setInDate("2027-01-25");
  }

  function handleSaveOutgoing(e) {
    e.preventDefault();
    if (!outName.trim() || !outAmount || !outDate) return;
    const item = {
      label: { en: outName.trim(), ar: outName.trim() },
      amountFils: jodToFils(outAmount),
      dueDate: outDate,
    };
    setBusiness(
      outEditId
        ? updateOutgoingCheck(business, outEditId, item)
        : addOutgoingCheck(business, { id: `chk-out-${Date.now()}`, ...item }),
    );
    setOutEditId(null);
    setOutName("");
    setOutAmount("");
    setOutDate("2027-01-15");
  }

  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: 16 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <h1>{words.heading}</h1>
        <button type="button" onClick={handleLoadDemo}>
          {words.loadDemo}
        </button>
      </div>

      {/* Core numbers */}
      <section style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <label>
          {words.cashAtStart}
          <input
            type="number"
            value={filsToJod(business.startingBalanceFils)}
            onChange={(e) =>
              handleCoreChange("startingBalanceFils", e.target.value)
            }
            style={{ display: "block", width: "100%" }}
          />
        </label>
        <label>
          {words.safetyLimit}
          <input
            type="number"
            value={filsToJod(business.safetyLimitFils)}
            onChange={(e) =>
              handleCoreChange("safetyLimitFils", e.target.value)
            }
            style={{ display: "block", width: "100%" }}
          />
        </label>
        <label>
          {words.dailySales}
          <input
            type="number"
            value={filsToJod(business.dailySalesFils)}
            onChange={(e) => handleCoreChange("dailySalesFils", e.target.value)}
            style={{ display: "block", width: "100%" }}
          />
        </label>
      </section>

      {/* Usual monthly expenses */}
      <section style={{ marginTop: 24 }}>
        <h2>{words.expensesTitle}</h2>
        <form
          onSubmit={handleSaveExpense}
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <input
            placeholder={words.nameLabel}
            value={expName}
            onChange={(e) => setExpName(e.target.value)}
          />
          <input
            type="number"
            placeholder={words.amountLabel}
            value={expAmount}
            onChange={(e) => setExpAmount(e.target.value)}
          />
          <input
            type="number"
            min="1"
            max="31"
            placeholder={words.dayLabel}
            value={expDay}
            onChange={(e) => setExpDay(e.target.value)}
          />
          <button type="submit">
            {expEditId ? words.save : words.addExpense}
          </button>
          {expEditId && (
            <button
              type="button"
              onClick={() => {
                setExpEditId(null);
                setExpName("");
                setExpAmount("");
                setExpDay("1");
              }}
            >
              {words.cancel}
            </button>
          )}
        </form>
        {business.expenses.length === 0 ? (
          <p>{words.noItems}</p>
        ) : (
          <ul
            style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}
          >
            {business.expenses.map((exp) => (
              <li
                key={exp.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>
                  {getLabel(exp.label, lang)} — {filsToJod(exp.amountFils)}{" "}
                  {words.jod} ({words.dayPrefix} {exp.dayOfMonth})
                </span>
                <span style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setExpEditId(exp.id);
                      setExpName(getLabel(exp.label, lang));
                      setExpAmount(String(filsToJod(exp.amountFils)));
                      setExpDay(String(exp.dayOfMonth));
                    }}
                  >
                    {words.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBusiness(removeExpense(business, exp.id))}
                  >
                    {words.remove}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Incoming checks */}
      <section style={{ marginTop: 24 }}>
        <h2>{words.incomingTitle}</h2>
        <form
          onSubmit={handleSaveIncoming}
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <input
            placeholder={words.nameLabel}
            value={inName}
            onChange={(e) => setInName(e.target.value)}
          />
          <input
            type="number"
            placeholder={words.amountLabel}
            value={inAmount}
            onChange={(e) => setInAmount(e.target.value)}
          />
          <input
            type="date"
            value={inDate}
            onChange={(e) => setInDate(e.target.value)}
          />
          <button type="submit">
            {inEditId ? words.save : words.addIncoming}
          </button>
          {inEditId && (
            <button
              type="button"
              onClick={() => {
                setInEditId(null);
                setInName("");
                setInAmount("");
                setInDate("2027-01-25");
              }}
            >
              {words.cancel}
            </button>
          )}
        </form>
        {business.incomingChecks.length === 0 ? (
          <p>{words.noItems}</p>
        ) : (
          <ul
            style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}
          >
            {business.incomingChecks.map((chk) => (
              <li
                key={chk.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>
                  {chk.dueDate} — {getLabel(chk.label, lang)} —{" "}
                  {filsToJod(chk.amountFils)} {words.jod}
                </span>
                <span style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setInEditId(chk.id);
                      setInName(getLabel(chk.label, lang));
                      setInAmount(String(filsToJod(chk.amountFils)));
                      setInDate(chk.dueDate);
                    }}
                  >
                    {words.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBusiness(removeIncomingCheck(business, chk.id))
                    }
                  >
                    {words.remove}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Outgoing checks */}
      <section style={{ marginTop: 24 }}>
        <h2>{words.outgoingTitle}</h2>
        <form
          onSubmit={handleSaveOutgoing}
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <input
            placeholder={words.nameLabel}
            value={outName}
            onChange={(e) => setOutName(e.target.value)}
          />
          <input
            type="number"
            placeholder={words.amountLabel}
            value={outAmount}
            onChange={(e) => setOutAmount(e.target.value)}
          />
          <input
            type="date"
            value={outDate}
            onChange={(e) => setOutDate(e.target.value)}
          />
          <button type="submit">
            {outEditId ? words.save : words.addOutgoing}
          </button>
          {outEditId && (
            <button
              type="button"
              onClick={() => {
                setOutEditId(null);
                setOutName("");
                setOutAmount("");
                setOutDate("2027-01-15");
              }}
            >
              {words.cancel}
            </button>
          )}
        </form>
        {business.outgoingChecks.length === 0 ? (
          <p>{words.noItems}</p>
        ) : (
          <ul
            style={{ listStyle: "none", padding: 0, display: "grid", gap: 8 }}
          >
            {business.outgoingChecks.map((chk) => (
              <li
                key={chk.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <span>
                  {chk.dueDate} — {getLabel(chk.label, lang)} —{" "}
                  {filsToJod(chk.amountFils)} {words.jod}
                </span>
                <span style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setOutEditId(chk.id);
                      setOutName(getLabel(chk.label, lang));
                      setOutAmount(String(filsToJod(chk.amountFils)));
                      setOutDate(chk.dueDate);
                    }}
                  >
                    {words.edit}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBusiness(removeOutgoingCheck(business, chk.id))
                    }
                  >
                    {words.remove}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Next screen button */}
      <div style={{ marginTop: 32 }}>
        <button type="button" onClick={() => onNext && onNext()}>
          {words.seeSixMonths}
        </button>
      </div>
    </div>
  );
}
