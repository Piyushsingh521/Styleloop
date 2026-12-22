import React, { useState, useEffect } from "react";
import { Columns2, Check } from "lucide-react";
export function usePair(list, fit) {
  const [ids, select] = useState([]);
  const visible = ids
    .map((id) => list.find((x) => x.id === id))
    .filter(Boolean);
  useEffect(() => {
    if (visible.length !== ids.length) select(visible.map((x) => x.id));
  }, [visible.length, ids.length]);
  function toggle(x) {
    const chosen = ids.includes(x.id);
    return (
      <button
        type="button"
        aria-label={"Compare " + x.name}
        aria-pressed={chosen}
        className="comparePick"
        disabled={!chosen && visible.length === 2}
        onClick={() =>
          select(chosen ? ids.filter((i) => i !== x.id) : [...ids, x.id])
        }
      >
        {chosen ? <Check /> : <Columns2 />} Compare
      </button>
    );
  }
  const control = (
    <div className="actions">
      <button
        className="pill"
        disabled={visible.length !== 2}
        onClick={() => fit(visible[0], true, visible[1], list)}
      >
        <Columns2 />
        Compare {visible.length}/2
      </button>
      {!!visible.length && <button onClick={() => select([])}>Clear</button>}
    </div>
  );
  return { toggle, control };
}
