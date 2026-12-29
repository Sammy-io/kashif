import { useState } from 'react';

// Holds one line while it is edited, and passes it on after every change that leaves it complete.
export function useLineDraft(line, isComplete, onSave, onLeave) {
  const [draft, setDraft] = useState(line);
  const [wasLeft, setWasLeft] = useState(false);

  return {
    draft,
    // Messages wait until the owner has moved on, so a new line does not open covered in red.
    showErrors: wasLeft,
    change: (changes) => {
      const next = { ...draft, ...changes };
      setDraft(next);
      if (isComplete(next)) onSave(next);
    },
    // Once a demo line is renamed, its name belongs to the owner and stops following the language.
    rename: (changes) => {
      const { demoName, ...rest } = { ...draft, ...changes };
      setDraft(rest);
      if (isComplete(rest)) onSave(rest);
    },
    handleBlur: (event) => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      setWasLeft(true);
      onLeave?.();
    },
  };
}
