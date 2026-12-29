import { useRef, useState } from 'react';

function createId() {
  // Not crypto.randomUUID: it is missing when a phone opens the app over plain http.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Shared by usual items and checks. A new line lives here until it is complete, so the saved
// numbers never hold a line without a name or an amount.
export function useLines(savedLines, blankLine, onSave) {
  const [newIds, setNewIds] = useState([]);
  const addButtonRef = useRef(null);

  const isSaved = (id) => savedLines.some((line) => line.id === id);
  const unfinished = newIds.filter((id) => !isSaved(id)).map((id) => ({ ...blankLine, id }));

  return {
    lines: [...savedLines, ...unfinished],
    addButtonRef,
    isNew: (id) => newIds.includes(id),
    add: () => {
      const id = createId();
      setNewIds([...newIds, id]);
      return id;
    },
    save: (line) => {
      onSave(
        isSaved(line.id)
          ? savedLines.map((other) => (other.id === line.id ? line : other))
          : [...savedLines, line],
      );
    },
    remove: (id) => {
      setNewIds(newIds.filter((newId) => newId !== id));
      if (isSaved(id)) onSave(savedLines.filter((line) => line.id !== id));
      // The pressed button is about to disappear, which would send keyboard users to the page top.
      addButtonRef.current?.focus();
    },
  };
}
